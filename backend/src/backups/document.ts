/**
 * Fichier de sauvegarde du serveur (V0.3.6.0, BACKUP_RESTORE.md, décision D2 du 17 décembre
 * 2026) : format de données 7 de l'application (paramètres avec le logo en `data:`, réservations),
 * complété d'une section facultative `server` (manifeste, plateformes et options supprimées,
 * dates d'anonymisation). Depuis V0.9.2.0, format de données 8 : checklists de préparation
 * (`checklists`) et checklist par défaut dans les paramètres. Depuis V0.9.3.0, format de données 9 :
 * tâches de l'hébergement (`tasks`) et gestion des tâches dans les paramètres.
 *
 * L'analyse d'un fichier (sauvegarde du serveur ou fichier importé) réutilise les migrations et
 * validations de `shared` (formats 1 à 7, AB06), puis applique les limites propres au serveur
 * (50 versements, taille des entités, AB21) : aucune troncature, refus avec la cause.
 */
import { createHash } from 'node:crypto';
import { analyzeContent, DataError } from '@monptisejour/shared/dataContent';
import type { Booking } from '@monptisejour/shared/domain';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import type { AccommodationOption, PlatformConfig } from '@monptisejour/shared/settings';
import type { ValidatedData } from '@monptisejour/shared/validation';
import { entityErrors } from '@monptisejour/shared/tableStorageModel';
import { normalizeTask, type Task } from '@monptisejour/shared/tasks';
import { z } from 'zod';
import { detectImageType } from '../assets/image';
import { LOGO_MAX_BYTES } from '../contracts';
import {
  type ConfigurationSnapshot,
  toOption,
  toPlatformConfig,
  toSettings,
} from '../configuration/model';
import { reservationToEntity, RESERVATION_PREFIX } from '../planning/model';
import { CHECKLIST_PREFIX, checklistToEntity } from '../checklist/model';
import { TASK_PREFIX, TASKS_PARTITION, taskToEntity } from '../tasks/model';
import type { PlanningSnapshot } from '../planning/repository';
import type { StoredBlob } from '../storage/blobStore';
import { definedProperties } from '../storage/partitionStore';

export const BACKUP_KINDS = ['daily', 'monthly', 'manual', 'pre-restore', 'import'] as const;
export type BackupKind = (typeof BACKUP_KINDS)[number];

/** Version de la section `server` du fichier. */
export const SERVER_SECTION_FORMAT = 1;

const platformShape = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  active: z.boolean(),
  managementUrl: z.string().optional(),
  commissionRateBp: z.number().int().nullable(),
  commissionVatBp: z.number().int().nullable(),
  taxCollector: z.enum(['platform', 'host']).nullable(),
});
const optionShape = z.object({ id: z.string(), name: z.string(), active: z.boolean() });

/** Section propre au serveur ; facultative (fichier du prototype). */
export const ServerSectionSchema = z.object({
  format: z.literal(SERVER_SECTION_FORMAT),
  productVersion: z.string().max(32),
  kind: z.enum(BACKUP_KINDS),
  configVersion: z.number().int().min(0),
  scheduleVersion: z.number().int().min(0),
  deletedPlatforms: z.array(platformShape).max(500),
  deletedOptions: z.array(optionShape).max(500),
  /** Date d'anonymisation de chaque réservation anonymisée (identifiant → date ISO). */
  anonymized: z.record(z.string(), z.string().max(40)),
});
export type ServerSection = z.infer<typeof ServerSectionSchema>;

/** Contenu d'une sauvegarde prêt à être restauré. */
export type BackupContent = {
  /** Données validées : checklists et tâches toujours présentes (vides pour les anciens formats). */
  data: ValidatedData;
  deletedPlatforms: PlatformConfig[];
  deletedOptions: AccommodationOption[];
  anonymized: Record<string, string>;
  /** Logo décodé (type vérifié sur le contenu) ; null : aucun logo. */
  logo: StoredBlob | null;
};

