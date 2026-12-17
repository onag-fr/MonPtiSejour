/**
 * Modèle des réservations côté serveur (V0.3.4.0, DATA_MODEL.md, AB03, AB04) : une entité
 * RESERVATION_<id> par réservation, avec sa tarification (instantané financier) et ses versements.
 * Les noms de propriétés suivent le type `Booking` de `shared`. Tarification, versements et
 * options sont sérialisés en JSON (propriétés plates exigées par le service ; aller-retour exact,
 * sans ambiguïté entre valeur nulle et absente). La révision est exposée dans l'ETag (décision 2).
 */
import type { Booking } from '@monptisejour/shared/domain';
import type { BookingPricing, Payment } from '@monptisejour/shared/finance';
import { STORAGE_SCHEMA_VERSION } from '../configuration/model';
import type { EntityProperties, EntityValue } from '../storage/partitionStore';

export const RESERVATION_PREFIX = 'RESERVATION_';

/** Réservation enregistrée : données, révision et horodatages techniques (UTC). */
export type ReservationRecord = {
  booking: Booking;
  revision: number;
  createdAt: string;
  updatedAt: string;
  /** Date d'anonymisation (V0.3.6.0, AB13) ; absente : jamais anonymisée. Interne. */
  anonymizedAt?: string;
};

/** Réservation lue avec l'ETag interne de son entité (jamais exposé au client). */
export type StoredReservation = ReservationRecord & { etag: string };

/** Entité illisible : jamais ignorée (une réservation ne doit pas disparaître silencieusement). */
export class CorruptReservationError extends Error {
  constructor(rowKey: string, field: string) {
    super(`Entité ${rowKey} illisible : ${field}`);
  }
}

const TEXT_FIELDS = [
  'name',
  'platform',
  'start',
  'end',
  'arrival',
  'departure',
  'reference',
  'welcome',
  'notes',
] as const;
const COUNT_FIELDS = ['adults', 'children', 'babies'] as const;

export function reservationToEntity(r: ReservationRecord): EntityProperties {
  const b = r.booking;
  const properties: EntityProperties = {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    revision: r.revision,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    vehicleCount: b.vehicleCount ?? undefined,
    optionIdsJson: b.optionIds === undefined ? undefined : JSON.stringify(b.optionIds),
    pricingJson: b.pricing === undefined ? undefined : JSON.stringify(b.pricing),
    paymentsJson: b.payments === undefined ? undefined : JSON.stringify(b.payments),
    anonymizedAt: r.anonymizedAt,
  };
  for (const k of TEXT_FIELDS) properties[k] = b[k];
  for (const k of COUNT_FIELDS) properties[k] = b[k];
  return properties;
}

function json<T>(
  rowKey: string,
  field: string,
  value: EntityValue | undefined,
  check: (v: unknown) => boolean,
) {
  if (value === undefined) return undefined;
  try {
    const parsed: unknown = JSON.parse(String(value));
    if (check(parsed)) return parsed as T;
  } catch {
    // illisible : signalé ci-dessous
  }
  throw new CorruptReservationError(rowKey, field);
}

const isObject = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v);

export function reservationFromEntity(
  rowKey: string,
  p: Record<string, EntityValue>,
  etag: string,
): StoredReservation {
  const text = (k: string) => {
    if (typeof p[k] !== 'string') throw new CorruptReservationError(rowKey, k);
    return p[k] as string;
  };
  const count = (k: string) => {
    if (typeof p[k] !== 'number') throw new CorruptReservationError(rowKey, k);
    return p[k] as number;
  };
  const booking = { id: rowKey.slice(RESERVATION_PREFIX.length) } as Booking;
  for (const k of TEXT_FIELDS) booking[k] = text(k);
  for (const k of COUNT_FIELDS) booking[k] = count(k);
  booking.vehicleCount = p.vehicleCount === undefined ? null : count('vehicleCount');
  const optionIds = json<string[]>(rowKey, 'optionIdsJson', p.optionIdsJson, Array.isArray);
  const pricing = json<BookingPricing>(rowKey, 'pricingJson', p.pricingJson, isObject);
  const payments = json<Payment[]>(rowKey, 'paymentsJson', p.paymentsJson, Array.isArray);
  if (optionIds) booking.optionIds = optionIds;
  if (pricing) booking.pricing = pricing;
  if (payments) booking.payments = payments;
  const record: StoredReservation = {
    booking,
    revision: count('revision'),
    createdAt: text('createdAt'),
    updatedAt: text('updatedAt'),
    etag,
  };
  if (p.anonymizedAt !== undefined) record.anonymizedAt = text('anonymizedAt');
  return record;
}
