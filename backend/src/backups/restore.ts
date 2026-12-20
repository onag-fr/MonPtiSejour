/**
 * Restauration et import (V0.3.6.0, ADR-043, BACKUP_RESTORE.md) : même procédure pour une
 * sauvegarde du serveur et pour un fichier importé (AB05).
 *
 * 1. Analyse complète du fichier avant toute modification (AB21) ; l'empreinte SHA-256 du fichier
 *    analysé et l'acceptation explicite des avertissements sont exigées (confirmation).
 * 2. Mode maintenance persistant dans SYSTEM (ADR-068), avec l'état de la restauration, et
 *    incrément des deux marqueurs : toute écriture lancée avant échoue.
 * 3. Sauvegarde préalable vérifiée (`pre-restore`).
 * 4. Écriture idempotente de toutes les entités, suppression des entités absentes.
 * 5. Contrôle d'intégrité (contenu relu comparé au fichier, invariants de `shared`).
 * 6. Anonymisation des données restaurées (AB13, ADR-064).
 * 7. Levée de la maintenance.
 *
 * Après une interruption (échec, arrêt du processus), l'application reste en maintenance et la
 * restauration est reprise depuis l'étape 3 par la planification, sans risque puisqu'elle est
 * idempotente. Après trois échecs, la sauvegarde préalable est restaurée par la même procédure.
 * L'application n'est jamais rouverte dans un état partiel.
 */
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { ReservationChecklist } from '@monptisejour/shared/checklist';
import type { Booking } from '@monptisejour/shared/domain';
import { summarize, validateData } from '@monptisejour/shared/validation';
import {
  type OptionRecord,
  type PlatformRecord,
  type RestoreState,
  type SettingsRecord,
  stateOf,
  toSettings,
} from '../configuration/model';
import type { ConfigurationRepository } from '../configuration/repository';
import type { Logger } from '../logger';
import { errorCode } from '../persistence';
import type { ReservationRecord } from '../planning/model';
import type { PlanningRepository } from '../planning/repository';
import type { Task } from '@monptisejour/shared/tasks';
import type { TaskRepository } from '../tasks/repository';
import { HttpProblem } from '../problem';
import { Mutex } from '../storage/mutex';
import type { BlobStore } from '../storage/blobStore';
import type { BackupAnalysis, BackupContent } from './document';
import type { BackupService } from './service';

/** Tentatives avant de restaurer la sauvegarde préalable. */
export const MAX_RESTORE_ATTEMPTS = 3;
export const MAINTENANCE_REASON = 'restore';

export type RestoreServiceOptions = {
  configuration: ConfigurationRepository;
  planning: PlanningRepository;
  /** Tâches de l'hébergement (V0.9.3.0) : remplacées par celles du fichier. */
  tasks: TaskRepository;
  assets: BlobStore;
  backups: BackupService;
  logger: Logger;
  /** Anonymisation des données restaurées (V0.3.6.0) ; renvoie le nombre de réservations. */
  anonymize?: () => Promise<number>;
  now?: () => Date;
};

export type Confirmation = { sha256: string; acceptWarnings: boolean };
export type RestoreResult = { restoreId: string; preRestore: string; version: number };

/** Analyse publique (sans le contenu décodé). */
export const publicAnalysis = ({ content: _c, ...analysis }: BackupAnalysis) => analysis;

const LOGO_PREFIX = 'logo-';

export class RestoreService {
  private readonly mutex = new Mutex();
  private readonly now: () => Date;

  constructor(private readonly o: RestoreServiceOptions) {
    this.now = o.now ?? (() => new Date());
  }

  private at() {
    return this.now().toISOString();
  }

  /** Confirmation explicite du fichier analysé (étape 1). */
  private confirm(analysis: BackupAnalysis, c: Confirmation) {
    if (!analysis.valid)
      throw new HttpProblem(400, 'INVALID_BACKUP', 'Sauvegarde invalide.', {
        issues: summarize(analysis.errors),
      });
    if (c.sha256 !== analysis.sha256)
      throw new HttpProblem(409, 'CONFIRMATION_REQUIRED', 'Fichier différent du fichier analysé.');
    if (analysis.warnings.length && !c.acceptWarnings)
      throw new HttpProblem(409, 'CONFIRMATION_REQUIRED', 'Avertissements non acceptés.');
  }

  /** Import d'un fichier : conservé dans les sauvegardes (reprise), puis restauré. */
  importFile(raw: string, c: Confirmation): Promise<RestoreResult> {
    return this.mutex.run(async () => {
      this.confirm(await this.o.backups.analyze(raw), c);
      await this.refuseIfMaintenance();
      const kept = await this.o.backups.keepImport(raw);
      return this.start(kept.id, kept.sha256);
    });
  }

