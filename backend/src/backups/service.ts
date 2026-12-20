/**
 * Sauvegardes du serveur (V0.3.6.0, BACKUP_RESTORE.md, ADR-018, ADR-069) : sauvegarde quotidienne
 * (et mensuelle, copie de la première du mois), manuelle et préalable à une restauration, dans le
 * conteneur privé `backups` du compte de sauvegarde.
 *
 * - Cohérence par lecture optimiste : marqueurs CONFIG_VERSION et SCHEDULE_VERSION lus avec les
 *   deux tables, puis relus ; nouvelle lecture s'ils ont changé.
 * - Création exclusive : une sauvegarde quotidienne ou mensuelle déjà présente n'est jamais
 *   réécrite (deux processus ne produisent pas deux fois la même).
 * - Manifeste dans les métadonnées du blob (date, version du produit, nombre de réservations,
 *   SHA-256) ; contenu relu et empreinte vérifiée après l'écriture.
 * - Aucune suppression de sauvegarde par l'API (rétention par le cycle de vie, 0.9.x).
 * - Stockage de sauvegarde indisponible : 503 BACKUP_UNAVAILABLE sur ces seuls points d'accès,
 *   sans effet sur la santé ni sur le reste de l'application (AB12).
 */
import { randomBytes } from 'node:crypto';
import { PROPERTY_TIME_ZONE, wallClock, zonedInstant } from '@monptisejour/shared/clock';
import type { ConfigurationSnapshot } from '../configuration/model';
import { type ConfigurationRepository, NotInitializedError } from '../configuration/repository';
import type { BackupInfo, BackupStatus } from '../contracts';
import type { Logger } from '../logger';
import { errorCode } from '../persistence';
import type { PlanningRepository, PlanningSnapshot } from '../planning/repository';
import type { Task } from '@monptisejour/shared/tasks';
import type { TaskRepository } from '../tasks/repository';
import { HttpProblem } from '../problem';
import type { BlobInfo, BlobStore, StoredBlob } from '../storage/blobStore';
import { analyzeBackup, BACKUP_KINDS, type BackupKind, buildBackup, sha256 } from './document';

/** Heure murale de la sauvegarde quotidienne (Europe/Paris). */
export const DAILY_BACKUP_TIME = '03:00';
/** Lectures au plus pour obtenir un état cohérent des deux tables. */
export const MAX_CONSISTENT_READS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

export type BackupServiceOptions = {
  configuration: ConfigurationRepository;
  planning: PlanningRepository;
  /** Tâches de l'hébergement (V0.9.3.0) : sauvegardées et comptées à l'analyse. */
  tasks: TaskRepository;
  assets: BlobStore;
  backups: BlobStore;
  productVersion: string;
  logger: Logger;
  now?: () => Date;
};

export type ConsistentState = {
  config: ConfigurationSnapshot;
  planning: PlanningSnapshot;
  logo: StoredBlob | null;
  /** Tâches (entités indépendantes, sans marqueur : chacune est lue dans un état cohérent). */
  tasks: Task[];
};

const ID = /^(daily|monthly|manual|pre-restore|import)\.([0-9A-Za-z-]{1,64})$/;

/** Nom du blob d'une sauvegarde à partir de son identifiant public ; null si invalide. */
export function blobName(id: string): string | null {
  const m = ID.exec(id);
  return m ? `${m[1]}/${m[2]}.json` : null;
}

/** Identifiant public d'un blob de sauvegarde ; null s'il n'en est pas un. */
export function backupId(name: string): string | null {
  const m = /^([a-z-]+)\/([0-9A-Za-z-]{1,64})\.json$/.exec(name);
  return m && (BACKUP_KINDS as readonly string[]).includes(m[1]) ? `${m[1]}.${m[2]}` : null;
}

/** Manifeste lu dans les métadonnées ; null pour un blob étranger ou incomplet. */
function toInfo(b: BlobInfo): BackupInfo | null {
  const id = backupId(b.name);
  const m = b.metadata;
  if (!id || !m.sha256 || !m.createdat || !m.kind) return null;
  return {
    id,
    kind: m.kind as BackupKind,
    createdAt: m.createdat,
    sizeBytes: b.size,
    sha256: m.sha256,
    reservations: Number(m.reservations ?? 0),
    productVersion: m.productversion ?? '',
  };
}

