const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const dir = mkdtempSync(join(tmpdir(), 'lcds-export-'));
try {
  execFileSync(
    process.execPath,
    [
      require.resolve('typescript/bin/tsc'),
      'src/sectionExport.ts',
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
  const { csv, shareText, bookingData } = require(join(dir, 'sectionExport.js'));
  const { seed } = require(join(dir, 'domain.js'));
  const d = bookingData(
    'Test',
    [{ ...seed[0], notes: '=1+1; "test"', reference: 'secret' }],
    '2026-12-03T18:30',
    undefined,
    true,
  );
  assert(csv(d).startsWith('\ufeff'));
  assert(csv(d).includes(`"'=1+1; ""test"""`));
  assert(!shareText(d).includes('secret'));
  assert(shareText(d, true).includes('secret'));
  assert.equal(d.rows[0].length, d.headers.length);
  console.log('5 export assertions passed');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
