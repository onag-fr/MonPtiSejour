import { describe, expect, it } from 'vitest';
import {
  allTimeData,
  annualData,
  changeText,
  comparisonData,
  detailMonthlyData,
  indicatorsData,
  monthlyData,
  percentText,
  platformData,
  pointsText,
  revenueContext,
  shareCell,
} from './revenueExport';
import { csv, shareText } from './sectionExport';
import { defaults } from '@monptisejour/shared/settings';

const ctx = revenueContext('Année 2026', 'Toutes les plateformes', 'collections');
const months = [100000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -3000];

describe('exports des revenus (R8)', () => {
  it('indique période, plateforme et mode', () => {
    expect(ctx).toBe(
      'Année 2026 · Toutes les plateformes · Encaissements (versements à leur date réelle, hors taxe de séjour, remboursements déduits)',
    );
    expect(revenueContext('Toutes années', 'Airbnb')).toBe('Toutes années · Airbnb');
  });

  it('exporte les mois, le total et la moyenne mensuelle ; nombres négatifs non préfixés', () => {
    const d = monthlyData('Revenus mensuels', ctx, 2026, months);
    expect(d.rows.at(-2)).toEqual(['Total', '970,00']);
    expect(d.rows.at(-1)).toEqual(['Moyenne mensuelle (total ÷ 12)', '80,83']);
    const out = csv(d, true);
    expect(out).toContain('"décembre 2026";"-30,00"');
    expect(out).not.toContain("'-30,00");
    // Protection maintenue pour un texte commençant par un signe.
    expect(csv({ ...d, rows: [['-1+1', 'x']] }, true)).toContain(`"'-1+1"`);
  });

  it('détaille l’activité mensuelle et l’encaissé', () => {
    const a = Array.from({ length: 12 }, (_, i) => ({
      grossCents: i ? 0 : 24760,
      commissionCents: i ? 0 : 4606,
      otherFeesCents: 0,
      netCents: i ? 0 : 20154,
    }));
    const d = detailMonthlyData('Détail', ctx, 2026, a, months);
    expect(d.rows[0]).toEqual(['janvier 2026', '247,60', '46,06', '0,00', '201,54', '1000,00']);
    expect(d.rows.at(-1)).toEqual(['Total', '247,60', '46,06', '0,00', '201,54', '970,00']);
  });

  it('calcule les parts par plateforme sur les montants positifs', () => {
    const d = platformData('Répartition', ctx, [
      { name: 'Airbnb', cents: 14904 },
      { name: 'Booking', cents: 11488 },
      { name: 'Direct', cents: -100 },
    ]);
    expect(d.rows).toEqual([
      ['Airbnb', '149,04', '56,5'],
      ['Booking', '114,88', '43,5'],
      ['Direct', '-1,00', ''],
    ]);
    expect(shareCell(1, 0)).toBe('');
  });

  it('exporte les totaux toutes années, l’évolution annuelle et la synthèse sans donnée personnelle', () => {
    const s = {
      realized: { grossCents: 100, commissionCents: 10, otherFeesCents: 0, netCents: 90 },
      future: { grossCents: 50, commissionCents: 5, otherFeesCents: 0, netCents: 45 },
      receivedCents: 80,
      remainingCents: 55,
      overpaidCents: 0,
    };
    const t = allTimeData('Total', 'Toutes années · Toutes les plateformes', s);
    expect(t.rows[3]).toEqual(['Revenu net', '0,90', '0,45', '1,35']);
    expect(t.rows[5]).toEqual(['Restant à encaisser', '', '', '0,55']);
    const y = annualData('Évolution', ctx, [{ year: 2027, realizedCents: 100, futureCents: 200 }]);
    expect(y.rows).toEqual([['2027', '1,00', '2,00', '3,00']]);
    const text = shareText(t, false, defaults);
    expect(text).toContain('Revenu net');
  });
});

