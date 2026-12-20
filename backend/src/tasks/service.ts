/**
 * Service des tâches de l'hébergement (V0.9.3.0, ANALYSE_0.9.3.0.md, ADR-071). Le serveur fait
 * autorité : dates de création, de réalisation et de modification posées ici ; saisie et
 * références de catégorie contrôlées par les fonctions de `shared`.
 *
 * Concurrence (T4) : la coche et la réouverture sont des actions idempotentes sans If-Match,
 * appliquées à l'état le plus récent (lecture, opération pure, remplacement conditionné par l'ETag,
 * nouvelle tentative) ; la fiche et la suppression exigent la révision lue (412 sinon). Chaque
 * tâche est une entité : deux tâches différentes ne se gênent jamais. Catégorie supprimée :
 * « Sans catégorie », réécrite à la prochaine modification (T3). Refus : gestion désactivée,
 * maintenance. Aucun intitulé ni description dans les journaux (AB09).
 */
import { LIMITS } from '@monptisejour/shared/limits';
import {
  cleanInput,
  compareTasks,
  editTask,
  inputError,
  newTask,
  normalizeTask,
  sameInput,
  setDone,
  type Task,
  type TaskInput,
  type TaskSettings,
} from '@monptisejour/shared/tasks';
import type { ConfigurationSnapshot } from '../configuration/model';
import { type ConfigurationRepository, NotInitializedError } from '../configuration/repository';
import { HttpProblem } from '../problem';
import { Mutex } from '../storage/mutex';
import { EntityValidationError, StorageConflictError } from '../storage/partitionStore';
import type { TaskRepository } from './repository';

/** Tentatives d'une coche en cas d'écriture concurrente sur la même tâche. */
export const MAX_TASK_ATTEMPTS = 5;

export type TaskServiceOptions = {
  tasks: TaskRepository;
  configuration: ConfigurationRepository;
  now?: () => Date;
};
export type TaskChanges = Partial<TaskInput> & { done?: boolean };

export class TaskService {
  private readonly mutex = new Mutex();
  private readonly now: () => Date;

  constructor(private readonly o: TaskServiceOptions) {
    this.now = o.now ?? (() => new Date());
  }

  private async config(): Promise<ConfigurationSnapshot> {
    try {
      return await this.o.configuration.read();
    } catch (err) {
      if (err instanceof NotInitializedError) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
      throw err;
    }
  }

  /** Contrôles communs aux écritures : maintenance, activation ; paramètres en vigueur. */
  private async writable(): Promise<TaskSettings> {
    const c = await this.config();
    if (c.system.maintenance) throw new HttpProblem(503, 'MAINTENANCE');
    if (!c.tasks.enabled) throw new HttpProblem(409, 'TASKS_DISABLED');
    return c.tasks;
  }

  private static refuse(reason: ReturnType<typeof inputError>): never {
    if (reason === 'category') throw new HttpProblem(409, 'UNKNOWN_CATEGORY');
    throw new HttpProblem(400, 'INVALID_TASK');
  }

  /** Toutes les tâches (lecture permise même désactivée), catégories supprimées normalisées. */
  async list(): Promise<Task[]> {
    const settings = (await this.config()).tasks;
    return (await this.o.tasks.list())
      .map((s) => normalizeTask(s.task, settings))
      .sort(compareTasks);
  }

  async get(id: string): Promise<Task> {
    const settings = (await this.config()).tasks;
    const stored = await this.o.tasks.get(id);
    if (!stored) throw new HttpProblem(404, 'NOT_FOUND');
    return normalizeTask(stored.task, settings);
  }

