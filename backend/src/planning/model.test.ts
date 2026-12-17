import { computeStay } from '@monptisejour/shared/finance';
import { describe, expect, it } from 'vitest';
import { booking, pricing, realRates, RULES_2026 } from '../testing/reservations';
import {
  CorruptReservationError,
  RESERVATION_PREFIX,
  type ReservationRecord,
  reservationFromEntity,
  reservationToEntity,
} from './model';
import { definedProperties } from '../storage/partitionStore';

const record = (b = booking('r1')): ReservationRecord => ({
  booking: b,
  revision: 3,
  createdAt: '2026-12-17T08:00:00.000Z',
  updatedAt: '2026-12-17T09:00:00.000Z',
});
const roundTrip = (r: ReservationRecord) =>
  reservationFromEntity(
    RESERVATION_PREFIX + r.booking.id,
    definedProperties(reservationToEntity(r)),
    'W/"e"',
  );

describe('entité de réservation (V0.3.4.0, AB04)', () => {
  it('aller-retour exact : options, tarification, versements, véhicules', () => {
    const b = booking('r1', {
      vehicleCount: 2,
      optionIds: ['o1'],
      pricing: pricing({ taxStatus: 'auto', taxRules: RULES_2026, taxExemptCount: 0 }),
      payments: [
        { id: 'p1', date: '2027-02-01', amountCents: 10000, taxCents: 0, label: 'Acompte' },
        { id: 'p2', date: '2027-02-10', amountCents: -2000, taxCents: 0, label: 'Geste' },
      ],
    });
    const back = roundTrip(record(b));
    expect(back).toEqual({ ...record(b), etag: 'W/"e"' });
    const entity = reservationToEntity(record(b));
    expect(entity.schemaVersion).toBe(8);
    expect(entity.revision).toBe(3);
  });

  it('champs facultatifs absents : non stockés ; véhicules inconnus relus à null', () => {
    const entity = definedProperties(reservationToEntity(record()));
    expect(Object.keys(entity)).not.toEqual(
      expect.arrayContaining(['optionIdsJson', 'pricingJson', 'paymentsJson', 'vehicleCount']),
    );
    const back = roundTrip(record()).booking;
    expect(back.vehicleCount).toBeNull();
    expect('optionIds' in back || 'pricing' in back || 'payments' in back).toBe(false);
  });

  it('parité financière après enregistrement : réservations réelles Airbnb et Booking', () => {
    const airbnb = booking('a', {
      start: '2026-11-27',
      end: '2026-11-29',
      pricing: pricing({ ...realRates, commissionRateBp: 1550, commissionVatBp: 2000 }),
    });
    const bookingCom = booking('b', {
      platform: 'Booking',
      start: '2026-12-29',
      end: '2026-12-31',
      adults: 2,
      children: 3,
      pricing: pricing({
        ...realRates,
        taxStatus: 'auto',
        taxRules: RULES_2026,
        taxCollector: 'host',
      }),
    });
    const a = roundTrip(record(airbnb)).booking;
    const b = roundTrip(record(bookingCom)).booking;
    expect(computeStay(a, a.pricing!)).toEqual(computeStay(airbnb, airbnb.pricing!));
    expect(computeStay(a, a.pricing!).netCents).toBe(20154);
    const f = computeStay(b, b.pricing!);
    expect(f).toEqual(computeStay(bookingCom, bookingCom.pricing!));
    expect([f.taxCents, f.totalWithTaxCents]).toEqual([391, 25151]);
  });

  it('entité illisible : erreur nommant le champ, jamais ignorée', () => {
    const ok = definedProperties(reservationToEntity(record()));
    const bad = (p: Record<string, unknown>, field: string) =>
      expect(() =>
        reservationFromEntity('RESERVATION_r1', { ...ok, ...p } as typeof ok, 'e'),
      ).toThrow(new CorruptReservationError('RESERVATION_r1', field));
    bad({ name: 3 }, 'name');
    bad({ adults: 'deux' }, 'adults');
    bad({ vehicleCount: 'x' }, 'vehicleCount');
    bad({ pricingJson: '{' }, 'pricingJson');
    bad({ pricingJson: '[]' }, 'pricingJson');
    bad({ optionIdsJson: '{}' }, 'optionIdsJson');
    bad({ paymentsJson: 'null' }, 'paymentsJson');
    bad({ revision: '1' }, 'revision');
  });
});
