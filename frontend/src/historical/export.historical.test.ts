/* eslint-disable @typescript-eslint/no-explicit-any */
// Migration fidèle de scripts/test-export.cjs (5 assertions, AUD-23, V0.2.8.6). Assertions reprises à
// l'identique ; les fonctions dépendant des paramètres reçoivent explicitement les paramètres
// courants (anciennement variable globale modifiée par applySettings).
import { assert, describe, it } from 'vitest';
import * as exp from '../sectionExport';
import { seed } from '@monptisejour/shared/domain';
import { defaults } from '@monptisejour/shared/settings';

// Comportements historiques : CSV complet par défaut, partage sans données privées par défaut.
const csv = (d: any, includePrivate = true) => exp.csv(d, includePrivate);
const shareText = (d: any, includePrivate = false) => exp.shareText(d, includePrivate, defaults);
const bookingData = (title: string, rs: any[], now: string, context?: string, detail = false) =>
  exp.bookingData(title, rs, now, context, detail, defaults);

describe('scripts/test-export.cjs (historique)', () => {
  it('5 assertions', () => {
    const d = bookingData(
      'Test',
      [{ ...seed[0], notes: '=1+1; "test"', reference: 'secret' }],
      '2026-12-03T18:30',
      undefined,
      true,
    );
    assert.ok(csv(d).startsWith('\ufeff'));
    assert.ok(csv(d).includes(`"'=1+1; ""test"""`));
    assert.ok(!shareText(d).includes('secret'));
    assert.ok(shareText(d, true).includes('secret'));
    assert.strictEqual(d.rows[0].length, d.headers.length);
  });
});
