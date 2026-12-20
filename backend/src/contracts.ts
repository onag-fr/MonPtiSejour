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

/**
 * Utilisateur courant : identifiant d'objet Entra ID et nom affiché ; `signOut` (V0.9.1.0,
 * décision E4) : déconnexion possible, c'est-à-dire session Easy Auth (faux avec l'identité simulée).
 */
export const MeSchema = z.object({ objectId: z.string(), name: z.string(), signOut: z.boolean() });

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

/** Checklist par défaut de la préparation de l'hébergement (V0.9.2.0) ; règles : `shared`. */
const checklistLabel = z.string().max(LIMITS.checklistLabel);
export const ChecklistTemplateSchema = z.strictObject({
  enabled: z.boolean(),
  categories: z
    .array(z.strictObject({ id: IdSchema, name: checklistLabel }))
    .max(LIMITS.checklistCategories),
  tasks: z
    .array(z.strictObject({ id: IdSchema, categoryId: IdSchema.nullable(), label: checklistLabel }))
    .max(LIMITS.checklistTasks),
});

/** Activation et catégories de la gestion des tâches (V0.9.3.0, T2) ; règles : `shared`. */
export const TaskSettingsSchema = z.strictObject({
  enabled: z.boolean(),
  categories: z
    .array(z.strictObject({ id: IdSchema, name: z.string().max(LIMITS.taskTitle) }))
    .max(LIMITS.taskCategories),
});

export const SettingsSchema = GeneralSettingsSchema.extend({
  pricing: PricingDefaultsSchema,
  touristTaxRules: z.array(TouristTaxRuleSchema),
  trackPayments: z.boolean(),
  /** Type du logo (Blob Storage, V0.3.5.0) ; null : aucun logo. */
  logoContentType: z.string().nullable(),
  /** Checklist par défaut et activation (V0.9.2.0). */
  preparation: ChecklistTemplateSchema,
  /** Gestion des tâches : activation et catégories (V0.9.3.0). */
  tasks: TaskSettingsSchema,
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
/** Réponse de PUT /settings/tasks (V0.9.3.0). */
export const TaskSettingsResponseSchema = z.object({
  version: z.number().int(),
  tasks: TaskSettingsSchema,
});
export const PreparationResponseSchema = z.object({
  version: z.number().int(),
  preparation: ChecklistTemplateSchema,
});

// --- Gestion des tâches (V0.9.3.0, ANALYSE_0.9.3.0.md) : structure seule ; règles de `shared`.

/** Empreinte des tâches (T17-c) : repère une modification faite ailleurs, sans les lire. */
export const TasksSignatureSchema = z.object({
  open: z.number().int(),
  total: z.number().int(),
  hash: z.string(),
});
const taskTitle = z.string().max(LIMITS.taskTitle);
const taskDescription = z.string().max(LIMITS.taskDescription);
/** Tâche (ni priorité, ni échéance, ni réservation). Dates posées par le serveur. */
export const TaskSchema = z.object({
  id: z.string(),
  categoryId: z.string().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  done: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().nullable(),
  /** Révision, aussi exposée dans l'ETag (If-Match de la fiche et de la suppression). */
  revision: z.number().int(),
});
export const TaskResponseSchema = z.object({ task: TaskSchema });
export const TasksResponseSchema = z.object({ tasks: z.array(TaskSchema) });
/** Création : identifiant fourni par le client (nouvelle tentative sans doublon). */
export const TaskCreateSchema = z.strictObject({
  id: IdSchema,
  title: taskTitle,
  description: taskDescription.nullable().optional(),
  categoryId: IdSchema.nullable().optional(),
});
/** Modification de la fiche (If-Match) : champs absents inchangés ; état compris (T12). */
export const TaskUpdateSchema = z.strictObject({
  title: taskTitle.optional(),
  description: taskDescription.nullable().optional(),
  categoryId: IdSchema.nullable().optional(),
  done: z.boolean().optional(),
});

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
  /** Motif de la maintenance (V0.3.6.0 : `restore`) ; null : aucune. */
  maintenanceReason: z.string().nullable(),
  /**
   * Compteur du planning (V0.4.3.0) : change à chaque création, modification ou suppression d'une
   * réservation (et à l'entrée ou à la sortie d'une maintenance) ; sert à repérer une
   * modification faite par une autre session, sans lire les réservations.
   */
  planningVersion: z.number().int(),
  /**
   * Empreinte des tâches (V0.9.3.0, T17-c) calculée à la lecture ; null : gestion désactivée.
   * L'interface relit les tâches seulement si elle diffère de celle de sa liste.
   */
  tasksSignature: TasksSignatureSchema.nullable(),
});

