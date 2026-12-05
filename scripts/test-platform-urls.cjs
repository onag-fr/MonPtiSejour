const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const dir = mkdtempSync(join(tmpdir(), 'mps-urls-'));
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
  const { defaults, validSettings, safeManagementUrl, validManagementUrl } = require(
    join(dir, 'settings.js'),
  );
  const { parseBackup } = require(join(dir, 'backup.js'));
  const { seed } = require(join(dir, 'domain.js'));
  assert.equal(validManagementUrl(undefined), true);
  assert.equal(validManagementUrl(''), true);
  assert.equal(safeManagementUrl(' https://example.com '), 'https://example.com/');
  assert.equal(validManagementUrl('http://example.com'), true);
  assert.equal(validManagementUrl('javascript:alert(1)'), false);
  assert.equal(validManagementUrl('https://'), false);
  assert.equal(validManagementUrl('https://user:pass@example.com'), false);
  assert.equal(validManagementUrl(123), false);
  const settings = structuredClone(defaults);
  settings.platforms[0].managementUrl = 'https://example.com/hosting';
  assert.equal(validSettings(settings), true);
  assert.equal(
    parseBackup(JSON.stringify({ schemaVersion: 1, settings, bookings: seed })).settings
      .platforms[0].managementUrl,
    'https://example.com/hosting',
  );
  assert.equal(
    parseBackup(JSON.stringify({ schemaVersion: 1, settings: defaults, bookings: seed })).settings
      .platforms[0].managementUrl,
    undefined,
  );
  settings.platforms[0].managementUrl = 'data:text/html,test';
  assert.equal(validSettings(settings), false);
  console.log('12 platform URL assertions passed');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
