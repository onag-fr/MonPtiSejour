const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const dir = mkdtempSync(join(tmpdir(), 'lcds-settings-'));
try {
  execFileSync(
    process.execPath,
    [
      require.resolve('typescript/bin/tsc'),
      'src/backup.ts',
      '--strict',
      '--target',
      'ES2022',
      '--module',
      'commonjs',
      '--outDir',
      dir,
    ],
    { stdio: 'inherit' },
  );
  const { defaults, validSettings, applySettings } = require(join(dir, 'settings.js'));
  const { parseBackup, load, key } = require(join(dir, 'backup.js'));
  const { blank, checks, seed } = require(join(dir, 'domain.js'));
  const old = { ...defaults, capacity: 15, prep: 300 };
  delete old.children;
  const raw = JSON.stringify({ schemaVersion: 1, settings: old, bookings: seed });
  const restored = parseBackup(raw);
  assert.equal(restored.settings.children, 15);
  assert.equal(restored.settings.prep, 300);
  assert.deepEqual(restored.bookings, seed);
  global.localStorage = { getItem: (k) => (k === key ? raw : null) };
  assert.equal(load().settings.children, 15);
  assert.equal(validSettings({ ...defaults, children: 9 }), false);
  assert.equal(validSettings({ ...defaults, children: 0 }), true);
  applySettings({ ...defaults, children: 2 });
  const r = blank('2026-12-20');
  assert.equal(checks({ ...r, children: 2 }, []).guestError, '');
  assert.ok(checks({ ...r, children: 3 }, []).guestError);
  console.log('8 settings assertions passed');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