export type Settings = z.infer<typeof SettingsSchema>;
export type GeneralSettings = z.infer<typeof GeneralSettingsSchema>;
export type PricingUpdate = z.infer<typeof PricingUpdateSchema>;
export type PlatformCreate = z.infer<typeof PlatformCreateSchema>;
export type PlatformUpdate = z.infer<typeof PlatformUpdateSchema>;
export type OptionCreate = z.infer<typeof OptionCreateSchema>;
export type OptionUpdate = z.infer<typeof OptionUpdateSchema>;
export type Bootstrap = z.infer<typeof BootstrapSchema>;
export type ChecklistTemplateInput = z.infer<typeof ChecklistTemplateSchema>;
export type TaskSettingsInput = z.infer<typeof TaskSettingsSchema>;
export type TaskCreate = z.infer<typeof TaskCreateSchema>;
export type TaskUpdate = z.infer<typeof TaskUpdateSchema>;

// --- Checklists de préparation des réservations (V0.9.2.0) : structure ; règles de `shared`.

const section = z.enum(['general', 'specific']);
export const ReservationChecklistSchema = z.object({
  reservationId: z.string(),
  initializedAt: z.string(),
  updatedAt: z.string(),
  revision: z.number().int(),
  categories: z.array(z.object({ id: z.string(), name: z.string() })),
  tasks: z.array(
    z.object({
      id: z.string(),
      categoryId: z.string().nullable(),
      section,
      label: z.string(),
      done: z.boolean(),
      completedAt: z.string().nullable(),
      custom: z.boolean(),
      updatedAt: z.string(),
    }),
  ),
});
/** Lecture seule : checklist initialisée ou non (aucune création à l'affichage). */
export const ChecklistViewSchema = z.object({
  initialized: z.boolean(),
  checklist: ReservationChecklistSchema.optional(),
});
export const ChecklistResponseSchema = z.object({ checklist: ReservationChecklistSchema });
/** Ajout d'une tâche spécifique : identifiant fourni par le client (nouvel essai sans doublon). */
export const ChecklistTaskCreateSchema = z.strictObject({
  id: IdSchema,
  label: checklistLabel,
  categoryId: IdSchema.nullable(),
  section,
});
/** Modification partielle d'une tâche (fusion entre appareils, ADR-070). */
export const ChecklistTaskUpdateSchema = z.strictObject({
  done: z.boolean().optional(),
  label: checklistLabel.optional(),
  categoryId: IdSchema.nullable().optional(),
  section: section.optional(),
  /** Placée avant cette tâche (même regroupement) ; null : à la fin de son groupe. */
  beforeTaskId: IdSchema.nullable().optional(),
});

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

// --- Revenus (V0.3.5.0, AB07) : calculs de `shared/revenue.ts`, structure seule ici. Champs
// d'encaissement absents lorsque le suivi des versements est désactivé (décision E1).

export const RevenueQuerySchema = z.strictObject({
  /** Année civile (par défaut : année en cours à l'heure de l'hébergement). */
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  platformId: IdSchema.optional(),
  mode: z.enum(['activity', 'collections']).optional(),
});
const amount = z.number().int();
export const AmountsSchema = z.object({
  grossCents: amount,
  commissionCents: amount,
  otherFeesCents: amount,
  netCents: amount,
});
export const YearIndicatorsSchema = z.object({
  year: z.number().int(),
  availableNights: z.number().int(),
  bookedNights: z.number().int(),
  occupancy: z.number(),
  grossCents: amount,
  commissionCents: amount,
  netCents: amount,
  adrCents: amount.nullable(),
  netPerStayCents: amount.nullable(),
  revparCents: amount.nullable(),
  receivedCents: amount.optional(),
  futureNetCents: amount,
  futureStays: z.number().int(),
  incomplete: z.number().int(),
});
const filters = {
  platformId: z.string().nullable(),
  mode: z.enum(['activity', 'collections']),
  trackPayments: z.boolean(),
};
export const RevenueSummarySchema = z.object({
  year: z.number().int(),
  ...filters,
  years: z.array(z.number().int()),
  totals: z.object({
    netCents: amount,
    grossCents: amount,
    commissionCents: amount,
    receivedCents: amount.optional(),
  }),
  indicators: z.object({ current: YearIndicatorsSchema, previous: YearIndicatorsSchema }),
  breakdown: z.array(z.object({ platform: z.string(), cents: amount })),
  incomplete: z.number().int(),
  allTime: z
    .object({ receivedCents: amount, remainingCents: amount, overpaidCents: cents })
    .optional(),
});
export const RevenueMonthlySchema = z.object({
  year: z.number().int(),
  ...filters,
  activity: z.array(AmountsSchema).length(12),
  collections: z.array(amount).length(12).optional(),
  values: z.array(amount).length(12),
  totalCents: amount,
  monthlyAverageCents: amount,
});
export const RevenueDetailsSchema = z.object({
  ...filters,
  allTime: z.object({
    realized: AmountsSchema,
    future: AmountsSchema,
    receivedCents: amount.optional(),
    remainingCents: amount.optional(),
    overpaidCents: amount.optional(),
  }),
  evolution: z.array(
    z.object({ year: z.number().int(), realizedCents: amount, futureCents: cents }),
  ),
});
const PlatformRowSchema = z.object({
  platform: z.string(),
  stays: z.number().int(),
  nights: z.number().int(),
  grossCents: amount,
  commissionCents: amount,
  netCents: amount,
  netPerStayCents: amount.nullable(),
  netPerNightCents: amount.nullable(),
});
export const RevenuePlatformsSchema = z.object({
  year: z.number().int(),
  rows: z.array(PlatformRowSchema),
  total: PlatformRowSchema,
  /** Réservations de l'année sans tarification complète, toutes plateformes (V0.4.4.0). */
  incomplete: z.number().int(),
});
export type RevenueQuery = z.infer<typeof RevenueQuerySchema>;
export type RevenueSummary = z.infer<typeof RevenueSummarySchema>;
export type RevenueMonthly = z.infer<typeof RevenueMonthlySchema>;
export type RevenueDetails = z.infer<typeof RevenueDetailsSchema>;
export type RevenuePlatforms = z.infer<typeof RevenuePlatformsSchema>;

