/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';

// AUD-15 : l'interface ne doit pas supposer un type ou un hébergement particulier. Les valeurs
// de configuration initiale (settings.ts) et les tests restent libres. Depuis V0.3.1.0, les
// modules métier sont dans shared/src : ils restent analysés (même périmètre qu'avant).
const sources = Object.entries(
  import.meta.glob<string>(
    [
      './**/*.{ts,tsx}',
      '!./**/*.test.ts',
      '../../shared/src/**/*.ts',
      '!../../shared/src/**/*.test.ts',
      '!../../shared/src/settings.ts',
    ],
    { query: '?raw', import: 'default', eager: true },
  ),
);

describe('textes génériques (AUD-15)', () => {
  it('analyse les sources de l’interface', () => {
    expect(sources.length).toBeGreaterThan(30);
  });

  it.each([
    ['gîte', /g[iî]te/i],
    ['nom de l’hébergement initial', /Chambres des Secrets/],
    ['lit bébé', /lit bébé/i],
    ['durée minimale écrite en dur', /deux nuits minimum/],
  ])('aucune mention « %s » dans l’interface', (_, pattern) => {
    expect(sources.filter(([, code]) => pattern.test(code)).map(([file]) => file)).toEqual([]);
  });
});
