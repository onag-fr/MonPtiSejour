/**
 * Règles du formulaire de tarification (V0.2.9.1, maquette validée, décisions A4 à A6). Fonctions
 * pures, testées sans interface : pré-remplissage, changements de dates ou de plateforme,
 * réapplication des tarifs actuels.
 */
import type { BookingPricing } from './finance';
import type { PlatformConfig, Settings } from './settings';

const platformOf = (s: Settings, id: string): PlatformConfig | undefined =>
  s.platforms.find((p) => p.id === id);

/** Tarification pré-remplie à partir des paramètres et de la plateforme (instantané, A6). */
export function defaultBookingPricing(s: Settings, platformId: string): BookingPricing {
  const p = platformOf(s, platformId);
  return {
    mode: 'auto',
    weekdayRateCents: s.pricing.weekdayNightCents,
    weekdayRateSource: 'auto',
    weekendRateCents: s.pricing.weekendNightCents,
    weekendRateSource: 'auto',
    actualNightsCents: null,
    discountKind: 'none',
    discountValue: 0,
    cleaningCents: s.pricing.cleaningCents,
    cleaningSource: 'auto',
    extrasCents: 0,
    otherFeesCents: 0,
    commissionRateBp: p ? p.commissionRateBp : null,
    commissionRateSource: 'auto',
    commissionCents: null,
    commissionSource: 'auto',
    commissionVatBp: p ? p.commissionVatBp : null,
    commissionVatSource: 'auto',
    commissionVatCents: null,
    commissionVatAmountSource: 'auto',
    commissionTtcCents: null,
    commissionTtcSource: 'auto',
    // Taxe calculée dès qu'une règle existe, avec instantané des règles (A6, C4).
    taxStatus: s.touristTaxRules.length ? 'auto' : 'unknown',
    taxCents: null,
    taxCollector: p ? p.taxCollector : null,
    taxRules: s.touristTaxRules.length ? structuredClone(s.touristTaxRules) : null,
    taxExemptCount: null,
  };
}

/** Libellés des montants saisis à vérifier après un changement de dates ou de plateforme. */
export type ReviewField =
  | 'tarifs des nuits'
  | 'montant des nuitées'
  | 'commission'
  | 'TVA sur commission'
  | 'taxe de séjour';

/**
 * Adapte la tarification à un changement de plateforme ou de dates (A5) : les valeurs calculées
 * suivent (taux et collecteur de la nouvelle plateforme) ; les montants saisis sont conservés et
 * signalés à vérifier. Les tarifs de nuit gardent l'instantané : seules les nuits sont recomptées.
 */
export function syncPricing(
  pricing: BookingPricing,
  change: { platformFrom: string; platformTo: string; datesChanged: boolean },
  s: Settings,
): { pricing: BookingPricing; review: ReviewField[] } {
  const review: ReviewField[] = [];
  let next = pricing;
  if (change.platformFrom !== change.platformTo) {
    const from = platformOf(s, change.platformFrom);
    const to = platformOf(s, change.platformTo);
    next = { ...next };
    if (next.commissionRateSource === 'auto')
      next.commissionRateBp = to ? to.commissionRateBp : null;
    if (next.commissionSource === 'manual' || next.commissionTtcSource === 'manual')
      review.push('commission');
    if (next.commissionVatSource === 'auto') next.commissionVatBp = to ? to.commissionVatBp : null;
    else review.push('TVA sur commission');
    // Collecteur : suit la plateforme s'il n'avait pas été modifié.
    if (next.taxCollector === (from ? from.taxCollector : null))
      next.taxCollector = to ? to.taxCollector : null;
    else review.push('taxe de séjour');
  }
  if (change.datesChanged) {
    if (next.mode === 'actual' && next.actualNightsCents !== null)
      review.push('montant des nuitées');
    if (
      next.mode === 'auto' &&
      (next.weekdayRateSource === 'manual' || next.weekendRateSource === 'manual')
    )
      review.push('tarifs des nuits');
    if (
      (next.commissionSource === 'manual' || next.commissionTtcSource === 'manual') &&
      !review.includes('commission')
    )
      review.push('commission');
    if (next.commissionVatAmountSource === 'manual' && !review.includes('TVA sur commission'))
      review.push('TVA sur commission');
    if (next.taxStatus === 'amount' && !review.includes('taxe de séjour'))
      review.push('taxe de séjour');
  }
  return { pricing: next, review };
}

/** Indique si des montants ont été saisis manuellement (confirmation avant réapplication). */
export const hasManualValues = (p: BookingPricing) =>
  [
    p.weekdayRateSource,
    p.weekendRateSource,
    p.cleaningSource,
    p.commissionRateSource,
    p.commissionSource,
    p.commissionVatSource,
    p.commissionVatAmountSource,
    p.commissionTtcSource,
  ].includes('manual');

/**
 * Réapplique les tarifs actuels : toutes les valeurs reviennent aux paramètres et à la plateforme
 * (origine « calculée »). Mode, remise, prestations, autres frais et taxe saisis sont conservés.
 */
export function reapplyCurrentRates(
  pricing: BookingPricing,
  s: Settings,
  platformId: string,
): BookingPricing {
  const d = defaultBookingPricing(s, platformId);
  return {
    ...pricing,
    weekdayRateCents: d.weekdayRateCents,
    weekdayRateSource: 'auto',
    weekendRateCents: d.weekendRateCents,
    weekendRateSource: 'auto',
    cleaningCents: d.cleaningCents,
    cleaningSource: 'auto',
    commissionRateBp: d.commissionRateBp,
    commissionRateSource: 'auto',
    commissionCents: null,
    commissionSource: 'auto',
    commissionVatBp: d.commissionVatBp,
    commissionVatSource: 'auto',
    commissionVatCents: null,
    commissionVatAmountSource: 'auto',
    commissionTtcCents: null,
    commissionTtcSource: 'auto',
    // Taxe calculée : règles actuelles des paramètres.
    taxRules: pricing.taxStatus === 'auto' ? d.taxRules : pricing.taxRules,
  };
}

/** Valeur des paramètres correspondant à un champ, pour le retour individuel « ↺ ». */
export function settingsValue(
  field:
    | 'weekdayRateCents'
    | 'weekendRateCents'
    | 'cleaningCents'
    | 'commissionRateBp'
    | 'commissionVatBp',
  s: Settings,
  platformId: string,
): number | null {
  const d = defaultBookingPricing(s, platformId);
  return d[field];
}
