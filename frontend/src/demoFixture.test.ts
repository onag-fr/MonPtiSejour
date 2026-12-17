import { describe, expect, it } from 'vitest';
import { seed } from '@monptisejour/shared/domain';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import { defaults } from '@monptisejour/shared/settings';
import { parseBackup } from './backup';
import demonstration from '../scripts/fixtures/demonstration.json?raw';

/**
 * Sauvegarde de la démonstration (V0.4.6.0, décision D3), importée par `npm run dev:demo` dans les
 * tables Azurite dédiées : données fictives et paramètres initiaux, sans écart avec la
 * démonstration d'origine (AUD-05).
 */
describe('sauvegarde de la démonstration', () => {
  it('format courant, paramètres initiaux et réservations fictives, restaurable', () => {
    const file = JSON.parse(demonstration) as { schemaVersion: number };
    expect(file).toEqual({ schemaVersion: SCHEMA_VERSION, settings: defaults, bookings: seed });
    expect(parseBackup(demonstration)).toEqual({ settings: defaults, bookings: seed });
  });
});
