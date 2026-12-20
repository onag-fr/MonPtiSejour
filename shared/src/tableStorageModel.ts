/**
 * Correspondance entre les données de l'application et des entités Azure Table Storage
 * (préparation du backend V0.3.x, V0.2.9.0). Aucune connexion à Azure : fonctions pures, testées
 * contre les contraintes du service. Une entité par objet dans la partition de l'hébergement :
 * paramètres (RowKey « settings »), réservations (RowKey « booking_<id> ») et versements (RowKey
 * « payment_<id réservation>_<id versement> », V0.2.9.2), rattachés par la propriété bookingId.
 *
 * Contraintes vérifiées : clés sans « / \ # ? » ni caractère de contrôle (1 Kio maximum),
 * propriétés plates (texte, nombre, booléen), 252 propriétés au plus, texte limité à 64 Kio
 * (32 000 caractères UTF-16), entité limitée à 1 Mio. Une propriété null n'est pas stockée.
 * Le logo (jusqu'à 3 Mo) dépasse ces limites : il sera stocké dans Azure Blob Storage.
 */
import type { Data } from './dataContent';
import type { Booking } from './domain';
import type { BookingPricing, Payment } from './finance';
import type { Settings } from './settings';

export type EntityValue = string | number | boolean;
export type TableEntity = { PartitionKey: string; RowKey: string; [property: string]: EntityValue };

export const TABLE_LIMITS = {
  keyChars: 1024,
  properties: 252,
  stringChars: 32_000,
  entityBytes: 1_048_576,
};

const forbiddenKeyChar = (code: number) =>
  code < 32 || (code >= 127 && code <= 159) || [47, 92, 35, 63].includes(code);

/** Anomalies d'une clé de partition ou de ligne. */
export function keyErrors(key: string): string[] {
  const e: string[] = [];
  if (!key) e.push('clé vide');
  if (key.length > TABLE_LIMITS.keyChars) e.push('clé trop longue');
  if ([...key].some((c) => forbiddenKeyChar(c.codePointAt(0) as number)))
    e.push('caractère interdit');
  return e;
}

/** Anomalies d'une entité au regard des contraintes d'Azure Table Storage. */
export function entityErrors(entity: Record<string, unknown>): string[] {
  const e = [
    ...keyErrors(String(entity.PartitionKey ?? '')).map((x) => 'PartitionKey : ' + x),
    ...keyErrors(String(entity.RowKey ?? '')).map((x) => 'RowKey : ' + x),
  ];
  const props = Object.entries(entity).filter(([k]) => k !== 'PartitionKey' && k !== 'RowKey');
  if (props.length > TABLE_LIMITS.properties) e.push('trop de propriétés');
  let bytes = 4 + 2 * (String(entity.PartitionKey).length + String(entity.RowKey).length);
  for (const [name, value] of props) {
    bytes += 8 + 2 * name.length;
    if (typeof value === 'string') {
      if (value.length > TABLE_LIMITS.stringChars) e.push(`texte trop long : ${name}`);
      bytes += 4 + 2 * value.length;
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value)) e.push(`nombre invalide : ${name}`);
      bytes += 8;
    } else if (typeof value === 'boolean') bytes += 1;
    else e.push(`type non pris en charge : ${name}`);
  }
  if (bytes > TABLE_LIMITS.entityBytes) e.push('entité trop volumineuse');
  return e;
}

/** Retire les valeurs null ou absentes (non stockées par Table Storage). */
const compact = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as Record<
    string,
    EntityValue
  >;
const SETTINGS_ROW = 'settings';
const BOOKING_PREFIX = 'booking_';
const PRICING_PREFIX = 'pricing_';
const PAYMENT_PREFIX = 'payment_';

function settingsEntity(s: Settings, partition: string): TableEntity {
  const { logo, platforms, options, pricing, touristTaxRules, preparation, tasks, ...scalars } = s;
  return {
    PartitionKey: partition,
    RowKey: SETTINGS_ROW,
    ...compact(scalars),
    hasLogo: !!logo,
    platformsJson: JSON.stringify(platforms),
    optionsJson: JSON.stringify(options),
    touristTaxRulesJson: JSON.stringify(touristTaxRules),
    preparationJson: JSON.stringify(preparation),
    tasksJson: JSON.stringify(tasks),
    ...compact({
      pricing_weekdayNightCents: pricing.weekdayNightCents,
      pricing_weekendNightCents: pricing.weekendNightCents,
      pricing_cleaningCents: pricing.cleaningCents,
    }),
  };
}

/** Un versement par entité ; position conservée pour restituer l'ordre de saisie. */
function paymentEntities(b: Booking, partition: string): TableEntity[] {
  return (b.payments ?? []).map((x, position) => ({
    PartitionKey: partition,
    RowKey: PAYMENT_PREFIX + b.id + '_' + x.id,
    bookingId: b.id,
    paymentId: x.id,
    position,
    date: x.date,
    amountCents: x.amountCents,
    taxCents: x.taxCents,
    label: x.label,
  }));
}

