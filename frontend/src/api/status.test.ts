/** Décisions de l'état du serveur (V0.4.1.0, D4 à D6). */
import { describe, expect, it } from 'vitest';
import { ApiError } from './client';
import { NORMAL_DELAY_MS, nextDelay, PROBLEM_DELAY_MS, problemOf, remoteChange } from './status';

describe('état du serveur', () => {
  it('problème affiché selon l’erreur', () => {
    const e = (kind: ApiError['kind']) => new ApiError(kind, 0, 'X');
    expect(
      [
        e('session'),
        e('forbidden'),
        e('maintenance'),
        e('network'),
        e('unavailable'),
        Error('x'),
      ].map(problemOf),
    ).toEqual(['session', 'forbidden', 'maintenance', 'unreachable', 'unreachable', 'unreachable']);
  });

  it('contrôles plus fréquents pendant un problème', () => {
    expect(nextDelay({ problem: null })).toBe(NORMAL_DELAY_MS);
    expect(nextDelay({ problem: 'maintenance' })).toBe(PROBLEM_DELAY_MS);
    expect([NORMAL_DELAY_MS, PROBLEM_DELAY_MS]).toEqual([60_000, 30_000]);
  });

  it('changement fait ailleurs (configuration ou planning) : rien, mise à jour ou bandeau', () => {
    const v = (config: number, planning: number) => ({ config, planning });
    expect(remoteChange(null, v(4, 1), false)).toBe('none');
    expect(remoteChange(v(4, 1), v(4, 1), true)).toBe('none');
    expect(remoteChange(v(4, 1), null, false)).toBe('none');
    expect(remoteChange(v(4, 1), v(5, 1), false)).toBe('refresh');
    expect(remoteChange(v(4, 1), v(5, 1), true)).toBe('stale');
    // Réservation créée, modifiée ou supprimée par une autre session (V0.4.3.0, D3).
    expect(remoteChange(v(4, 1), v(4, 2), false)).toBe('refresh');
    expect(remoteChange(v(4, 1), v(4, 2), true)).toBe('stale');
  });
});