export type BackupSummary = {
  /** Format du fichier analysé (1 à 9 ; 0 : données sans version, refusées). */
  format: number;
  createdAt: string | null;
  reservations: number;
  platforms: number;
  options: number;
  logo: boolean;
  /** Tâches de l'hébergement (format 9 ; 0 pour les formats antérieurs). */
  tasks: number;
  /** Sauvegarde produite par le serveur (section `server` présente). */
  fromServer: boolean;
};

export type BackupAnalysis = {
  valid: boolean;
  errors: string[];
  warnings: string[];
  summary: BackupSummary | null;
  sha256: string;
  content?: BackupContent;
};

export const sha256 = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');

/** Paramètres du prototype avec le logo encodé ; plateformes et options visibles par position. */
function backupSettings(config: ConfigurationSnapshot, logo: StoredBlob | null) {
  const settings = toSettings(
    config.settings,
    config.platforms.filter((p) => p.state !== 'deleted'),
    config.options.filter((o) => o.state !== 'deleted'),
    config.preparation,
    config.tasks,
  );
  return {
    ...settings,
    logo: logo ? `data:${logo.contentType};base64,${logo.data.toString('base64')}` : '',
  };
}

/** Fichier de sauvegarde (JSON) d'un état cohérent de la configuration et du planning. */
export function buildBackup(
  config: ConfigurationSnapshot,
  planning: PlanningSnapshot,
  logo: StoredBlob | null,
  meta: { kind: BackupKind; productVersion: string; createdAt: string },
  tasks: Task[] = [],
): string {
  const bookings: Booking[] = planning.reservations
    .map((r) => r.booking)
    .sort((a, b) => (a.start + a.arrival + a.id).localeCompare(b.start + b.arrival + b.id));
  const anonymized: Record<string, string> = {};
  for (const r of planning.reservations)
    if (r.anonymizedAt) anonymized[r.booking.id] = r.anonymizedAt;
  const server: ServerSection = {
    format: SERVER_SECTION_FORMAT,
    productVersion: meta.productVersion,
    kind: meta.kind,
    configVersion: config.version,
    scheduleVersion: planning.version,
    deletedPlatforms: config.platforms.filter((p) => p.state === 'deleted').map(toPlatformConfig),
    deletedOptions: config.options.filter((o) => o.state === 'deleted').map(toOption),
    anonymized,
  };
  return JSON.stringify({
    schemaVersion: SCHEMA_VERSION,
    createdAt: meta.createdAt,
    settings: backupSettings(config, logo),
    bookings,
    // Checklists de préparation (format 8, V0.9.2.0), par réservation.
    checklists: planning.checklists
      .map((c) => c.checklist)
      .sort((a, b) => a.reservationId.localeCompare(b.reservationId)),
    // Tâches de l'hébergement (format 9, V0.9.3.0), catégories supprimées ramenées à « Sans
    // catégorie » (T3).
    tasks: tasks
      .map((t) => normalizeTask(t, config.tasks))
      .sort((a, b) => a.id.localeCompare(b.id)),
    server,
  });
}

const DATA_URL = /^data:(image\/(?:png|jpeg|webp));base64,(.*)$/;

/** Logo décodé et vérifié sur son contenu ; message d'erreur sinon. */
function decodeLogo(logo: string): StoredBlob | null | string {
  if (!logo) return null;
  const m = DATA_URL.exec(logo);
  if (!m) return 'Logo illisible.';
  const data = Buffer.from(m[2], 'base64');
  if (data.length > LOGO_MAX_BYTES) return 'Logo trop volumineux (2 Mo au plus).';
  if (detectImageType(data) !== m[1]) return 'Logo : format différent du type déclaré.';
  return { data, contentType: m[1] };
}

function readCreatedAt(parsed: unknown) {
  const c = (parsed as { createdAt?: unknown } | null)?.createdAt;
  return typeof c === 'string' && c.length <= 40 ? c : null;
}

/** Avertissement d'un fichier sans tâche alors que le serveur en a (T10, V0.9.3.0). */
export function tasksRemovedWarning(current: number): string {
  return current > 1
    ? `Ce fichier ne contient aucune tâche : les ${current} tâches actuelles seront supprimées par la restauration.`
    : 'Ce fichier ne contient aucune tâche : la tâche actuelle sera supprimée par la restauration.';
}

