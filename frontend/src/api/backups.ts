/**
 * Sauvegardes du serveur dans l'interface (V0.4.5.0, décisions D2 à D6) : accès aux points
 * d'accès `/backups` (V0.3.6.0) et fonctions pures de présentation, testées sans navigateur.
 */
import { PROPERTY_TIME_ZONE } from '@monptisejour/shared/clock';
import { ApiError, type ApiClient } from './client';

export type BackupKind = 'daily' | 'monthly' | 'manual' | 'pre-restore' | 'import';
export type BackupInfo = {
  id: string;
  kind: BackupKind;
  createdAt: string;
  sizeBytes: number;
  sha256: string;
  reservations: number;
  productVersion: string;
};
export type BackupStatus = {
  lastSuccess: BackupInfo | null;
  nextRunAt: string;
  maintenance: boolean;
};
export type BackupAnalysis = {
  valid: boolean;
  errors: string[];
  warnings: string[];
  summary: {
    format: number;
    createdAt: string | null;
    reservations: number;
    platforms: number;
    options: number;
    logo: boolean;
    /** Tâches de l'hébergement du fichier (V0.9.3.0). */
    tasks?: number;
    fromServer: boolean;
  } | null;
  sha256: string;
};
export type RestoreResult = { restoreId: string; preRestore: string; version: number };

export const BACKUP_KINDS: Record<BackupKind, string> = {
  daily: 'Quotidienne',
  monthly: 'Mensuelle',
  manual: 'Manuelle',
  'pre-restore': 'Avant restauration',
  import: 'Avant import',
};

/** Confirmation d'une restauration ou d'un import (D5). */
export const RESTORE_CONFIRM =
  'Remplacer toutes les données du serveur ? Une sauvegarde préalable est faite automatiquement ; le serveur est en maintenance pendant l’opération.';

const dateTime = new Intl.DateTimeFormat('fr-FR', {
  timeZone: PROPERTY_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
/** Date et heure de l'hébergement (« 17/12/2026 à 03:00 »). */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso)).replace(' ', ' à ');

/** Taille lisible : octets, Ko ou Mo (une décimale au-delà de 1 Mo). */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

/** Sauvegardes de la plus récente à la plus ancienne. */
export const sortBackups = (list: BackupInfo[]) =>
  [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** Résumé d'une analyse, sans donnée personnelle (D5). */
export function summaryLines(a: BackupAnalysis): string[] {
  const s = a.summary;
  if (!s) return [];
  const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;
  return [
    `${s.fromServer ? 'Sauvegarde du serveur' : 'Fichier de sauvegarde'} au format ${s.format}` +
      (s.createdAt ? `, du ${formatDateTime(s.createdAt)}` : ''),
    `${plural(s.reservations, 'réservation')} · ${plural(s.platforms, 'plateforme')} · ${plural(s.options, 'option')} · ${s.logo ? 'avec logo' : 'sans logo'}` +
      (s.tasks === undefined ? '' : ` · ${plural(s.tasks, 'tâche')}`),
  ];
}

/** Nom du fichier téléchargé. */
export const downloadName = (b: Pick<BackupInfo, 'id'>) => `MonPtiSejour-${b.id}.json`;

/** Message d'un échec, sans donnée technique (D6). */
export function backupFailure(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Serveur injoignable : opération impossible.';
  if (err.kind === 'session') return 'Session expirée : reconnectez-vous, puis réessayez.';
  if (err.kind === 'forbidden') return 'Accès refusé : ce compte n’est pas autorisé.';
  if (err.kind === 'maintenance')
    return 'Serveur en maintenance (restauration en cours) : opération impossible pour le moment.';
  if (err.code === 'RESTORE_FAILED')
    return 'Restauration interrompue : le serveur la reprendra automatiquement et reste en maintenance d’ici là.';
  if (err.code === 'BACKUP_UNAVAILABLE')
    return 'Stockage des sauvegardes indisponible pour le moment.';
  if (err.code === 'CONFIRMATION_REQUIRED')
    return 'Le contenu a changé depuis son analyse : analysez-le à nouveau.';
  if (err.kind === 'notFound') return 'Sauvegarde introuvable : elle a peut-être expiré.';
  if (err.kind === 'invalid')
    return 'Fichier refusé par le serveur.' + (err.detail ? ' ' + err.detail : '');
  return 'Serveur injoignable : opération impossible.';
}

const JSON_TYPE = 'application/json';

/** Points d'accès `/backups` (V0.3.6.0). */
export function backupApi(client: ApiClient) {
  const data = async <T>(p: Promise<{ data: T }>) => (await p).data;
  const path = (id: string) => `/backups/${encodeURIComponent(id)}`;
  return {
    list: async () =>
      sortBackups((await data(client.get<{ backups: BackupInfo[] }>('/backups'))).backups),
    status: () => data(client.get<BackupStatus>('/backups/status')),
    create: () => data(client.request<BackupInfo>('POST', '/backups')),
    download: (id: string) =>
      data(
        client.request<Uint8Array<ArrayBuffer>>('GET', path(id) + '/download', {
          binary: true,
        }),
      ),
    analyzeStored: (id: string) =>
      data(client.request<BackupAnalysis>('POST', path(id) + '/validate')),
    analyzeFile: (file: Uint8Array) =>
      data(
        client.request<BackupAnalysis>('POST', '/backups/validate', {
          raw: { data: file, type: JSON_TYPE },
        }),
      ),
    restoreStored: (id: string, sha256: string) =>
      data(
        client.request<RestoreResult>('POST', path(id) + '/restore', {
          body: { sha256, acceptWarnings: true },
        }),
      ),
    importFile: (file: Uint8Array, sha256: string) =>
      data(
        client.request<RestoreResult>('POST', '/backups/import', {
          raw: { data: file, type: JSON_TYPE },
          headers: { 'X-Backup-Sha256': sha256, 'X-Accept-Warnings': 'true' },
        }),
      ),
  };
}
export type BackupApi = ReturnType<typeof backupApi>;