const compact = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d+/, '');

export class BackupService {
  private readonly now: () => Date;
  private containerReady = false;

  constructor(private readonly o: BackupServiceOptions) {
    this.now = o.now ?? (() => new Date());
  }

  /** Conteneur créé à la première utilisation (jamais à l'initialisation, AB12). */
  private async store(): Promise<BlobStore> {
    if (!this.containerReady) {
      await this.o.backups.ensureContainer();
      this.containerReady = true;
    }
    return this.o.backups;
  }

  /** Opération sur le stockage de sauvegarde : panne traduite en 503 sans détail. */
  private async guarded<T>(task: () => Promise<T>): Promise<T> {
    try {
      return await task();
    } catch (err) {
      if (err instanceof HttpProblem) throw err;
      if (err instanceof NotInitializedError) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
      this.o.logger.warn('backup_storage_error', { error: errorCode(err) });
      throw new HttpProblem(503, 'BACKUP_UNAVAILABLE');
    }
  }

  /** État cohérent des deux tables (lecture optimiste) et logo en vigueur. */
  async consistentState(): Promise<ConsistentState> {
    for (let attempt = 1; attempt <= MAX_CONSISTENT_READS; attempt++) {
      const config = await this.o.configuration.read();
      const planning = await this.o.planning.read();
      if (
        (await this.o.configuration.markerEtag()) === config.markerEtag &&
        (await this.o.planning.markerEtag()) === planning.markerEtag
      ) {
        const name = config.settings.logoBlob;
        const logo = name ? await this.o.assets.get(name) : null;
        const tasks = (await this.o.tasks.list()).map((s) => s.task);
        return { config, planning, logo, tasks };
      }
    }
    throw new Error('BACKUP_INCONSISTENT');
  }

  /**
   * Écrit une sauvegarde de l'état courant sous le nom donné (création exclusive) et vérifie son
   * contenu ; renvoie null si une sauvegarde de ce nom existait déjà.
   */
  private async write(
    kind: BackupKind,
    name: string,
    content?: string,
  ): Promise<{ info: BackupInfo; content: string } | null> {
    const store = await this.store();
    const createdAt = this.now().toISOString();
    let raw = content;
    if (raw === undefined) {
      const state = await this.consistentState();
      raw = buildBackup(
        ...this.stateArgs(state),
        { kind, productVersion: this.o.productVersion, createdAt },
        state.tasks,
      );
    }
    const data = Buffer.from(raw, 'utf8');
    const digest = sha256(data);
    const reservations = (JSON.parse(raw) as { bookings: unknown[] }).bookings.length;
    const metadata = {
      sha256: digest,
      kind,
      createdat: createdAt,
      reservations: String(reservations),
      productversion: this.o.productVersion,
    };
    if (!(await store.create(name, data, 'application/json', metadata))) return null;
    const stored = await store.get(name);
    if (!stored || sha256(stored.data) !== digest) throw new Error('BACKUP_VERIFY_FAILED');
    const info = toInfo({ name, size: data.length, metadata }) as BackupInfo;
    this.o.logger.info('backup_succeeded', {
      kind,
      backupId: info.id,
      sizeBytes: info.sizeBytes,
      reservations,
    });
    return { info, content: raw };
  }

  private stateArgs(s: ConsistentState) {
    return [s.config, s.planning, s.logo] as const;
  }

  private uniqueName(kind: BackupKind) {
    return `${kind}/${compact(this.now().toISOString())}-${randomBytes(3).toString('hex')}.json`;
  }

  /** Sauvegarde à nom unique (manuelle ou préalable à une restauration). */
  async createUnique(kind: 'manual' | 'pre-restore'): Promise<BackupInfo> {
    try {
      const written = await this.write(kind, this.uniqueName(kind));
      return (written as { info: BackupInfo }).info;
    } catch (err) {
      this.o.logger.error('backup_failed', { kind, error: errorCode(err) });
      throw err;
    }
  }

