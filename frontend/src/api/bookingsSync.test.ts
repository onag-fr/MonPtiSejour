import { describe, expect, it } from 'vitest';
import { type Booking, seed } from '@monptisejour/shared/domain';
import { applyBooking, bookingBody, planBookings, sameBooking } from './bookingsSync';

const b = (id: string, o: Partial<Booking> = {}): Booking => ({
  ...structuredClone(seed[0]),
  id,
  ...o,
});

describe('requêtes des réservations du mode api (V0.4.3.0)', () => {
  it('une requête par réservation créée, modifiée ou supprimée ; aucune sinon', () => {
    const before = [b('a'), b('b'), b('c')];
    const after = [b('a'), b('c', { name: 'Modifié' }), b('d')];
    expect(planBookings(before, after)).toEqual([
      { kind: 'delete', id: 'b' },
      { kind: 'update', booking: after[1] },
      { kind: 'create', booking: after[2] },
    ]);
    expect(
      planBookings(
        before,
        before.map((x) => ({ ...x })),
      ),
    ).toEqual([]);
  });

  it('comparaison indépendante de l’ordre des champs et des champs non définis', () => {
    const x = b('a');
    const reordered = Object.fromEntries(Object.entries(x).reverse()) as Booking;
    expect(sameBooking(x, reordered)).toBe(true);
    expect(sameBooking(x, { ...x, payments: undefined })).toBe(!x.payments);
    expect(sameBooking(x, { ...x, optionIds: ['autre'] })).toBe(false);
  });

  it('corps : identifiant pour une création seulement', () => {
    const x = b('a');
    expect(bookingBody(x, true)).toEqual(x);
    expect(bookingBody(x, false)).not.toHaveProperty('id');
    expect(bookingBody(x, false)).toMatchObject({ name: x.name });
  });

  it('liste connue après chaque opération réussie', () => {
    const list = [b('a'), b('b')];
    expect(applyBooking(list, { kind: 'delete', id: 'a' }).map((x) => x.id)).toEqual(['b']);
    expect(applyBooking(list, { kind: 'create', booking: b('c') }).map((x) => x.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
    const edited = b('b', { name: 'Nouveau' });
    expect(applyBooking(list, { kind: 'update', booking: edited })[1]).toBe(edited);
  });
});
