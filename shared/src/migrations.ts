import {
  defaults,
  INITIAL_PLATFORM_PRICING,
  INITIAL_TOURIST_TAX_RULES,
  migrateSettings,
  type Settings,
} from './settings';
import { EMPTY_TEMPLATE } from './checklist';
import { EMPTY_TASK_SETTINGS } from './tasks';

/**
 * Version du format des données (LocalStorage et sauvegardes JSON), indépendante de la
 * version applicative.
 * - 0 : données locales antérieures à V0.2.8.1, sans `schemaVersion` (contenu identique à la v1).
 * - 1 : sauvegardes JSON jusqu'à V0.2.8.0 ; identifiants de réservation numériques, paramètres
 *   parfois sans `children` (avant V0.2.7.2) ni `options` (avant V0.2.7.4).
 * - 2 : identifiants de réservation textuels ; paramètres complets.
 * - 3 : tarification (V0.2.9.0) : tarifs par défaut, commission et collecteur de taxe par
 *   plateforme, tarification facultative des réservations. Les réservations existantes restent
 *   sans tarification (statut financier « Non renseigné »).
 * - 4 : TVA sur la commission (V0.2.9.1, A14) : taux par plateforme (20 % Airbnb et Booking,
 *   0 % Direct, non renseigné ailleurs) ; tarification existante : TVA non renseignée, à vérifier.
 * - 5 : versements (V0.2.9.2, facultatifs) et montant réel de la TVA sur commission (calculé par
 *   défaut) ; aucune donnée existante n'est modifiée.
 * - 6 : taxe de séjour calculée et commission réelle TTC (V0.2.9.3, C3 à C6) : règles annuelles
 *   initiales (2026, à vérifier) ; tarifications existantes inchangées (taxe non recalculée).
 * - 7 : réglage « Suivre les versements » (V0.2.9.6, E1, E2), désactivé ; versements conservés.
 * - 8 : préparation de l'hébergement (V0.9.2.0) : checklist par défaut vide et désactivée dans les
 *   paramètres, checklists des réservations (`checklists`, aucune pour les données existantes).
 * - 9 : gestion des tâches (V0.9.3.0) : désactivée et sans catégorie dans les paramètres, tâches
 *   (`tasks`, aucune pour les données existantes).
 */
export const SCHEMA_VERSION = 9;

type Rec = Record<string, unknown>;
export const isRecord = (v: unknown): v is Rec =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export type MigrationResult = { ok: true; value: Rec; from: number } | { ok: false; error: string };