  /** Restauration d'une sauvegarde du serveur. */
  restoreStored(id: string, c: Confirmation): Promise<RestoreResult> {
    return this.mutex.run(async () => {
      this.confirm(await this.o.backups.analyzeStored(id), c);
      await this.refuseIfMaintenance();
      return this.start(id, c.sha256);
    });
  }

  private async refuseIfMaintenance() {
    const s = await this.o.configuration.read();
    if (s.system.maintenance) throw new HttpProblem(503, 'MAINTENANCE');
  }

  /** Étape 2 : maintenance persistante et état de la restauration, marqueurs incrémentés. */
  private async start(source: string, sha256: string): Promise<RestoreResult> {
    const at = this.at();
    const restore: RestoreState = {
      id: randomUUID(),
      source,
      sha256,
      preRestore: null,
      preRestoreSha256: null,
      phase: 'restore',
      attempts: 0,
      startedAt: at,
    };
    const s = await this.o.configuration.read();
    await this.o.configuration.writeSystem(
      {
        ...s.system,
        maintenance: { reason: MAINTENANCE_REASON, since: at },
        restore,
        updatedAt: at,
      },
      s,
    );
    await this.o.planning.touch(at);
    this.o.logger.info('maintenance_enabled', {
      reason: MAINTENANCE_REASON,
      restoreId: restore.id,
    });
    this.o.logger.info('restore_started', { restoreId: restore.id, source });
    return this.run();
  }

  /**
   * Reprise d'une restauration interrompue (planification, démarrage) ; false s'il n'y en a pas.
   * Un échec est journalisé, jamais propagé : l'application reste en maintenance.
   */
  resume(): Promise<boolean> {
    return this.mutex.run(async () => {
      const s = await this.o.configuration.read();
      if (!s.system.restore) return false;
      this.o.logger.info('restore_resumed', {
        restoreId: s.system.restore.id,
        phase: s.system.restore.phase,
        attempts: s.system.restore.attempts,
      });
      try {
        await this.run();
      } catch {
        // déjà journalisé par run()
      }
      return true;
    });
  }

  private async saveState(restore: RestoreState) {
    const s = await this.o.configuration.read();
    await this.o.configuration.writeSystem({ ...s.system, restore, updatedAt: this.at() }, s);
  }

  /** Étapes 3 à 7 ; en cas d'échec, tentative comptée et maintenance maintenue. */
  private async run(): Promise<RestoreResult> {
    let state = (await this.o.configuration.read()).system.restore as RestoreState;
    try {
      if (!state.preRestore) {
        const pre = await this.o.backups.createUnique('pre-restore');
        state = { ...state, preRestore: pre.id, preRestoreSha256: pre.sha256 };
        await this.saveState(state);
      }
      const analysis = await this.o.backups.analyzeStored(state.source);
      if (!analysis.valid || analysis.sha256 !== state.sha256 || !analysis.content)
        throw new Error('RESTORE_SOURCE_INVALID');
      const version = await this.apply(analysis.content);
      await this.verify(analysis.content);
      const anonymized = this.o.anonymize ? await this.o.anonymize() : 0;
      await this.finish();
      this.o.logger.info('restore_succeeded', {
        restoreId: state.id,
        phase: state.phase,
        reservations: analysis.content.data.bookings.length,
        anonymized,
      });
      return { restoreId: state.id, preRestore: state.preRestore as string, version: version + 1 };
    } catch (err) {
      const attempts = state.attempts + 1;
      const fallback =
        attempts >= MAX_RESTORE_ATTEMPTS && state.phase === 'restore' && !!state.preRestore;
      const next: RestoreState = fallback
        ? {
            ...state,
            phase: 'fallback',
            source: state.preRestore as string,
            sha256: state.preRestoreSha256 as string,
            attempts: 0,
          }
        : { ...state, attempts };
      await this.saveState(next).catch(() => undefined);
      this.o.logger.error('restore_failed', {
        restoreId: state.id,
        phase: state.phase,
        attempts,
        fallback,
        error: errorCode(err),
      });
      throw new HttpProblem(
        503,
        'RESTORE_FAILED',
        'Restauration interrompue : l’application reste en maintenance et la restauration sera reprise automatiquement.',
      );
    }
  }

