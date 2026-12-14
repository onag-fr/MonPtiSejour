import { describe, expect, it } from 'vitest';
import { bookingData, csv, shareText } from './sectionExport';
import { defaults } from '@monptisejour/shared/settings';
import { seed } from '@monptisejour/shared/domain';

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

describe('montants financiers du détail (B7, V0.2.9.2)', () => {
  const priced = {
    ...seed[0],
    start: '2026-12-10',
    end: '2026-12-13',
    pricing: {
      mode: 'auto' as const,
      weekdayRateCents: 12900,
      weekdayRateSource: 'auto' as const,
      weekendRateCents: 14900,
      weekendRateSource: 'auto' as const,
      actualNightsCents: null,
      discountKind: 'none' as const,
      discountValue: 0,
      cleaningCents: 7000,
      cleaningSource: 'auto' as const,
      extrasCents: 0,
      otherFeesCents: 0,
      commissionRateBp: 1500,
      commissionRateSource: 'auto' as const,
      commissionCents: null,
      commissionSource: 'auto' as const,
      commissionVatBp: 2000,
      commissionVatSource: 'auto' as const,
      commissionVatCents: null,
      commissionVatAmountSource: 'auto' as const,
      commissionTtcCents: null,
      commissionTtcSource: 'auto' as const,
      taxStatus: 'none' as const,
      taxCents: null,
      taxCollector: 'platform' as const,
      taxRules: null,
      taxExemptCount: null,
    },
    payments: [{ id: 'a', date: '2026-11-15', amountCents: 20000, taxCents: 0, label: 'Acompte' }],
  };
  // Suivi des versements activé (E1) : colonnes d'encaissement présentes.
  const tracked = { ...defaults, trackPayments: true };
  const data = (r: (typeof seed)[0]) =>
    bookingData('Détail', [r], '2026-12-03T18:30', undefined, true, tracked);

  it('ajoute les montants au CSV, au format des tableurs français', () => {
    const [h, row] = csv(data(priced), true).split('\r\n');
    expect(h).toContain('"Revenu net attendu (€)";"Encaissé hors taxe (€)"');
    expect(row).toContain(
      '"497,00";"74,55";"14,91";"89,46";"0,00";"407,54";"200,00";"207,54";"Partiellement encaissé"',
    );
    expect(row.split(';').length).toBe(h.split(';').length);
    // Sans tarification : montants vides, statut « Non renseigné ».
    expect(csv(data(seed[0]), true).split('\r\n')[1]).toContain(
      '"";"";"";"";"";"";"0,00";"";"Non renseigné"',
    );
  });

  it('n’inclut jamais les montants dans le partage', () => {
    const text = shareText(data(priced), true, defaults);
    expect(text).not.toContain('407,54');
    expect(text).not.toContain('Statut financier');
    expect(text).toContain('Note');
  });
});

describe('suivi des versements désactivé (E1, V0.2.9.6)', () => {
  it('retire les colonnes d’encaissement du CSV du détail', () => {
    const d = bookingData('Détail', [seed[0]], '2026-12-03T18:30', undefined, true, defaults);
    expect(d.headers.at(-1)).toBe('Revenu net attendu (€)');
    expect(d.headers).not.toContain('Statut financier');
    expect(d.rows[0].length).toBe(d.headers.length);
    expect(shareText(d, true, defaults)).not.toContain('Revenu net attendu');
  });
});
