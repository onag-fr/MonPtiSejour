/**
 * Tâches de l'hébergement côté serveur (V0.9.3.0, ANALYSE_0.9.3.0.md, arbitrage T1) : une entité
 * TASK_<id> par tâche, dans une partition TASKS de la table Planning, distincte de la partition
 * PLANNING (réservations, checklists) : aucune nouvelle table ni ressource. Chaque entité a son
 * propre ETag ; contenu contrôlé par `shared` à la lecture (une entité illisible n'est jamais
 * ignorée en silence).
 */
import { pickTask, type Task, taskErrors } from '@monptisejour/shared/tasks';
import { STORAGE_SCHEMA_VERSION } from '../configuration/model';
import type { EntityProperties, EntityValue } from '../storage/partitionStore';

export const TASKS_PARTITION = 'TASKS';
export const TASK_PREFIX = 'TASK_';
/** Propriétés lues pour l'empreinte des tâches (T17-c) : ni intitulé ni description. */
export const SIGNATURE_PROPERTIES = ['done', 'revision', 'updatedAt'] as const;

/** Tâche lue avec l'ETag interne de son entité (jamais exposé au client). */
export type StoredTask = { task: Task; etag: string };

export class CorruptTaskError extends Error {
  constructor(rowKey: string, issue: string) {
    super(`Entité ${rowKey} illisible : ${issue}`);
  }
}

/** Valeur nulle non stockée (convention des entités du serveur). */
export function taskToEntity(t: Task): EntityProperties {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    categoryId: t.categoryId ?? undefined,
    title: t.title,
    description: t.description ?? undefined,
    done: t.done,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    completedAt: t.completedAt ?? undefined,
    revision: t.revision,
  };
}

export function taskFromEntity(
  rowKey: string,
  p: Record<string, EntityValue>,
  etag: string,
): StoredTask {
  const task = {
    id: rowKey.slice(TASK_PREFIX.length),
    categoryId: p.categoryId ?? null,
    title: p.title,
    description: p.description ?? null,
    done: p.done,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    completedAt: p.completedAt ?? null,
    revision: p.revision,
  };
  const errors = taskErrors(task);
  if (errors.length) throw new CorruptTaskError(rowKey, errors[0]);
  return { task: pickTask(task as Task), etag };
}