/**
 * Analyse complète d'un fichier avant toute modification (ADR-043, étape 1) : erreurs bloquantes,
 * avertissements métier de `shared`, résumé et empreinte SHA-256 du contenu reçu. `current` :
 * état du serveur (nombre de tâches), pour annoncer avant toute confirmation la suppression des
 * tâches actuelles par un fichier qui n'en contient pas (T10).
 */
export function analyzeBackup(raw: string, current?: { tasks: number }): BackupAnalysis {
  const digest = sha256(raw);
  const refuse = (errors: string[], summary: BackupSummary | null = null): BackupAnalysis => ({
    valid: false,
    errors,
    warnings: [],
    summary,
    sha256: digest,
  });
  let analyzed: ReturnType<typeof analyzeContent>;
  try {
    analyzed = analyzeContent(raw, true, 'Sauvegarde');
  } catch (err) {
    if (err instanceof DataError) return refuse([err.message, ...err.details]);
    throw err;
  }
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const { data, warnings, from } = analyzed;
  const errors: string[] = [];
  let server: ServerSection | null = null;
  if (parsed.server !== undefined) {
    const s = ServerSectionSchema.safeParse(parsed.server);
    if (s.success) server = s.data;
    else errors.push('Section propre au serveur invalide.');
  }
  const logo = decodeLogo(data.settings.logo);
  if (typeof logo === 'string') errors.push(logo);
  const visibleIds = new Set([
    ...data.settings.platforms.map((p) => p.id),
    ...data.settings.options.map((o) => o.id),
  ]);
  for (const item of [...(server?.deletedPlatforms ?? []), ...(server?.deletedOptions ?? [])])
    if (visibleIds.has(item.id)) errors.push(`Élément supprimé en double : ${item.id}.`);
  data.bookings.forEach((b, i) => {
    const where = `Réservation n° ${i + 1}`;
    const issues = entityErrors({
      PartitionKey: 'PLANNING',
      RowKey: RESERVATION_PREFIX + b.id,
      ...definedProperties(
        reservationToEntity({ booking: b, revision: 1, createdAt: '', updatedAt: '' }),
      ),
    });
    if (issues.length) errors.push(`${where} : trop volumineuse pour le stockage du serveur.`);
  });
  data.checklists.forEach((c, i) => {
    const issues = entityErrors({
      PartitionKey: 'PLANNING',
      RowKey: CHECKLIST_PREFIX + c.reservationId,
      ...definedProperties(checklistToEntity(c)),
    });
    if (issues.length)
      errors.push(
        `Checklist de préparation n° ${i + 1} : trop volumineuse pour le stockage du serveur.`,
      );
  });
  data.tasks.forEach((t, i) => {
    const issues = entityErrors({
      PartitionKey: TASKS_PARTITION,
      RowKey: TASK_PREFIX + t.id,
      ...definedProperties(taskToEntity(t)),
    });
    if (issues.length)
      errors.push(
        `Tâche n° ${i + 1} : identifiant ou contenu incompatible avec le stockage du serveur.`,
      );
  });
  const fileTasks = data.tasks.length;
  const summary: BackupSummary = {
    format: from,
    createdAt: readCreatedAt(parsed),
    reservations: data.bookings.length,
    platforms: data.settings.platforms.length + (server?.deletedPlatforms.length ?? 0),
    options: data.settings.options.length + (server?.deletedOptions.length ?? 0),
    logo: !!data.settings.logo,
    tasks: fileTasks,
    fromServer: !!server,
  };
  if (errors.length) return refuse(errors, summary);
  return {
    valid: true,
    errors: [],
    warnings: [
      ...(current && current.tasks > 0 && !fileTasks ? [tasksRemovedWarning(current.tasks)] : []),
      ...warnings,
    ],
    summary,
    sha256: digest,
    content: {
      data,
      deletedPlatforms: (server?.deletedPlatforms ?? []) as PlatformConfig[],
      deletedOptions: server?.deletedOptions ?? [],
      anonymized: server?.anonymized ?? {},
      logo: logo as StoredBlob | null,
    },
  };
}
