/**
 * Données de test des réservations (V0.3.4.0) : entièrement fictives. Tarification par défaut
 * reprise des tests du moteur financier de `shared` (finance.test.ts).
 */
import type { Booking } from '@monptisejour/shared/domain';
import type { BookingPricing, TouristTaxRule } from '@monptisejour/shared/finance';
import type { ReservationFields } from '../contracts';

export const pricing = (o: Partial<BookingPricing> = {}): BookingPricing => ({
  mode: 'auto',
  weekdayRateCents: 12900,
  weekdayRateSource: 'auto',
  weekendRateCents: 14900,
  weekendRateSource: 'auto',
  actualNightsCents: null,
  discountKind: 'none',
  discountValue: 0,
  cleaningCents: 7000,
  cleaningSource: 'auto',
  extrasCents: 0,
  otherFeesCents: 0,
  commissionRateBp: 1500,
  commissionRateSource: 'auto',
  commissionCents: null,
  commissionSource: 'auto',
  commissionVatBp: 0,
  commissionVatSource: 'auto',
  commissionVatCents: null,
  commissionVatAmountSource: 'auto',
  commissionTtcCents: null,
  commissionTtcSource: 'auto',
  taxStatus: 'unknown',
  taxCents: null,
  taxCollector: null,
  taxRules: null,
  taxExemptCount: null,
  ...o,
});

/** Règle 2026 du meublé non classé (C4) et tarifs des deux réservations réelles anonymisées. */
export const RULES_2026: TouristTaxRule[] = [
  { year: 2026, communalRateBp: 500, surchargeBp: 1000, capCents: 460 },
];
export const realRates = {
  weekdayRateCents: 11100,
  weekendRateCents: 11100,
  discountKind: 'percent' as const,
  discountValue: 2000,
};

/**
 * Champs d'une réservation sans identifiant, au type du corps des points d'accès (la tarification
 * typée de `shared` y est un objet générique, contrôlé par `shared` à la réception).
 */
export const fields = (o: Partial<Booking> = {}): ReservationFields =>
  ({
    name: 'Voyageur fictif',
    platform: 'Airbnb',
    start: '2027-03-01',
    end: '2027-03-04',
    arrival: '16:00',
    departure: '11:00',
    adults: 2,
    children: 0,
    babies: 0,
    reference: 'REF-TEST',
    welcome: '',
    notes: '',
    vehicleCount: null,
    ...o,
  }) as unknown as ReservationFields;

export const booking = (id: string, o: Partial<Booking> = {}): Booking =>
  ({ id, ...fields(o) }) as unknown as Booking;
