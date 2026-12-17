/**
 * Contrats d'échange de l'API (AB06, ADR-030) : validation structurelle et source de l'OpenAPI.
 * Les règles métier restent dans `shared` et ne sont jamais réimplémentées ici.
 */
import { keyErrors } from '@monptisejour/shared/tableStorageModel';
import { LIMITS } from '@monptisejour/shared/limits';
import { z } from 'zod';

/** Erreur au format RFC 9457 (ADR-038) ; `code` est traduit en français par l'interface. */
export const ProblemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  code: z.string(),
  detail: z.string().optional(),
  traceId: z.string(),
  /** Chevauchement (409 OVERLAP, V0.3.4.0) : dates, heures et identifiants, jamais de nom. */
  conflicts: z
    .array(
      z.object({
        id: z.string(),
        start: z.string(),
        end: z.string(),
        arrival: z.string(),
        departure: z.string(),
      }),
    )
    .optional(),
  /** Motifs de refus d'une réservation (400 INVALID_RESERVATION, V0.3.4.0). */
  issues: z.array(z.string()).optional(),
});

/** Santé publique minimale (AB12) : `unavailable` (503) tant que le stockage n'est pas prêt. */
export const HealthSchema = z.object({ status: z.enum(['ok', 'unavailable']) });

/** Utilisateur courant : identifiant d'objet Entra ID et nom affiché. */
export const MeSchema = z.object({ objectId: z.string(), name: z.string() });

export type Problem = z.infer<typeof ProblemSchema>;
export type Health = z.infer<typeof HealthSchema>;
export type Me = z.infer<typeof MeSchema>;

// --- Configuration (V0.3.3.0) : structure seule ; les règles sont celles de `shared` (validSettings).

const int = (max: number) => z.number().int().min(0).max(max);
const cents = int(LIMITS.amountCents).nullable();
const rateBp = int(LIMITS.rateBp).nullable();
const name = z.string().max(LIMITS.name);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const taxCollector = z.enum(['platform', 'host']).nullable();

/** Identifiant fourni par le client (UUID ou identifiant historique) : clé Table Storage valide. */
export const IdSchema = z
  .string()
  .min(1)
  .max(LIMITS.id)
  .refine((v) => keyErrors(v).length === 0, 'identifiant invalide');

export const PricingDefaultsSchema = z.object({
  weekdayNightCents: cents,
  weekendNightCents: cents,
  cleaningCents: cents,
});

/** Règle annuelle de taxe de séjour ; null : valeur non renseignée (comme dans `shared`). */
export const TouristTaxRuleSchema = z.strictObject({
  year: z.number().int(),
  communalRateBp: rateBp,
  surchargeBp: rateBp,
  capCents: cents,
});

/** Paramètres généraux modifiables par PUT /settings (rubriques hors Tarification). */
export const GeneralSettingsSchema = z.strictObject({
  appName: name,
  propertyName: name,
  capacity: int(LIMITS.count),
  adults: int(LIMITS.count),
  children: int(LIMITS.count),
  babies: int(LIMITS.count),
  vehicles: int(LIMITS.count),
  minNights: int(LIMITS.count),
  arrival: z.string().max(5),
  departure: z.string().max(5),
  prep: int(LIMITS.count),
  primary: color,
  nav: color,
});

export const SettingsSchema = GeneralSettingsSchema.extend({
  pricing: PricingDefaultsSchema,
  touristTaxRules: z.array(TouristTaxRuleSchema),
  trackPayments: z.boolean(),
  /** Type du logo (Blob Storage, V0.3.5.0) ; null : aucun logo. */
  logoContentType: z.string().nullable(),
});

export const PlatformSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  active: z.boolean(),
  managementUrl: z.string().optional(),
  commissionRateBp: rateBp,
  commissionVatBp: rateBp,
  taxCollector,
});

export const OptionSchema = z.object({ id: z.string(), name: z.string(), active: z.boolean() });

/** Rubrique Tarification en une transaction : tarifs, taxe, suivi des versements, taux. */
export const PricingUpdateSchema = z.strictObject({
  pricing: PricingDefaultsSchema,
  touristTaxRules: z.array(TouristTaxRuleSchema).max(LIMITS.taxRules),
  trackPayments: z.boolean(),
  platforms: z
    .array(
      z.strictObject({
        id: IdSchema,
        commissionRateBp: rateBp,
        commissionVatBp: rateBp,
        taxCollector,
      }),
    )
    .max(LIMITS.platforms),
});

const urlField = z.string().max(LIMITS.url).optional();

export const PlatformCreateSchema = z.strictObject({
  id: IdSchema,
  name,
  color,
  active: z.boolean(),
  managementUrl: urlField,
  commissionRateBp: rateBp.optional(),
  commissionVatBp: rateBp.optional(),
  taxCollector: taxCollector.optional(),
});

