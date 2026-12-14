// Migration fidèle de scripts/test-platform-urls.cjs (12 assertions, AUD-23, V0.2.8.6). Assertions reprises à
// l'identique ; les fonctions dépendant des paramètres reçoivent explicitement les paramètres
// courants (anciennement variable globale modifiée par applySettings).
import { assert, describe, it } from 'vitest';
import {
  defaults,
  validSettings,
  safeManagementUrl,
  validManagementUrl,
} from '@monptisejour/shared/settings';
import { parseBackup } from '../backup';
import { seed } from '@monptisejour/shared/domain';

describe('scripts/test-platform-urls.cjs (historique)', () => {
  it('12 assertions', () => {
    assert.strictEqual(validManagementUrl(undefined), true);
    assert.strictEqual(validManagementUrl(''), true);
    assert.strictEqual(safeManagementUrl(' https://example.com '), 'https://example.com/');
    assert.strictEqual(validManagementUrl('http://example.com'), true);
    assert.strictEqual(validManagementUrl('javascript:alert(1)'), false);
    assert.strictEqual(validManagementUrl('https://'), false);
    assert.strictEqual(validManagementUrl('https://user:pass@example.com'), false);
    assert.strictEqual(validManagementUrl(123), false);
    const settings = structuredClone(defaults);
    settings.platforms[0].managementUrl = 'https://example.com/hosting';
    assert.strictEqual(validSettings(settings), true);
    assert.strictEqual(
      parseBackup(JSON.stringify({ schemaVersion: 1, settings, bookings: seed })).settings
        .platforms[0].managementUrl,
      'https://example.com/hosting',
    );
    assert.strictEqual(
      parseBackup(JSON.stringify({ schemaVersion: 1, settings: defaults, bookings: seed })).settings
        .platforms[0].managementUrl,
      undefined,
    );
    settings.platforms[0].managementUrl = 'data:text/html,test';
    assert.strictEqual(validSettings(settings), false);
  });
});
