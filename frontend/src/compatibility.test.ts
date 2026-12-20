import { describe, expect, it } from 'vitest';
import { inspectBackup, parseBackup } from './backup';
import { blank } from '@monptisejour/shared/domain';
import { computeStay, paymentSummary, type BookingPricing } from '@monptisejour/shared/finance';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import {
  allTimeSummary,
  monthlyActivity,
  platformComparison,
  yearIndicators,
} from '@monptisejour/shared/revenue';
import { defaults } from '@monptisejour/shared/settings';

/**
 * Non-régression V0.2.9.7 : une sauvegarde de chaque format (1 à 7), telle que l'écrivait la
 * version correspondante, est restaurée de bout en bout (migration, validation), puis utilisée
 * par les calculs financiers et les revenus, et réexportée sans perte. Données fictives
 * reproduisant le cas réel Airbnb de la spécification (§12.4).
 */

// Tarification au format courant ; les formats antérieurs en retirent les champs plus récents.
const pricing: BookingPricing = {
  mode: 'auto',
  weekdayRateCents: 11100,
  weekdayRateSource: 'manual',
  weekendRateCents: 11100,
  weekendRateSource: 'manual',
  actualNightsCents: null,
  discountKind: 'percent',
  discountValue: 2000,
  cleaningCents: 7000,
  cleaningSource: 'auto',
  extrasCents: 0,
  otherFeesCents: 0,
  commissionRateBp: 1550,
  commissionRateSource: 'auto',
  commissionCents: null,
  commissionSource: 'auto',
  commissionVatBp: 2000,
  commissionVatSource: 'auto',
  commissionVatCents: null,
  commissionVatAmountSource: 'auto',
  commissionTtcCents: null,
  commissionTtcSource: 'auto',
  taxStatus: 'none',
  taxCents: null,
  taxCollector: 'platform',
  taxRules: null,
  taxExemptCount: null,
};

const omit = (o: Record<string, unknown>, keys: string[]) =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

/** Champs apparus à chaque format (réservation et paramètres). */
const PRICING_ADDED: Record<number, string[]> = {
  4: ['commissionVatBp', 'commissionVatSource'],
  5: ['commissionVatCents', 'commissionVatAmountSource'],
  6: ['commissionTtcCents', 'commissionTtcSource', 'taxRules', 'taxExemptCount'],
};

function backupAt(format: number) {
  const removed = Object.entries(PRICING_ADDED)
    .filter(([v]) => Number(v) > format)
    .flatMap(([, keys]) => keys);
  const booking: Record<string, unknown> = {
    ...blank('2026-11-27', defaults),
    id: format === 1 ? 1796463324415 : 'reservation-airbnb',
    name: 'Voyageur fictif',
    platform: 'Airbnb',
    start: '2026-11-27',
    end: '2026-11-29',
    adults: 2,
    notes: 'Note fictive',
  };
  if (format >= 3) booking.pricing = omit({ ...pricing }, removed);
  if (format >= 5)
    booking.payments = [
      { id: 'versement-1', date: '2026-11-30', amountCents: 20154, taxCents: 0, label: 'Solde' },
    ];
  let settings: Record<string, unknown> = structuredClone(defaults);
  if (format < 9) settings = omit(settings, ['tasks']);
  if (format < 8) settings = omit(settings, ['preparation']);
  if (format < 7) settings = omit(settings, ['trackPayments']);
  else settings.trackPayments = true;
  if (format < 6) settings = omit(settings, ['touristTaxRules']);
  if (format < 3) settings = omit(settings, ['pricing']);
  settings.platforms = defaults.platforms.map((p) =>
    omit({ ...p }, [
      ...(format < 3 ? ['commissionRateBp', 'taxCollector'] : []),
      ...(format < 4 ? ['commissionVatBp'] : []),
    ]),
  );
  return JSON.stringify({
    schemaVersion: format,
    settings,
    bookings: [booking],
    ...(format >= 9 ? { tasks: [TASK] } : {}),
  });
}

/** Tâche fictive des sauvegardes au format 9 (V0.9.3.0), sans catégorie. */
const TASK = {
  id: 'tache-fictive',
  categoryId: null,
  title: 'Tâche fictive',
  description: 'Description fictive',
  done: true,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
  completedAt: '2026-12-02T10:00:00.000Z',
  revision: 2,
};