/** Modification d'une plateforme (hors taux, rubrique Tarification) ; URL absente : retirée. */
export const PlatformUpdateSchema = z.strictObject({
  name,
  color,
  active: z.boolean(),
  managementUrl: urlField,
});

export const OptionCreateSchema = z.strictObject({ id: IdSchema, name, active: z.boolean() });
export const OptionUpdateSchema = z.strictObject({ name, active: z.boolean() });

export const SettingsResponseSchema = z.object({
  version: z.number().int(),
  settings: SettingsSchema,
});
export const PlatformResponseSchema = z.object({
  version: z.number().int(),
  platform: PlatformSchema,
});
export const OptionResponseSchema = z.object({ version: z.number().int(), option: OptionSchema });
export const PricingResponseSchema = z.object({
  version: z.number().int(),
  settings: SettingsSchema,
  platforms: z.array(PlatformSchema),
});
export const VersionResponseSchema = z.object({ version: z.number().int() });

/** Démarrage du frontend (ADR-041) : configuration complète sans réservations. */
export const BootstrapSchema = z.object({
  version: z.number().int(),
  settings: SettingsSchema,
  /** Plateformes et options non supprimées (désactivées comprises), dans leur ordre. */
  platforms: z.array(PlatformSchema),
  options: z.array(OptionSchema),
  user: MeSchema,
  product: z.object({ version: z.string() }),
  /** Date et heure de l'hébergement (fuseau Europe/Paris, AUD-04). */
  propertyClock: z.object({ date: z.string(), time: z.string(), timeZone: z.string() }),
  maintenance: z.boolean(),
});

export type Settings = z.infer<typeof SettingsSchema>;
export type GeneralSettings = z.infer<typeof GeneralSettingsSchema>;
export type PricingUpdate = z.infer<typeof PricingUpdateSchema>;
export type PlatformCreate = z.infer<typeof PlatformCreateSchema>;
export type PlatformUpdate = z.infer<typeof PlatformUpdateSchema>;
export type OptionCreate = z.infer<typeof OptionCreateSchema>;
export type OptionUpdate = z.infer<typeof OptionUpdateSchema>;
export type Bootstrap = z.infer<typeof BootstrapSchema>;

// --- Réservations (V0.3.4.0) : structure seule ; invariants et règles de `shared` (bookingErrors,
// saveIssues, pricingErrors, paymentErrors), jamais réimplémentés ici (AB06).

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** Champs d'une réservation (type `Booking` de `shared`), sans l'identifiant. */
export const ReservationFieldsSchema = z.strictObject({
  name: z.string(),
  platform: z.string(),
  start: z.string(),
  end: z.string(),
  arrival: z.string(),
  departure: z.string(),
  adults: z.number().int(),
  children: z.number().int(),
  babies: z.number().int(),
  reference: z.string(),
  welcome: z.string(),
  notes: z.string(),
  vehicleCount: z.number().int().nullable().optional(),
  optionIds: z.array(z.string()).optional(),
  /** Tarification et instantané financier (`BookingPricing`), contrôlés par `shared`. */
  pricing: z.record(z.string(), z.unknown()).optional(),
  /** Versements (`Payment[]`), contrôlés par `shared` ; 50 au plus côté serveur (AB21). */
  payments: z.array(z.unknown()).optional(),
});
export const ReservationCreateSchema = ReservationFieldsSchema.extend({ id: IdSchema });
export const ReservationQuerySchema = z.strictObject({
  /** Statut calculé à l'heure de l'hébergement : À venir, En cours, Terminée. */
  status: z.enum(['upcoming', 'current', 'past']).optional(),
  /** Période : séjour touchant au moins un jour de [from, to], jour de départ compris. */
  from: isoDate.optional(),
  to: isoDate.optional(),
  platformId: IdSchema.optional(),
});
export const ReservationSchema = ReservationFieldsSchema.extend({ id: z.string() });
/** Avertissement non bloquant : temps de préparation insuffisant avec une réservation voisine. */
export const ReservationWarningSchema = z.object({
  code: z.literal('PREPARATION_TIME'),
  reservationId: z.string(),
  minutes: z.number().int(),
});
export const ReservationResponseSchema = z.object({
  /** Révision de la réservation, aussi exposée dans l'ETag `"<n>"`. */
  version: z.number().int(),
  reservation: ReservationSchema,
  warnings: z.array(ReservationWarningSchema),
});
export const ReservationListSchema = z.object({
  reservations: z.array(z.object({ version: z.number().int(), reservation: ReservationSchema })),
});

export type ReservationFields = z.infer<typeof ReservationFieldsSchema>;
export type ReservationCreate = z.infer<typeof ReservationCreateSchema>;
export type ReservationQuery = z.infer<typeof ReservationQuerySchema>;
export type ReservationWarning = z.infer<typeof ReservationWarningSchema>;
