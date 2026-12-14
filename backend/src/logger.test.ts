import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLogger } from './logger';

const fixed = () => new Date('2026-12-14T10:00:00.000Z');

describe('journaux JSON (ADR-046)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('filtre par niveau et écrit une ligne JSON par événement', () => {
    const lines: string[] = [];
    const log = createLogger('info', (l) => lines.push(l), fixed);
    log.debug('ignoré');
    log.info('a', { n: 1 });
    log.warn('b');
    log.error('c', { ok: false, v: null });
    expect(lines.map((l) => JSON.parse(l))).toEqual([
      { time: '2026-12-14T10:00:00.000Z', level: 'info', message: 'a', n: 1 },
      { time: '2026-12-14T10:00:00.000Z', level: 'warn', message: 'b' },
      { time: '2026-12-14T10:00:00.000Z', level: 'error', message: 'c', ok: false, v: null },
    ]);
  });

  it('traçabilité : toujours écrite, champs absents à null (AB09)', () => {
    const lines: string[] = [];
    createLogger('error', (l) => lines.push(l), fixed).trace({
      operation: 'backup.download',
      result: 'success',
      traceId: 't',
    });
    expect(JSON.parse(lines[0])).toEqual({
      time: '2026-12-14T10:00:00.000Z',
      level: 'info',
      message: 'traceability',
      operation: 'backup.download',
      result: 'success',
      traceId: 't',
      userObjectId: null,
      resourceId: null,
    });
  });

  it('sortie standard et horloge réelle par défaut', () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    createLogger('debug').debug('d');
    const line = JSON.parse(String(write.mock.calls[0][0]));
    expect(line).toMatchObject({ level: 'debug', message: 'd' });
    expect(Date.parse(line.time)).not.toBeNaN();
  });
});