function bookingEntity(b: Booking, partition: string): TableEntity {
  const { id, optionIds, pricing, payments: _payments, ...scalars } = b;
  return {
    PartitionKey: partition,
    RowKey: BOOKING_PREFIX + id,
    ...compact(scalars),
    ...(optionIds ? { optionIdsJson: JSON.stringify(optionIds) } : {}),
    hasPricing: !!pricing,
    ...(pricing
      ? compact(
          Object.fromEntries(
            Object.entries(pricing).map(([k, v]) =>
              // Règles de taxe : objet imbriqué, sérialisé en JSON (propriétés plates).
              k === 'taxRules'
                ? [PRICING_PREFIX + 'taxRulesJson', v === null ? null : JSON.stringify(v)]
                : [PRICING_PREFIX + k, v],
            ),
          ),
        )
      : {}),
  };
}

/** Données de l'application → entités (le logo n'y figure pas : Blob Storage). */
export function toEntities(data: Data, partition: string): TableEntity[] {
  return [
    settingsEntity(data.settings, partition),
    ...data.bookings.flatMap((b) => [
      bookingEntity(b, partition),
      ...paymentEntities(b, partition),
    ]),
  ];
}

const nullable = (v: EntityValue | undefined) => (v === undefined ? null : v);
const PRICING_NULLABLE = [
  'weekdayRateCents',
  'weekendRateCents',
  'actualNightsCents',
  'cleaningCents',
  'commissionRateBp',
  'commissionCents',
  'commissionVatBp',
  'commissionVatCents',
  'commissionTtcCents',
  'taxCents',
  'taxExemptCount',
  'taxCollector',
];

/** Entités → données de l'application ; le logo est fourni séparément (Blob Storage). */
export function fromEntities(entities: TableEntity[], logo = ''): Data {
  const settingsRow = entities.find((e) => e.RowKey === SETTINGS_ROW);
  if (!settingsRow) throw Error('Entité de paramètres absente.');
  const {
    PartitionKey: _p,
    RowKey: _r,
    hasLogo: _h,
    platformsJson,
    optionsJson,
    touristTaxRulesJson,
    preparationJson,
    tasksJson,
    pricing_weekdayNightCents,
    pricing_weekendNightCents,
    pricing_cleaningCents,
    ...scalars
  } = settingsRow;
  const settings = {
    ...scalars,
    logo,
    platforms: JSON.parse(String(platformsJson)),
    options: JSON.parse(String(optionsJson)),
    touristTaxRules: JSON.parse(String(touristTaxRulesJson)),
    preparation: JSON.parse(String(preparationJson)),
    tasks: JSON.parse(String(tasksJson)),
    pricing: {
      weekdayNightCents: nullable(pricing_weekdayNightCents),
      weekendNightCents: nullable(pricing_weekendNightCents),
      cleaningCents: nullable(pricing_cleaningCents),
    },
  } as unknown as Settings;
  const payments = new Map<string, { position: number; payment: Payment }[]>();
  for (const e of entities.filter((x) => x.RowKey.startsWith(PAYMENT_PREFIX))) {
    const list = payments.get(String(e.bookingId)) ?? [];
    list.push({
      position: Number(e.position),
      payment: {
        id: String(e.paymentId),
        date: String(e.date),
        amountCents: Number(e.amountCents),
        taxCents: Number(e.taxCents),
        label: e.label === undefined ? '' : String(e.label),
      },
    });
    payments.set(String(e.bookingId), list);
  }
  const bookings = entities
    .filter((e) => e.RowKey.startsWith(BOOKING_PREFIX))
    .map((e) => {
      const { PartitionKey: _pk, RowKey, hasPricing, optionIdsJson, ...rest } = e;
      const fields: Record<string, unknown> = {};
      const pricing: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(rest))
        if (k.startsWith(PRICING_PREFIX)) pricing[k.slice(PRICING_PREFIX.length)] = v;
        else fields[k] = v;
      if (hasPricing) {
        for (const k of PRICING_NULLABLE) pricing[k] = nullable(pricing[k] as EntityValue);
        pricing.taxRules =
          pricing.taxRulesJson === undefined ? null : JSON.parse(String(pricing.taxRulesJson));
        delete pricing.taxRulesJson;
      }
      const id = RowKey.slice(BOOKING_PREFIX.length);
      const own = payments.get(id);
      return {
        id,
        ...fields,
        vehicleCount: nullable(fields.vehicleCount as EntityValue),
        ...(optionIdsJson !== undefined ? { optionIds: JSON.parse(String(optionIdsJson)) } : {}),
        ...(hasPricing ? { pricing: pricing as unknown as BookingPricing } : {}),
        ...(own
          ? { payments: own.sort((a, b) => a.position - b.position).map((x) => x.payment) }
          : {}),
      } as Booking;
    });
  return { settings, bookings };
}
