import { describe, expect, it } from 'vitest';
import { seed } from '@monptisejour/shared/domain';
import { revenuePlatforms, revenueSummary } from '@monptisejour/shared/revenueReports';
import { defaults } from '@monptisejour/shared/settings';
import { ApiError, type ApiClient } from './client';
import {
  apiRevenueSource,
  localReports,
  reportsFor,
  revenueFailure,
  revenuePath,
} from './revenueSource';

const request = { year: 2026, platform: null, mode: 'activity' as const };

describe('revenus affichés (V0.4.4.0)', () => {
  it('réponses nécessaires à chaque onglet, synthèse toujours comprise', () => {
    expect(reportsFor('summary')).toEqual(['summary', 'monthly']);
    expect(reportsFor('details')).toEqual(['summary', 'monthly', 'details']);
    expect(reportsFor('platforms')).toEqual(['summary', 'platforms']);
  });

  it('mode local : mêmes réponses que le serveur (fonctions de shared)', () => {
    const settings = { ...structuredClone(defaults), trackPayments: true };
    const got = localReports(['summary', 'platforms'], request, seed, settings, '2026-12-03');
    const input = {
      bookings: seed,
      trackPayments: true,
      today: '2026-12-03',
      ...request,
      platforms: settings.platforms.map((p) => ({ id: p.id, active: p.active })),
    };
    expect(got).toEqual({ summary: revenueSummary(input), platforms: revenuePlatforms(input) });
  });

  it('adresses : filtres en paramètres, plateforme absente pour « toutes »', () => {
    expect(revenuePath('summary', request)).toBe('/revenues/summary?year=2026&mode=activity');
    expect(revenuePath('monthly', { year: 2027, platform: 'Gîte & co', mode: 'collections' })).toBe(
      '/revenues/monthly?year=2027&mode=collections&platformId=G%C3%AEte+%26+co',
    );
  });

  it('échecs : messages sans donnée technique', () => {
    expect(revenueFailure(new ApiError('session', 401, 'X'))).toMatch(/Session expirée/);
    expect(revenueFailure(new ApiError('forbidden', 403, 'X'))).toMatch(/Accès refusé/);
    expect(revenueFailure(new ApiError('network', 0, 'X'))).toMatch(/injoignable/);
    expect(revenueFailure(Error('x'))).toMatch(/injoignable/);
    expect(revenueFailure(new ApiError('unavailable', 500, 'X'))).toBe(
      'Revenus indisponibles pour le moment.',
    );
  });

  it('mode api : réponses gardées par génération de données, échec relu au nouvel essai', async () => {
    const calls: string[] = [];
    let fail = false;
    const client = {
      get: async (path: string) => {
        calls.push(path);
        if (fail) throw new ApiError('network', 0, 'NETWORK');
        return { data: { path }, version: null, status: 200 };
      },
    } as unknown as ApiClient;
    const source = apiRevenueSource(client);
    const first = {};
    const got = await source.load(['summary', 'monthly'], request, first);
    expect(got).toEqual({
      summary: { path: '/revenues/summary?year=2026&mode=activity' },
      monthly: { path: '/revenues/monthly?year=2026&mode=activity' },
    });
    // Même génération : rien n'est relu ; nouvelle génération : tout est relu.
    await source.load(['summary'], request, first);
    expect(calls).toHaveLength(2);
    await source.load(['summary'], request, {});
    expect(calls).toHaveLength(3);
    // Échec : rejeté, puis relu au nouvel essai.
    const other = {};
    fail = true;
    await expect(source.load(['details'], request, other)).rejects.toBeInstanceOf(ApiError);
    fail = false;
    await expect(source.load(['details'], request, other)).resolves.toHaveProperty('details');
    expect(calls.filter((c) => c.startsWith('/revenues/details'))).toHaveLength(2);
  });
});
