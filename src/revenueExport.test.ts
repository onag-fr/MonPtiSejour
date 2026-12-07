import { describe, expect, it } from 'vitest';
import {
  allTimeData,
  annualData,
  detailMonthlyData,
  monthlyData,
  platformData,
  revenueContext,
  shareCell,
  summaryData,
} from './revenueExport';
import { csv, shareText } from './sectionExport';
import { defaults } from './settings';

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
    const k = summaryData('Synthèse', ctx, [{ label: 'Revenu net 2026', cents: null }]);
    expect(k.rows).toEqual([['Revenu net 2026', '']]);
    const text = shareText(t, false, defaults);
    expect(text).toContain('Revenu net');
  });
});