  /** Sauvegarde manuelle (POST /backups) ; refusée en maintenance. */
  async manual(): Promise<BackupInfo> {
    return this.guarded(async () => {
      const config = await this.o.configuration.read();
      if (config.system.maintenance) throw new HttpProblem(503, 'MAINTENANCE');
      return this.createUnique('manual');
    });
  }

  /** Conserve un fichier importé avant sa restauration (reprise après interruption). */
  async keepImport(raw: string): Promise<BackupInfo> {
    return this.guarded(async () => {
      const written = await this.write('import', this.uniqueName('import'), raw);
      return (written as { info: BackupInfo }).info;
    });
  }

  /**
   * Sauvegarde quotidienne si elle est due : aucune pour la date du jour et heure de sauvegarde
   * atteinte, ou dernière sauvegarde de plus de 24 h (rattrapage au démarrage). La première du
   * mois est copiée en sauvegarde mensuelle. Renvoie la sauvegarde créée, sinon null.
   */
  async runDaily(): Promise<BackupInfo | null> {
    const now = this.now();
    const { date, time } = wallClock(now, PROPERTY_TIME_ZONE);
    try {
      const config = await this.o.configuration.read();
      if (config.system.maintenance) return null;
      const store = await this.store();
      const daily = (await store.list('daily/')).map(toInfo).filter((i) => !!i);
      if (daily.some((i) => i.id === `daily.${date}`)) return null;
      const last = daily.reduce((m, i) => (i.createdAt > m ? i.createdAt : m), '');
      const stale = !last || now.getTime() - Date.parse(last) >= DAY_MS;
      if (time < DAILY_BACKUP_TIME && !stale) return null;
      const written = await this.write('daily', `daily/${date}.json`);
      if (!written) return null;
      await this.write('monthly', `monthly/${date.slice(0, 7)}.json`, written.content);
      return written.info;
    } catch (err) {
      this.o.logger.error('backup_failed', { kind: 'daily', error: errorCode(err) });
      return null;
    }
  }

  /** Sauvegardes, les plus récentes d'abord. */
  async list(): Promise<BackupInfo[]> {
    return this.guarded(async () => {
      const blobs = await (await this.store()).list('');
      return blobs
        .map(toInfo)
        .filter((i) => !!i)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    });
  }

  /** Dernière sauvegarde réussie (hors fichiers importés) et prochaine exécution planifiée. */
  async status(): Promise<BackupStatus> {
    const backups = await this.list();
    const config = await this.guarded(() => this.o.configuration.read());
    return {
      lastSuccess: backups.find((b) => b.kind !== 'import') ?? null,
      nextRunAt: new Date(nextDailyRun(this.now())).toISOString(),
      maintenance: !!config.system.maintenance,
    };
  }

  /** Contenu d'une sauvegarde ; 404 si elle n'existe pas. */
  async content(id: string): Promise<string> {
    const name = blobName(id);
    if (!name) throw new HttpProblem(404, 'NOT_FOUND');
    return this.guarded(async () => {
      const blob = await (await this.store()).get(name);
      if (!blob) throw new HttpProblem(404, 'NOT_FOUND');
      return blob.data.toString('utf8');
    });
  }

  /**
   * Analyse d'un fichier avec l'état du serveur (nombre de tâches, lu par projection), pour
   * annoncer la suppression des tâches actuelles avant toute confirmation (T10).
   */
  async analyze(raw: string) {
    const tasks = (await this.guarded(() => this.o.tasks.signature())).total;
    return analyzeBackup(raw, { tasks });
  }

  /** Analyse d'une sauvegarde du serveur (comme un fichier importé). */
  async analyzeStored(id: string) {
    return this.analyze(await this.content(id));
  }
}

/** Instant de la prochaine sauvegarde quotidienne (heure murale de l'hébergement). */
export function nextDailyRun(now: Date): number {
  const { date, time } = wallClock(now, PROPERTY_TIME_ZONE);
  if (time < DAILY_BACKUP_TIME) return zonedInstant(`${date}T${DAILY_BACKUP_TIME}`);
  const next = new Date(Date.parse(`${date}T12:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
  return zonedInstant(`${next}T${DAILY_BACKUP_TIME}`);
}
