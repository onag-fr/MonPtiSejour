import { describe, expect, it, vi } from 'vitest';
import { loadConfig } from './config';
import { createApp } from './app';
import { createLogger } from './logger';
import { createPersistence, initializeWithRetry, type Persistence } from './persistence';
import request from 'supertest';
import { azuriteStorage } from './testing/azurite';

const silent = () => {
  const lines: Record<string, unknown>[] = [];
  return {
    lines,
    logger: createLogger('debug', (l) => lines.push(JSON.parse(l) as Record<string, unknown>)),
  };
};

describe('persistance (V0.3.3.0)', () => {
  it('mémoire : non prête avant l’initialisation, prête après', async () => {
    const p = createPersistence({ kind: 'memory' });
    expect(p.isReady()).toBe(false);
    await p.initialize(() => new Date('2026-12-15T08:00:00Z'));
    expect(p.isReady()).toBe(true);
    expect((await p.configuration.read()).settings.createdAt).toBe('2026-12-15T08:00:00.000Z');
    expect((await p.planning.references()).platformIds.size).toBe(0);
  });

  it('Azurite : tables créées, configuration et planning initialisés', async () => {
    const { storage, cleanup } = await azuriteStorage(['Configuration', 'Planning']);
    try {
      const p = createPersistence(storage);
      await p.initialize();
      await p.initialize();
      expect(p.isReady()).toBe(true);
      expect((await p.configuration.read()).version).toBe(1);
    } finally {
      await cleanup();
    }
  });

  it('nouvelles tentatives espacées jusqu’au succès, journaux sans détail', async () => {
    const { lines, logger } = silent();
    let calls = 0;
    const p = {
      isReady: () => calls > 2,
      initialize: async () => {
        if (++calls <= 2) throw Object.assign(new Error('détail sensible'), { code: 'ENOTFOUND' });
      },
    } as unknown as Persistence;
    const waits: number[] = [];
    expect(await initializeWithRetry(p, logger, async (ms) => void waits.push(ms))).toBe(true);
    expect(waits).toEqual([1000, 2000]);
    expect(lines.map((l) => [l.message, l.error ?? null])).toEqual([
      ['storage_init_failed', 'ENOTFOUND'],
      ['storage_init_failed', 'ENOTFOUND'],
      ['storage_ready', null],
    ]);
    expect(JSON.stringify(lines)).not.toContain('détail sensible');
  });

  it('nombre de tentatives borné ; erreurs sans code ; attente plafonnée à 30 s', async () => {
    const { lines, logger } = silent();
    const failing = (err: unknown) =>
      ({
        isReady: () => false,
        initialize: async () => {
          throw err;
        },
      }) as unknown as Persistence;
    const waits: number[] = [];
    expect(
      await initializeWithRetry(
        failing(new TypeError('x')),
        logger,
        async (ms) => void waits.push(ms),
        7,
      ),
    ).toBe(false);
    expect(waits).toEqual([1000, 2000, 4000, 8000, 16000, 30000]);
    expect(lines[0].error).toBe('TypeError');
    expect(await initializeWithRetry(failing('texte'), logger, async () => {}, 1)).toBe(false);
    expect(lines.at(-1)?.error).toBe('inconnue');
    // Attente réelle par défaut entre deux tentatives (1 s, horloge simulée).
    vi.useFakeTimers();
    try {
      const pending = initializeWithRetry(failing(new Error('y')), logger, undefined, 2);
      await vi.advanceTimersByTimeAsync(1000);
      expect(await pending).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('santé : 503 sans détail tant que le stockage n’est pas prêt, 200 ensuite', async () => {
    const config = loadConfig({});
    const persistence = createPersistence({ kind: 'memory' });
    const app = createApp({ config, logger: silent().logger, persistence });
    const before = await request(app).get('/api/v1/health');
    expect(before.status).toBe(503);
    expect(before.body).toEqual({ status: 'unavailable' });
    await persistence.initialize();
    const after = await request(app).get('/api/v1/health');
    expect(after.status).toBe(200);
    expect(after.body).toEqual({ status: 'ok' });
  });
});
