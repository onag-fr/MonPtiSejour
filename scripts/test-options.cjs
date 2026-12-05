const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const dir = mkdtempSync(join(tmpdir(), 'options-'));
try {
  execFileSync(process.execPath, [
    require.resolve('typescript/bin/tsc'),
    'src/backup.ts',
    '--strict',
    '--target',
    'ES2022',
    '--module',
    'commonjs',
    '--outDir',
    dir,
  ]);
  const { defaults, validSettings, applySettings } = require(join(dir, 'settings.js'));
  const { parseBackup, validData } = require(join(dir, 'backup.js'));
  const { blank, canSave } = require(join(dir, 'domain.js'));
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
  delete old.options;
  const legacy = { ...b };
  delete legacy.optionIds;
  assert.deepEqual(
    parseBackup(JSON.stringify({ schemaVersion: 1, settings: old, bookings: [legacy] })).settings
      .options,
    [],
  );
  assert.ok(validData({ settings: { ...s, options: [{ ...o, active: false }] }, bookings: [b] }));
  console.log('11 option assertions passed');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
