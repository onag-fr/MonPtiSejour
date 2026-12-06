import { describe, expect, it } from 'vitest';
import { bookingData, csv, shareText } from './sectionExport';
import { defaults } from './settings';
import { seed } from './domain';

const detail = () =>
  bookingData(
    'Détail',
    [{ ...seed[0], reference: 'REF-SECRETE', notes: '=1+1 note privée' }],
    '2026-12-03T18:30',
    undefined,
    true,
    defaults,
  );

describe('confidentialité des exports (AUD-17)', () => {
  it('exclut par défaut la référence et les notes du CSV', () => {
    const out = csv(detail(), false);
    expect(out).not.toContain('REF-SECRETE');
    expect(out).not.toContain('note privée');
    expect(out.split('\r\n')[0]).not.toContain('Référence');
    expect(out.split('\r\n')[0]).toContain('Accueil');
    // Même nombre de colonnes dans l'en-tête et les lignes.
    const [h, r] = out.split('\r\n');
    expect(r.split(';').length).toBe(h.split(';').length);
  });

  it('les inclut sur demande, avec protection contre les formules', () => {
    const out = csv(detail(), true);
    expect(out).toContain('REF-SECRETE');
    expect(out).toContain(`"'=1+1 note privée"`);
  });

  it('applique la même règle au partage', () => {
    expect(shareText(detail(), false, defaults)).not.toContain('REF-SECRETE');
    expect(shareText(detail(), true, defaults)).toContain('REF-SECRETE');
  });

  it('ne modifie pas les sections sans colonne privée', () => {
    const list = bookingData('Liste', seed, '2026-12-03T18:30', undefined, false, defaults);
    expect(csv(list, false)).toBe(csv(list, true));
  });
});
