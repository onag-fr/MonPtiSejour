/* eslint-disable @typescript-eslint/no-explicit-any */
// Migration fidèle de scripts/test-settings.cjs (8 assertions, AUD-23, V0.2.8.6). Assertions reprises à
// l'identique ; les fonctions dépendant des paramètres reçoivent explicitement les paramètres
// courants (anciennement variable globale modifiée par applySettings).
import { assert, describe, it } from 'vitest';
import { vi } from 'vitest';
import { defaults, validSettings, type Settings } from '@monptisejour/shared/settings';
import { parseBackup, load, key } from '../backup';
import * as domain from '@monptisejour/shared/domain';

const { seed } = domain;
let current: Settings = defaults;
const applySettings = (s: Settings) => {
  current = s;
};
const blank = (d: string) => domain.blank(d, current);
const checks = (r: any, all: any[]) => domain.checks(r, all, current);
const global = {
  set localStorage(v: any) {
    vi.stubGlobal('localStorage', v);
  },
};

describe('scripts/test-settings.cjs (historique)', () => {
  it('8 assertions', () => {
    const old = { ...defaults, capacity: 15, prep: 300 };
    delete (old as any).children;
    const raw = JSON.stringify({ schemaVersion: 1, settings: old, bookings: seed });
    const restored = parseBackup(raw);
    assert.strictEqual(restored.settings.children, 15);
    assert.strictEqual(restored.settings.prep, 300);
    assert.deepEqual(restored.bookings, seed);
    global.localStorage = { getItem: (k: string) => (k === key ? raw : null) };
    assert.strictEqual(load().settings.children, 15);
    assert.strictEqual(validSettings({ ...defaults, children: 9 }), false);
    assert.strictEqual(validSettings({ ...defaults, children: 0 }), true);
    applySettings({ ...defaults, children: 2 });
    const r = blank('2026-12-20');
    assert.strictEqual(checks({ ...r, children: 2 }, []).guestError, '');
    assert.ok(checks({ ...r, children: 3 }, []).guestError);
    vi.unstubAllGlobals();
  });
});