// --- Logo (V0.3.5.0) : PNG, JPEG ou WebP, 2 Mo au plus (règle actuelle de l'interface).
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const LOGO_MAX_BYTES = 2_000_000;
export const LogoResponseSchema = z.object({
  version: z.number().int(),
  logoContentType: z.enum(LOGO_TYPES).nullable(),
});

// --- Sauvegardes (V0.3.6.0, BACKUP_RESTORE.md) : manifeste sans donnée personnelle ni montant.
export const BackupIdSchema = z
  .string()
  .regex(/^(daily|monthly|manual|pre-restore|import)\.[0-9A-Za-z-]{1,64}$/);
export const BackupInfoSchema = z.object({
  id: z.string(),
  kind: z.enum(['daily', 'monthly', 'manual', 'pre-restore', 'import']),
  createdAt: z.string(),
  sizeBytes: z.number().int(),
  sha256: z.string(),
  reservations: z.number().int(),
  productVersion: z.string(),
});
export const BackupListSchema = z.object({ backups: z.array(BackupInfoSchema) });
export const BackupStatusSchema = z.object({
  lastSuccess: BackupInfoSchema.nullable(),
  /** Prochaine sauvegarde quotidienne planifiée (3 h, Europe/Paris), ISO 8601 UTC. */
  nextRunAt: z.string(),
  maintenance: z.boolean(),
});
export type BackupInfo = z.infer<typeof BackupInfoSchema>;
export type BackupStatus = z.infer<typeof BackupStatusSchema>;
export const BackupValidationSchema = z.object({
  valid: z.boolean(),
  /** Erreurs bloquantes et avertissements métier (règles de `shared`), en français. */
  errors: z.array(z.string()),
  warnings: z.array(z.string()),
  summary: z
    .object({
      format: z.number().int(),
      createdAt: z.string().nullable(),
      reservations: z.number().int(),
      platforms: z.number().int(),
      options: z.number().int(),
      logo: z.boolean(),
      /** Tâches de l'hébergement du fichier (V0.9.3.0). */
      tasks: z.number().int(),
      fromServer: z.boolean(),
    })
    .nullable(),
  /** Empreinte du fichier analysé, à renvoyer pour confirmer la restauration. */
  sha256: z.string(),
});
export const RestoreConfirmationSchema = z.strictObject({
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  acceptWarnings: z.boolean(),
});
export const RestoreResultSchema = z.object({
  restoreId: z.string(),
  /** Sauvegarde préalable, restaurable en cas de besoin. */
  preRestore: z.string(),
  /** Nouvelle version de la configuration. */
  version: z.number().int(),
});

// --- Heure de démonstration (V0.4.6.1, décision D2) : heure de l'hébergement (Europe/Paris).
// Point d'accès présent seulement si le serveur a démarré avec une heure simulée.
export const DemoClockSchema = z.strictObject({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((d) => {
      const t = Date.parse(d + 'T00:00:00Z');
      return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
    }, 'date inexistante')
    .refine((d) => d >= '2000-01-01' && d <= '2100-12-31', 'année hors de 2000 à 2100'),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
export const DemoClockResponseSchema = z.object({
  propertyClock: z.object({ date: z.string(), time: z.string(), timeZone: z.string() }),
});
export type DemoClock = z.infer<typeof DemoClockSchema>;