describe('exports des indicateurs et de la comparaison (V0.2.9.6, I7)', () => {
  // Espaces insécables du format français remplacés pour la comparaison.
  const sp = (t: string) => t.replace(/\u00a0/g, ' ');
  it('formate taux, évolutions et points', () => {
    expect(sp(percentText(0.5))).toBe('50,0 %');
    expect(sp(changeText(0.128))).toBe('+12,8 %');
    expect(sp(changeText(-0.032))).toBe('-3,2 %');
    expect(changeText(null)).toBe('—');
    expect(sp(pointsText(0.041))).toBe('+4,1 pts');
    expect(sp(pointsText(-0.0001))).toBe('0,0 pts');
  });

  it('exporte les indicateurs avec l’année précédente et l’évolution', () => {
    const d = indicatorsData('Indicateurs', ctx, 2027, [
      {
        label: 'Prix moyen par nuit (€)',
        kind: 'cents',
        current: 13750,
        previous: 13324,
        change: 0.032,
      },
      {
        label: 'Taux d’occupation (%)',
        kind: 'rate',
        current: 0.5,
        previous: 0.459,
        change: 0.041,
      },
      { label: 'Séjours à venir', kind: 'count', current: 7 },
      {
        label: 'Revenu net par séjour (€)',
        kind: 'cents',
        current: null,
        previous: null,
        change: null,
      },
    ]);
    expect(d.headers).toEqual(['Indicateur', '2027', '2026', 'Évolution (% ou points)']);
    expect(d.rows).toEqual([
      ['Prix moyen par nuit (€)', '137,50', '133,24', '3,2'],
      ['Taux d’occupation (%)', '50,0', '45,9', '4,1'],
      ['Séjours à venir', '7', '', ''],
      ['Revenu net par séjour (€)', '', '', ''],
    ]);
  });

  it('exporte la comparaison des plateformes avec son total', () => {
    const r = {
      platform: 'Airbnb',
      stays: 2,
      nights: 5,
      grossCents: 50000,
      commissionCents: 9300,
      netCents: 40700,
      netPerStayCents: 20350,
      netPerNightCents: null,
    };
    const d = comparisonData('Comparaison', ctx, [{ ...r, name: 'Airbnb' }], r);
    expect(d.rows).toEqual([
      ['Airbnb', '2', '5', '500,00', '93,00', '407,00', '203,50', ''],
      ['Total', '2', '5', '500,00', '93,00', '407,00', '203,50', ''],
    ]);
    expect(csv(d, true)).not.toContain('Voyageur');
  });
});

describe('exports sans suivi des versements (E1)', () => {
  it('omet la colonne et les lignes d’encaissement', () => {
    const a = Array.from({ length: 12 }, () => ({
      grossCents: 0,
      commissionCents: 0,
      otherFeesCents: 0,
      netCents: 0,
    }));
    const d = detailMonthlyData('Détail', ctx, 2026, a);
    expect(d.headers).not.toContain('Encaissé hors taxe (€)');
    expect(d.rows[0].length).toBe(5);
    const s = {
      realized: a[0],
      future: a[0],
      receivedCents: 1,
      remainingCents: 2,
      overpaidCents: 0,
    };
    expect(allTimeData('Total', ctx, s, false).rows.map((r) => r[0])).toEqual([
      'CA brut',
      'Commissions TTC',
      'Autres frais',
      'Revenu net',
    ]);
  });
});

describe('sécurité des CSV des revenus (V0.2.9.7)', () => {
  it('neutralise un nom de plateforme commençant par une formule', () => {
    const evil = '=HYPERLINK("https://exemple.invalid","x")';
    const r = {
      platform: 'p',
      stays: 1,
      nights: 1,
      grossCents: 100,
      commissionCents: 0,
      netCents: 100,
      netPerStayCents: 100,
      netPerNightCents: 100,
    };
    for (const d of [
      platformData('Répartition', ctx, [{ name: evil, cents: 100 }]),
      comparisonData('Comparaison', ctx, [{ ...r, name: evil }], r),
    ]) {
      const out = csv(d, true);
      expect(out).toContain(`"'=HYPERLINK(""https://exemple.invalid"",""x"")"`);
      expect(out).not.toMatch(/(^|;)"=/m);
    }
    for (const lead of ['+', '@', '\t', '\r'])
      expect(csv(platformData('R', ctx, [{ name: lead + '1', cents: 1 }]), true)).toContain(
        `"'${lead}1"`,
      );
  });
});