describe('restauration des sauvegardes de chaque format (V0.2.9.7)', () => {
  for (let format = 1; format <= SCHEMA_VERSION; format++) {
    it(`format ${format} : restaurée, calculable et réexportée sans perte`, () => {
      const { data, warnings } = inspectBackup(backupAt(format));
      expect(warnings).toEqual([]);
      const [b] = data.bookings;
      expect(b.id).toBe(format === 1 ? '1796463324415' : 'reservation-airbnb');
      expect([b.name, b.notes, b.start, b.end]).toEqual([
        'Voyageur fictif',
        'Note fictive',
        '2026-11-27',
        '2026-11-29',
      ]);
      // Paramètres complétés sans écraser : tarifs, taux, règles, réglage du suivi.
      expect(data.settings.pricing).toEqual(defaults.pricing);
      expect(data.settings.touristTaxRules).toEqual(defaults.touristTaxRules);
      expect(data.settings.trackPayments).toBe(format >= 7);
      expect(data.settings.preparation).toEqual({ enabled: false, categories: [], tasks: [] });
      expect(data.checklists).toEqual([]);
      // Gestion des tâches (format 9) : désactivée par défaut, tâches conservées.
      expect(data.settings.tasks).toEqual({ enabled: false, categories: [] });
      expect(data.tasks).toEqual(format >= 9 ? [TASK] : []);
      expect(data.settings.platforms.find((p) => p.id === 'Airbnb')).toMatchObject({
        commissionRateBp: 1550,
        commissionVatBp: 2000,
      });

      if (format < 3) {
        // Avant V0.2.9.0 : aucune tarification inventée, statut « Non renseigné ».
        expect(b.pricing).toBeUndefined();
        expect(paymentSummary(b, b.pricing, b.payments).status).toBe('unknown');
      } else {
        const f = computeStay(b, b.pricing!);
        expect(f.grossCents).toBe(24760);
        expect(f.commissionCents).toBe(3838);
        if (format === 3) {
          // Format 3 : TVA non renseignée (A14), tarification incomplète à vérifier.
          expect(b.pricing!.commissionVatBp).toBeNull();
          expect(f.missing.length).toBeGreaterThan(0);
        } else {
          expect(f.commissionVatCents).toBe(768);
          expect(f.netCents).toBe(20154);
          expect(f.missing).toEqual([]);
        }
      }
      // Versements conservés (format 5 et suivants), y compris lorsque le suivi est désactivé.
      expect(b.payments?.length ?? 0).toBe(format >= 5 ? 1 : 0);
      if (format >= 5) expect(paymentSummary(b, b.pricing, b.payments).status).toBe('paid');

      // Revenus et indicateurs sans valeur non numérique.
      const all = allTimeSummary(data.bookings, '2026-12-07', null);
      expect(all.realized.netCents).toBe(format >= 4 ? 20154 : 0);
      const nums = [
        ...monthlyActivity(data.bookings, 2026, null),
        ...Object.values(all.realized),
        ...Object.values(all.future),
        all.receivedCents,
        all.remainingCents,
        ...Object.values(yearIndicators(data.bookings, 2026, null, '2026-12-07')),
        platformComparison(data.bookings, 2026, ['Airbnb']).total.netCents,
      ];
      for (const n of nums) if (typeof n === 'number') expect(Number.isFinite(n)).toBe(true);

      // Réexportation au format courant puis relecture : données identiques.
      const again = parseBackup(JSON.stringify({ schemaVersion: SCHEMA_VERSION, ...data }));
      expect(again).toEqual(data);
    });
  }
});

/**
 * Fichiers des formats 1 à 9 importés par les tests navigateur en mode serveur (V0.4.5.0,
 * décision D8), versionnés dans `frontend/scripts/fixtures/` : identiques au générateur ci-dessus,
 * données fictives uniquement.
 */
const FIXTURES = import.meta.glob<string>('../scripts/fixtures/sauvegarde-format-*.json', {
  query: '?raw',
  import: 'default',
  eager: true,
});
describe('fichiers de sauvegarde des formats 1 à 9 (tests navigateur, V0.4.5.0)', () => {
  it('un fichier par format, identique au générateur', () => {
    expect(Object.keys(FIXTURES)).toHaveLength(SCHEMA_VERSION);
    for (let format = 1; format <= SCHEMA_VERSION; format++)
      expect(
        JSON.parse(FIXTURES[`../scripts/fixtures/sauvegarde-format-${format}.json`]),
        `format ${format}`,
      ).toEqual(JSON.parse(backupAt(format)));
  });
});
