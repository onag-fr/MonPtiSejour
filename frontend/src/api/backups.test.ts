import { describe, expect, it } from 'vitest';
import { ApiError, type ApiClient, type RequestOptions } from './client';
import {
  type BackupAnalysis,
  backupApi,
  backupFailure,
  type BackupInfo,
  downloadName,
  formatDateTime,
  formatSize,
  sortBackups,
  summaryLines,
} from './backups';

const info = (id: string, createdAt: string): BackupInfo => ({
  id,
  kind: 'daily',
  createdAt,
  sizeBytes: 2048,
  sha256: 'x',
  reservations: 3,
  productVersion: '0.4.5.0',
});

describe('sauvegardes du serveur : présentation (V0.4.5.0)', () => {
  it('date et heure de l’hébergement, tailles lisibles, plus récentes d’abord', () => {
    expect(formatDateTime('2026-12-17T02:00:00.000Z')).toBe('17/12/2026 à 03:00');
    expect(formatDateTime('2026-07-01T01:00:00.000Z')).toBe('01/07/2026 à 03:00');
    expect([formatSize(512), formatSize(2048), formatSize(1_572_864)]).toEqual([
      '512 o',
      '2 Ko',
      '1,5 Mo',
    ]);
    const list = [info('a', '2026-12-01T02:00:00Z'), info('b', '2026-12-17T02:00:00Z')];
    expect(sortBackups(list).map((b) => b.id)).toEqual(['b', 'a']);
    expect(downloadName(list[0])).toBe('MonPtiSejour-a.json');
  });

  it('résumé de l’analyse, sans donnée personnelle', () => {
    const analysis: BackupAnalysis = {
      valid: true,
      errors: [],
      warnings: [],
      sha256: 'x',
      summary: {
        format: 7,
        createdAt: '2026-12-17T02:00:00.000Z',
        reservations: 1,
        platforms: 3,
        options: 0,
        logo: true,
        fromServer: true,
      },
    };
    expect(summaryLines(analysis)).toEqual([
      'Sauvegarde du serveur au format 7, du 17/12/2026 à 03:00',
      '1 réservation · 3 plateformes · 0 option · avec logo',
    ]);
    expect(
      summaryLines({
        ...analysis,
        summary: { ...analysis.summary!, createdAt: null, fromServer: false, logo: false },
      })[0],
    ).toBe('Fichier de sauvegarde au format 7');
    expect(summaryLines({ ...analysis, summary: null })).toEqual([]);
    // Tâches de l'hébergement (V0.9.3.0).
    expect(summaryLines({ ...analysis, summary: { ...analysis.summary!, tasks: 2 } })[1]).toBe(
      '1 réservation · 3 plateformes · 0 option · avec logo · 2 tâches',
    );
  });

  it('échecs : un message par cas, sans donnée technique', () => {
    const e = (kind: ApiError['kind'], status: number, code: string, detail?: string) =>
      backupFailure(new ApiError(kind, status, code, detail));
    expect(backupFailure(Error('x'))).toMatch(/injoignable/);
    expect(e('session', 401, 'X')).toMatch(/Session expirée/);
    expect(e('forbidden', 403, 'X')).toMatch(/Accès refusé/);
    expect(e('maintenance', 503, 'MAINTENANCE')).toMatch(/maintenance/);
    expect(e('unavailable', 503, 'RESTORE_FAILED')).toMatch(/reprendra automatiquement/);
    expect(e('unavailable', 503, 'BACKUP_UNAVAILABLE')).toMatch(/Stockage des sauvegardes/);
    expect(e('conflict', 409, 'CONFIRMATION_REQUIRED')).toMatch(/analysez-le à nouveau/);
    expect(e('notFound', 404, 'NOT_FOUND')).toMatch(/introuvable/);
    expect(e('invalid', 400, 'INVALID_BACKUP', 'Format inconnu.')).toBe(
      'Fichier refusé par le serveur. Format inconnu.',
    );
    expect(e('invalid', 400, 'X')).toBe('Fichier refusé par le serveur.');
    expect(e('unavailable', 500, 'X')).toMatch(/injoignable/);
  });
});

describe('sauvegardes du serveur : points d’accès', () => {
  it('chemins, corps, en-têtes de confirmation et acceptation des avertissements', async () => {
    const calls: [string, string, RequestOptions | undefined][] = [];
    const client: ApiClient = {
      get: (p) => client.request('GET', p),
      request: async <T>(method: string, path: string, o?: RequestOptions) => {
        calls.push([method, path, o]);
        const data =
          path === '/backups'
            ? { backups: [info('a', '2026-12-01T02:00:00Z'), info('b', '2026-12-17T02:00:00Z')] }
            : { path };
        return { data: data as T, version: null, status: 200 };
      },
    };
    const api = backupApi(client);
    const file = new Uint8Array([123, 125]);
    expect((await api.list()).map((b) => b.id)).toEqual(['b', 'a']);
    await api.status();
    await api.create();
    await api.download('daily.2026-12-17');
    await api.analyzeStored('daily.2026-12-17');
    await api.analyzeFile(file);
    await api.restoreStored('daily.2026-12-17', 'abc');
    await api.importFile(file, 'def');
    expect(calls.map(([m, p]) => `${m} ${p}`)).toEqual([
      'GET /backups',
      'GET /backups/status',
      'POST /backups',
      'GET /backups/daily.2026-12-17/download',
      'POST /backups/daily.2026-12-17/validate',
      'POST /backups/validate',
      'POST /backups/daily.2026-12-17/restore',
      'POST /backups/import',
    ]);
    expect(calls[3][2]).toEqual({ binary: true });
    expect(calls[5][2]).toEqual({ raw: { data: file, type: 'application/json' } });
    expect(calls[6][2]).toEqual({ body: { sha256: 'abc', acceptWarnings: true } });
    expect(calls[7][2]).toEqual({
      raw: { data: file, type: 'application/json' },
      headers: { 'X-Backup-Sha256': 'def', 'X-Accept-Warnings': 'true' },
    });
  });
});
