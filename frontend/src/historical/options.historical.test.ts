/* eslint-disable @typescript-eslint/no-explicit-any */
// Migration fidèle de scripts/test-options.cjs (11 assertions, AUD-23, V0.2.8.6). Assertions reprises à
// l'identique ; les fonctions dépendant des paramètres reçoivent explicitement les paramètres
// courants (anciennement variable globale modifiée par applySettings).
import { assert, describe, it } from 'vitest';
import { defaults, validSettings, type Settings } from '@monptisejour/shared/settings';
import { parseBackup, validData } from '../backup';
import * as domain from '@monptisejour/shared/domain';

let current: Settings = defaults;
const applySettings = (s: Settings) => {
  current = s;
};
const blank = (d: string) => domain.blank(d, current);
const canSave = (r: any, all: any[]) => domain.canSave(r, all, current);

describe('scripts/test-options.cjs (historique)', () => {
  it('11 assertions', () => {
    const o = { id: 'bed', name: 'Lit bébé', active: true };
    const s = { ...defaults, options: [o] };
    applySettings(s);
    // Identifiant textuel depuis le format 2 (AUD-12, V0.2.8.1) ; la conversion des anciens
    // identifiants numériques est couverte par src/migrations.test.ts.
    const b = {
      ...blank('2026-12-20'),
      id: '1',
      name: 'Test',
      platform: 'Direct',
      optionIds: ['bed'],
    };
    assert.ok(canSave(b, []));
    assert.ok(validData({ settings: s, bookings: [b] }));
    assert.deepEqual(
      parseBackup(JSON.stringify({ schemaVersion: 1, settings: s, bookings: [b] })).bookings,
      [b],
    );
    assert.ok(!validData({ settings: { ...s, options: [] }, bookings: [b] }));
    assert.ok(!canSave({ ...b, optionIds: ['unknown'] }, []));
    assert.ok(!canSave({ ...b, optionIds: ['bed', 'bed'] }, []));
    assert.ok(!validSettings({ ...s, options: [o, { ...o, id: 'other' }] }));
    applySettings({ ...s, options: [{ ...o, active: false }] });
    assert.ok(!canSave(b, []));
    assert.ok(canSave(b, [b]));
    const old = { ...defaults };
    delete (old as any).options;
    const legacy = { ...b };
    delete (legacy as any).optionIds;
    assert.deepEqual(
      parseBackup(JSON.stringify({ schemaVersion: 1, settings: old, bookings: [legacy] })).settings
        .options,
      [],
    );
    assert.ok(validData({ settings: { ...s, options: [{ ...o, active: false }] }, bookings: [b] }));
  });
});