  /**
   * Création avec l'identifiant du client : renvoyée après une coupure avec le même contenu, la
   * tâche existante est rendue (200, aucun doublon) ; contenu différent : 409 ID_CONFLICT.
   */
  create(id: string, input: TaskInput): Promise<{ created: boolean; task: Task }> {
    return this.mutex.run(async () => {
      const settings = await this.writable();
      const clean = cleanInput(input);
      const reason = inputError(clean, settings);
      const existing = await this.o.tasks.get(id);
      if (existing) return TaskService.existing(existing.task, clean, settings);
      if (reason) TaskService.refuse(reason);
      if ((await this.o.tasks.list()).length >= LIMITS.tasks)
        throw new HttpProblem(409, 'LIMIT_REACHED');
      const task = newTask(id, clean, this.now().toISOString());
      try {
        await this.o.tasks.create(task);
      } catch (err) {
        if (err instanceof EntityValidationError) throw new HttpProblem(400, 'INVALID_TASK');
        if (!(err instanceof StorageConflictError)) throw err;
        // Créée au même instant par un autre processus : même règle qu'une nouvelle tentative.
        const other = await this.o.tasks.get(id);
        if (!other) throw err;
        return TaskService.existing(other.task, clean, settings);
      }
      return { created: true, task };
    });
  }

  private static existing(task: Task, input: TaskInput, settings: TaskSettings) {
    const current = normalizeTask(task, settings);
    if (!sameInput(current, input) && !sameInput(task, input))
      throw new HttpProblem(409, 'ID_CONFLICT');
    return { created: false, task: current };
  }

  /** Fiche (T12) : intitulé, description, catégorie et état, avec la révision lue (If-Match). */
  update(id: string, expectedRevision: number, changes: TaskChanges): Promise<Task> {
    return this.mutex.run(async () => {
      const settings = await this.writable();
      const stored = await this.o.tasks.get(id);
      if (!stored) throw new HttpProblem(404, 'NOT_FOUND');
      if (stored.task.revision !== expectedRevision)
        throw new HttpProblem(412, 'PRECONDITION_FAILED');
      const next = editTask(
        normalizeTask(stored.task, settings),
        changes,
        this.now().toISOString(),
      );
      const reason = inputError(next, settings);
      if (reason) TaskService.refuse(reason);
      await this.replaceRevision(next, stored.etag);
      return next;
    });
  }

  /** Coche (`done`) ou réouverture, idempotentes, sans If-Match (T4). */
  setDone(id: string, done: boolean): Promise<Task> {
    return this.mutex.run(async () => {
      const settings = await this.writable();
      for (let attempt = 1; ; attempt++) {
        const stored = await this.o.tasks.get(id);
        if (!stored) throw new HttpProblem(404, 'NOT_FOUND');
        const current = normalizeTask(stored.task, settings);
        const r = setDone(current, done, this.now().toISOString());
        if (!r.changed) return r.task;
        try {
          await this.o.tasks.replace(r.task, stored.etag);
          return r.task;
        } catch (err) {
          if (!(err instanceof StorageConflictError)) throw err;
          if (err.reason === 'not-found') throw new HttpProblem(404, 'NOT_FOUND');
          if (attempt >= MAX_TASK_ATTEMPTS) throw new HttpProblem(409, 'CONCURRENT_MODIFICATION');
        }
      }
    });
  }

  /** Suppression définitive confirmée, avec la révision lue (If-Match). */
  remove(id: string, expectedRevision: number): Promise<void> {
    return this.mutex.run(async () => {
      await this.writable();
      const stored = await this.o.tasks.get(id);
      if (!stored) throw new HttpProblem(404, 'NOT_FOUND');
      if (stored.task.revision !== expectedRevision)
        throw new HttpProblem(412, 'PRECONDITION_FAILED');
      try {
        await this.o.tasks.delete(id, stored.etag);
      } catch (err) {
        if (!(err instanceof StorageConflictError)) throw err;
        if (err.reason === 'not-found') throw new HttpProblem(404, 'NOT_FOUND');
        throw new HttpProblem(412, 'PRECONDITION_FAILED');
      }
    });
  }

  /** Remplacement de la fiche : modifiée entre la lecture et l'écriture → 412. */
  private async replaceRevision(task: Task, etag: string) {
    try {
      await this.o.tasks.replace(task, etag);
    } catch (err) {
      if (err instanceof EntityValidationError) throw new HttpProblem(400, 'INVALID_TASK');
      if (!(err instanceof StorageConflictError)) throw err;
      if (err.reason === 'not-found') throw new HttpProblem(404, 'NOT_FOUND');
      throw new HttpProblem(412, 'PRECONDITION_FAILED');
    }
  }
}