const steps: Record<number, (d: Rec) => Rec> = {
  0: (d) => d,
  1: (d) => ({
    ...d,
    settings: isRecord(d.settings) ? migrateSettings(d.settings as Settings) : d.settings,
    // Conversion déterministe et réversible : 1796463324415 devient '1796463324415'.
    bookings: Array.isArray(d.bookings)
      ? d.bookings.map((b) =>
          isRecord(b) && typeof b.id === 'number' && Number.isSafeInteger(b.id) && b.id > 0
            ? { ...b, id: String(b.id) }
            : b,
        )
      : d.bookings,
  }),
  // Ajout non destructif : une valeur déjà présente n'est jamais remplacée ; les taux indicatifs
  // ne concernent que les plateformes d'origine (identifiants Airbnb, Booking, Direct).
  2: (d) => {
    if (!isRecord(d.settings)) return d;
    const s = d.settings;
    return {
      ...d,
      settings: {
        ...s,
        pricing: s.pricing === undefined ? structuredClone(defaults.pricing) : s.pricing,
        platforms: Array.isArray(s.platforms)
          ? s.platforms.map((p) => {
              if (!isRecord(p)) return p;
              const initial = typeof p.id === 'string' ? INITIAL_PLATFORM_PRICING[p.id] : undefined;
              return {
                ...p,
                commissionRateBp:
                  p.commissionRateBp === undefined
                    ? (initial?.commissionRateBp ?? null)
                    : p.commissionRateBp,
                taxCollector:
                  p.taxCollector === undefined ? (initial?.taxCollector ?? null) : p.taxCollector,
              };
            })
          : s.platforms,
      },
    };
  },
  // Ajout non destructif de la TVA sur la commission ; aucun montant existant n'est recalculé.
  3: (d) => ({
    ...d,
    settings:
      isRecord(d.settings) && Array.isArray(d.settings.platforms)
        ? {
            ...d.settings,
            platforms: d.settings.platforms.map((p) =>
              isRecord(p) && p.commissionVatBp === undefined
                ? {
                    ...p,
                    commissionVatBp:
                      (typeof p.id === 'string'
                        ? INITIAL_PLATFORM_PRICING[p.id]?.commissionVatBp
                        : undefined) ?? null,
                  }
                : p,
            ),
          }
        : d.settings,
    bookings: Array.isArray(d.bookings)
      ? d.bookings.map((b) =>
          isRecord(b) && isRecord(b.pricing) && b.pricing.commissionVatBp === undefined
            ? {
                ...b,
                pricing: { ...b.pricing, commissionVatBp: null, commissionVatSource: 'auto' },
              }
            : b,
        )
      : d.bookings,
  }),
  8: (d) => ({
    ...d,
    settings:
      isRecord(d.settings) && d.settings.tasks === undefined
        ? { ...d.settings, tasks: structuredClone(EMPTY_TASK_SETTINGS) }
        : d.settings,
    tasks: d.tasks === undefined ? [] : d.tasks,
  }),
  7: (d) => ({
    ...d,
    settings:
      isRecord(d.settings) && d.settings.preparation === undefined
        ? { ...d.settings, preparation: structuredClone(EMPTY_TEMPLATE) }
        : d.settings,
    checklists: d.checklists === undefined ? [] : d.checklists,
  }),
  6: (d) =>
    isRecord(d.settings) && d.settings.trackPayments === undefined
      ? { ...d, settings: { ...d.settings, trackPayments: false } }
      : d,
  5: (d) => ({
    ...d,
    settings:
      isRecord(d.settings) && d.settings.touristTaxRules === undefined
        ? { ...d.settings, touristTaxRules: structuredClone(INITIAL_TOURIST_TAX_RULES) }
        : d.settings,
    bookings: Array.isArray(d.bookings)
      ? d.bookings.map((b) =>
          isRecord(b) && isRecord(b.pricing) && b.pricing.commissionTtcSource === undefined
            ? {
                ...b,
                pricing: {
                  ...b.pricing,
                  commissionTtcCents: null,
                  commissionTtcSource: 'auto',
                  taxRules: null,
                  taxExemptCount: null,
                },
              }
            : b,
        )
      : d.bookings,
  }),
  4: (d) => ({
    ...d,
    bookings: Array.isArray(d.bookings)
      ? d.bookings.map((b) =>
          isRecord(b) && isRecord(b.pricing) && b.pricing.commissionVatAmountSource === undefined
            ? {
                ...b,
                pricing: {
                  ...b.pricing,
                  commissionVatCents: null,
                  commissionVatAmountSource: 'auto',
                },
              }
            : b,
        )
      : d.bookings,
  }),
};

/**
 * Amène des données lues (LocalStorage ou sauvegarde) au format courant, étape par étape,
 * sans modifier l'objet reçu. Le résultat doit ensuite être validé.
 */
export function migrate(input: unknown, { requireVersion = false } = {}): MigrationResult {
  if (!isRecord(input)) return { ok: false, error: 'Format de données non reconnu.' };
  const { schemaVersion, ...rest } = input;
  if (schemaVersion === undefined && requireVersion)
    return { ok: false, error: 'Version du format de sauvegarde absente.' };
  const from = schemaVersion === undefined ? 0 : schemaVersion;
  if (typeof from !== 'number' || !Number.isInteger(from) || from < 0)
    return { ok: false, error: 'Version du format de sauvegarde invalide.' };
  if (from > SCHEMA_VERSION)
    return {
      ok: false,
      error: `Données créées par une version plus récente de l’application (format ${from}).`,
    };
  let value: Rec = rest;
  for (let v = from; v < SCHEMA_VERSION; v++) value = steps[v](value);
  return { ok: true, value, from };
}