  /** Étape 4 : écriture idempotente du contenu ; renvoie la version de configuration écrite. */
  private async apply(content: BackupContent): Promise<number> {
    const at = this.at();
    const {
      platforms,
      options,
      logo: _logo,
      preparation,
      tasks: taskSettings,
      ...general
    } = content.data.settings;
    let logoBlob: string | null = null;
    if (content.logo) {
      logoBlob = LOGO_PREFIX + randomUUID();
      await this.o.assets.put(logoBlob, content.logo.data, content.logo.contentType);
    }
    const settings: SettingsRecord = {
      ...general,
      logoContentType: content.logo?.contentType ?? null,
      logoBlob,
      createdAt: at,
      updatedAt: at,
    };
    const stamp = { createdAt: at, updatedAt: at };
    const platformRecords: PlatformRecord[] = [
      ...platforms.map(({ active, ...p }) => ({ ...p, state: stateOf(active) })),
      ...content.deletedPlatforms.map(({ active: _a, ...p }) => ({
        ...p,
        state: 'deleted' as const,
      })),
    ].map((p, position) => ({ ...p, position, ...stamp }));
    const optionRecords: OptionRecord[] = [
      ...options.map(({ active, ...o }) => ({ ...o, state: stateOf(active) })),
      ...content.deletedOptions.map(({ active: _a, ...o }) => ({
        ...o,
        state: 'deleted' as const,
      })),
    ].map((o, position) => ({ ...o, position, ...stamp }));
    const version = await this.o.configuration.replaceAll(
      {
        settings,
        platforms: platformRecords,
        options: optionRecords,
        preparation,
        tasks: taskSettings,
      },
      at,
    );
    const current = new Map(
      (await this.o.planning.read()).reservations.map((r) => [r.booking.id, r]),
    );
    const records = content.data.bookings.map((booking): ReservationRecord => {
      const existing = current.get(booking.id);
      const record: ReservationRecord = {
        booking,
        revision: (existing?.revision ?? 0) + 1,
        createdAt: existing?.createdAt ?? at,
        updatedAt: at,
      };
      const anonymizedAt = content.anonymized[booking.id];
      if (anonymizedAt) record.anonymizedAt = anonymizedAt;
      return record;
    });
    // Checklists de préparation (V0.9.2.0) : celles du fichier, les autres supprimées.
    await this.o.planning.replaceAll(records, at, content.data.checklists);
    // Tâches (V0.9.3.0) : celles du fichier (aucune pour les formats antérieurs, T10), les autres
    // supprimées ; partition TASKS distincte, écriture idempotente.
    await this.o.tasks.replaceAll(content.data.tasks);
    return version;
  }

  /** Étape 5 : contenu relu identique au fichier et invariants de `shared` respectés. */
  private async verify(content: BackupContent) {
    const config = await this.o.configuration.read();
    const planning = await this.o.planning.read();
    const visible = (s: { state: string }) => s.state !== 'deleted';
    const settings = toSettings(
      config.settings,
      config.platforms.filter(visible),
      config.options.filter(visible),
      config.preparation,
      config.tasks,
    );
    // Adresse de gestion vide : non stockée (comme à l'enregistrement d'une plateforme).
    const expected = {
      ...content.data.settings,
      logo: '',
      platforms: content.data.settings.platforms.map(({ managementUrl, ...p }) =>
        managementUrl ? { ...p, managementUrl } : p,
      ),
    };
    const byId = (a: Booking, b: Booking) => a.id.localeCompare(b.id);
    const bookings = planning.reservations.map((r) => r.booking).sort(byId);
    // Checklists indexées par réservation : comparaison indépendante de l'ordre de lecture.
    const byOwner = (list: ReservationChecklist[]) =>
      Object.fromEntries(list.map((c) => [c.reservationId, c]));
    const checklists = planning.checklists.map((c) => c.checklist);
    const byTaskId = (list: Task[]) => Object.fromEntries(list.map((x) => [x.id, x]));
    const tasks = (await this.o.tasks.list()).map((s) => s.task);
    const deleted =
      config.platforms.length - settings.platforms.length === content.deletedPlatforms.length &&
      config.options.length - settings.options.length === content.deletedOptions.length;
    const sameLogo =
      (config.settings.logoContentType ?? null) === (content.logo?.contentType ?? null);
    if (
      !isDeepStrictEqual(settings, expected) ||
      !isDeepStrictEqual(bookings, [...content.data.bookings].sort(byId)) ||
      !isDeepStrictEqual(byOwner(checklists), byOwner(content.data.checklists)) ||
      !isDeepStrictEqual(byTaskId(tasks), byTaskId(content.data.tasks)) ||
      !deleted ||
      !sameLogo ||
      validateData({ settings, bookings, checklists, tasks }).errors.length
    )
      throw new Error('RESTORE_INTEGRITY');
  }

  /** Étape 7 : levée de la maintenance, état effacé, logos inutilisés supprimés. */
  private async finish() {
    const at = this.at();
    const s = await this.o.configuration.read();
    const { restore: _r, ...system } = s.system;
    await this.o.configuration.writeSystem({ ...system, maintenance: null, updatedAt: at }, s);
    await this.o.planning.touch(at);
    this.o.logger.info('maintenance_disabled', { reason: MAINTENANCE_REASON });
    const keep = s.settings.logoBlob;
    for (const blob of await this.o.assets.list(LOGO_PREFIX))
      if (blob.name !== keep) await this.o.assets.delete(blob.name).catch(() => undefined);
  }
}
