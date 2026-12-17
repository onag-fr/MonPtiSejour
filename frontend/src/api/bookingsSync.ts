/**
 * Réservations du mode `api` (V0.4.3.0) : requêtes calculées par des fonctions pures, sans
 * navigateur ni réseau. L'application enregistre la liste complète des réservations ; la
 * comparaison avec la liste connue du serveur donne une requête par réservation créée, modifiée
 * ou supprimée (en pratique une seule par action de l'utilisateur).
 */
import type { Booking } from '@monptisejour/shared/domain';

export type BookingOperation =
  | { kind: 'create'; booking: Booking }
  | { kind: 'update'; booking: Booking }
  | { kind: 'delete'; id: string };

/** Valeur comparable : clés triées, champs absents et `undefined` confondus. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => [k, canonical(v)]),
    );
  return value;
}

/** Même réservation, quel que soit l'ordre des champs (réponse du serveur comprise). */
export const sameBooking = (a: Booking, b: Booking) =>
  JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

/** Corps d'une création (identifiant fourni par le client) ou d'une modification (sans lui). */
export function bookingBody(b: Booking, withId: boolean): Record<string, unknown> {
  const { id, ...fields } = b;
  return withId ? { id, ...fields } : fields;
}

/**
 * Requêtes faisant passer le serveur de `before` à `after` : suppressions d'abord, puis créations
 * et modifications dans l'ordre de `after`. Réservation inchangée : aucune requête.
 */
export function planBookings(before: Booking[], after: Booking[]): BookingOperation[] {
  const known = new Map(before.map((b) => [b.id, b]));
  const kept = new Set(after.map((b) => b.id));
  const ops: BookingOperation[] = before
    .filter((b) => !kept.has(b.id))
    .map((b) => ({ kind: 'delete', id: b.id }));
  for (const b of after) {
    const previous = known.get(b.id);
    if (!previous) ops.push({ kind: 'create', booking: b });
    else if (!sameBooking(previous, b)) ops.push({ kind: 'update', booking: b });
  }
  return ops;
}

/** Liste connue après une opération réussie (enregistrement partiel, D3 de V0.4.2.0). */
export function applyBooking(list: Booking[], op: BookingOperation): Booking[] {
  if (op.kind === 'delete') return list.filter((b) => b.id !== op.id);
  return op.kind === 'create'
    ? [...list, op.booking]
    : list.map((b) => (b.id === op.booking.id ? op.booking : b));
}
