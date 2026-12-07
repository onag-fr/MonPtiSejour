/**
 * Moteur financier d'une réservation (V0.2.9.0, REVENUE_SPECIFICATION.md, décisions A1 à A6 dans
 * PROJECT.md). Fonctions pures, indépendantes de React et du stockage. Montants en centimes,
 * taux en points de base. Le chiffre d'affaires exclut la taxe de séjour, qui n'est jamais un
 * revenu.
 */
import { allocate, formatEuros, percentOf } from './money';

/** Origine d'une valeur : calculée à partir des paramètres, ou saisie (décision A5). */
export type AmountSource = 'auto' | 'manual';
/** Mode de saisie (A4) : tarifs appliqués, ou montants réels communiqués par la plateforme. */
export type PricingMode = 'auto' | 'actual';
export type DiscountKind = 'none' | 'percent' | 'amount';
/** Taxe de séjour : non renseignée, nulle (0 €), ou montant connu (A7). */
export type TaxStatus = 'unknown' | 'none' | 'amount';
export type TaxCollector = 'platform' | 'host';

/**
 * Tarification enregistrée dans une réservation : instantané des valeurs utilisées (A6). Les
 * paramètres ultérieurs ne la modifient jamais. Structure plate, sans objet imbriqué, pour une
 * correspondance directe avec une entité Azure Table Storage.
 */
export interface BookingPricing {
  mode: PricingMode;
  /** Tarifs appliqués (mode automatique) ; null : non renseigné. */
  weekdayRateCents: number | null;
  weekdayRateSource: AmountSource;
  weekendRateCents: number | null;
  weekendRateSource: AmountSource;
  /** Montant des nuitées remisées communiqué par la plateforme (mode montants réels). */
  actualNightsCents: number | null;
  /** Remise sur les nuitées (A2), ignorée en mode montants réels : en points de base ou centimes. */
  discountKind: DiscountKind;
  discountValue: number;
  cleaningCents: number | null;
  cleaningSource: AmountSource;
  /** Prestations complémentaires (les options de l'hébergement restent sans prix). */
  extrasCents: number;
  /** Autres frais supportés par l'hébergeur, par exemple frais de paiement (A3). */
  otherFeesCents: number;
  /** Taux de commission appliqué ; null : non renseigné. */
  commissionRateBp: number | null;
  commissionRateSource: AmountSource;
  /** Montant de commission : calculé (taux × chiffre d'affaires) ou saisi (montant réel). */
  commissionCents: number | null;
  commissionSource: AmountSource;
  /** Taux de TVA sur la commission (A14, format 4) ; null : non renseigné. */
  commissionVatBp: number | null;
  commissionVatSource: AmountSource;
  /** Montant réel de la TVA sur commission (B4, format 5), utilisé s'il est saisi. */
  commissionVatCents: number | null;
  commissionVatAmountSource: AmountSource;
  taxStatus: TaxStatus;
  taxCents: number | null;
  taxCollector: TaxCollector | null;
}

export type Night = { date: string; weekend: boolean };

const dayMs = 86400000;
const utc = (d: string) => Date.parse(d + 'T00:00:00Z');

/**
 * Nuits facturables d'un séjour : de la date d'arrivée à la veille du départ. Le jour de début
 * détermine le tarif ; vendredi et samedi sont des nuits de week-end. Calcul sur les dates
 * civiles, indépendant des fuseaux et des changements d'heure.
 */
export function stayNights(start: string, end: string): Night[] {
  const nights: Night[] = [];
  for (let t = utc(start); t < utc(end); t += dayMs) {
    const day = new Date(t).getUTCDay();
    nights.push({ date: new Date(t).toISOString().slice(0, 10), weekend: day === 5 || day === 6 });
  }
  return nights;
}

export type StayFinance = {
  nights: Night[];
  weekdayNights: number;
  weekendNights: number;
  /** Nuitées avant remise (mode automatique). */
  nightsBeforeDiscountCents: number | null;
  discountCents: number;
  /** Montant des nuitées remisées. */
  nightsCents: number | null;
  cleaningCents: number | null;
  extrasCents: number;
  /** Chiffre d'affaires brut : nuitées remisées + ménage + prestations, hors taxe de séjour. */
  grossCents: number | null;
  commissionCents: number | null;
  /** TVA sur la commission, arrondie au centime (0,5 vers le haut) ; null : non calculable. */
  commissionVatCents: number | null;
  otherFeesCents: number;
  /** Revenu net de commissions, TVA sur commission et frais (pas un bénéfice). */
  netCents: number | null;
  taxCents: number | null;
  /** Total du séjour taxe comprise, hors frais facturés au voyageur par la plateforme. */
  totalWithTaxCents: number | null;
  /** Montant attendu par l'hébergeur : revenu net, plus la taxe s'il la collecte. */
  expectedCollectionCents: number | null;
  /** Éléments manquants empêchant le calcul du revenu (statut « Non renseigné »). */
  missing: string[];
  warnings: string[];
};

/** Calcule la synthèse financière d'un séjour à partir de sa tarification. */
export function computeStay(stay: { start: string; end: string }, p: BookingPricing): StayFinance {
  const nights = stayNights(stay.start, stay.end);
  const weekendNights = nights.filter((n) => n.weekend).length;
  const weekdayNights = nights.length - weekendNights;
  const missing: string[] = [];
  const warnings: string[] = [];
  let nightsBeforeDiscountCents: number | null = null;
  let discountCents = 0;
  let nightsCents: number | null = null;
  if (p.mode === 'actual') {
    nightsCents = p.actualNightsCents;
    if (nightsCents === null) missing.push('montant des nuitées');
  } else {
    if (weekdayNights && p.weekdayRateCents === null) missing.push('tarif de nuit en semaine');
    if (weekendNights && p.weekendRateCents === null) missing.push('tarif de nuit en week-end');
    if (!missing.length) {
      nightsBeforeDiscountCents =
        weekdayNights * (p.weekdayRateCents ?? 0) + weekendNights * (p.weekendRateCents ?? 0);
      discountCents =
        p.discountKind === 'percent'
          ? percentOf(nightsBeforeDiscountCents, p.discountValue)
          : p.discountKind === 'amount'
            ? p.discountValue
            : 0;
      if (discountCents > nightsBeforeDiscountCents) {
        warnings.push('remise supérieure au montant des nuitées : ramenée à ce montant');
        discountCents = nightsBeforeDiscountCents;
      }
      nightsCents = nightsBeforeDiscountCents - discountCents;
    }
  }
  if (p.cleaningCents === null) missing.push('frais de ménage');
  const grossCents =
    nightsCents === null || p.cleaningCents === null
      ? null
      : nightsCents + p.cleaningCents + p.extrasCents;
  let commissionCents: number | null = null;
  if (p.commissionSource === 'manual') commissionCents = p.commissionCents;
  else if (p.commissionRateBp !== null && grossCents !== null)
    commissionCents = percentOf(grossCents, p.commissionRateBp);
  if (commissionCents === null && p.commissionSource === 'manual') missing.push('commission');
  if (p.commissionSource === 'auto' && p.commissionRateBp === null)
    missing.push('taux de commission');
  // TVA sur la commission (A14) : taux × commission hors taxe, arrondi au centime. Taux non
  // renseigné : revenu calculé sans TVA, tarification signalée incomplète.
  // Montant réel saisi (B4) : prioritaire sur le calcul, par exemple pour une facture mensuelle.
  const vatManual = p.commissionVatAmountSource === 'manual';
  const commissionVatCents = vatManual
    ? p.commissionVatCents
    : commissionCents === null || p.commissionVatBp === null
      ? null
      : percentOf(commissionCents, p.commissionVatBp);
  if (vatManual ? p.commissionVatCents === null : p.commissionVatBp === null)
    missing.push('TVA sur commission');
  const netCents =
    grossCents === null || commissionCents === null
      ? null
      : grossCents - commissionCents - (commissionVatCents ?? 0) - p.otherFeesCents;
  if (netCents !== null && netCents < 0)
    warnings.push('revenu net négatif : vérifier la commission et les frais');
  const taxCents = p.taxStatus === 'amount' ? p.taxCents : p.taxStatus === 'none' ? 0 : null;
  // Sans taxe connue, ou avec une taxe dont le collecteur est inconnu, les montants « taxe
  // comprise » ne sont pas affichés plutôt que faux ; le revenu n'en dépend pas.
  const taxKnown = taxCents !== null;
  const hostCollects = p.taxCollector === 'host';
  const collectionKnown =
    netCents !== null &&
    (taxCents === 0 || (taxKnown && p.taxCollector !== null) || p.taxCollector === 'platform');
  return {
    nights,
    weekdayNights,
    weekendNights,
    nightsBeforeDiscountCents,
    discountCents,
    nightsCents,
    cleaningCents: p.cleaningCents,
    extrasCents: p.extrasCents,
    grossCents,
    commissionCents,
    commissionVatCents,
    otherFeesCents: p.otherFeesCents,
    netCents,
    taxCents,
    totalWithTaxCents: grossCents === null || !taxKnown ? null : grossCents + (taxCents ?? 0),
    expectedCollectionCents: collectionKnown
      ? (netCents ?? 0) + (hostCollects ? (taxCents ?? 0) : 0)
      : null,
    missing,
    warnings,
  };
}

export type MonthShare = {
  /** Mois civil AAAA-MM. */
  month: string;
  nights: number;
  nightsCents: number;
  grossCents: number;
  commissionCents: number;
  commissionVatCents: number;
  otherFeesCents: number;
  netCents: number;
};

/**
 * Répartition d'un séjour par mois (revenus d'activité, A1/A11). Nuitées réparties selon le prix
 * de chaque nuit (mode automatique) ou à parts égales (mode montants réels) ; ménage, prestations,
 * commission, TVA sur commission et frais au prorata des nuits ; net par nuit obtenu par différence. Chaque total est
 * conservé au centime près. null si la tarification est incomplète.
 */
export function monthlyShares(stay: { start: string; end: string }, p: BookingPricing) {
  const f = computeStay(stay, p);
  if (f.netCents === null || f.nightsCents === null || f.grossCents === null || !f.nights.length)
    return null;
  const weights =
    p.mode === 'auto'
      ? f.nights.map((n) => (n.weekend ? (p.weekendRateCents ?? 0) : (p.weekdayRateCents ?? 0)))
      : f.nights.map(() => 1);
  const even = f.nights.map(() => 1);
  const nightly = allocate(f.nightsCents, weights);
  const fixed = allocate(f.grossCents - f.nightsCents, even);
  const commission = allocate(f.commissionCents ?? 0, even);
  const vat = allocate(f.commissionVatCents ?? 0, even);
  const fees = allocate(f.otherFeesCents, even);
  const months = new Map<string, MonthShare>();
  f.nights.forEach((n, i) => {
    const month = n.date.slice(0, 7);
    const m = months.get(month) ?? {
      month,
      nights: 0,
      nightsCents: 0,
      grossCents: 0,
      commissionCents: 0,
      commissionVatCents: 0,
      otherFeesCents: 0,
      netCents: 0,
    };
    m.nights++;
    m.nightsCents += nightly[i];
    m.grossCents += nightly[i] + fixed[i];
    m.commissionCents += commission[i];
    m.commissionVatCents += vat[i];
    m.otherFeesCents += fees[i];
    m.netCents += nightly[i] + fixed[i] - commission[i] - vat[i] - fees[i];
    months.set(month, m);
  });
  return [...months.values()];
}

/**
 * Versement reçu pour une réservation (V0.2.9.2, décisions A9 et B2). Montant signé : négatif pour
 * un remboursement, avec motif obligatoire. La part de taxe de séjour incluse est de même signe et
 * n'est jamais un revenu. La date réelle détermine le mois d'encaissement.
 */
export interface Payment {
  id: string;
  /** Date réelle du versement (AAAA-MM-JJ). */
  date: string;
  amountCents: number;
  taxCents: number;
  /** Libellé (acompte, solde…) ou motif du remboursement. */
  label: string;
}

/** Statuts financiers (A10), indépendants du statut du séjour. */
export type FinancialStatus = 'unknown' | 'pending' | 'partial' | 'paid' | 'overpaid';
export const FINANCIAL_STATUS_LABELS: Record<FinancialStatus, string> = {
  unknown: 'Non renseigné',
  pending: 'En attente',
  partial: 'Partiellement encaissé',
  paid: 'Encaissé',
  overpaid: 'Trop-perçu',
};

export type PaymentSummary = {
  status: FinancialStatus;
  /** Revenu net attendu ; null si la tarification est absente ou incomplète. */
  expectedCents: number | null;
  /** Encaissé hors taxe : montants moins parts de taxe, remboursements déduits. */
  receivedCents: number;
  /** Part de taxe de séjour reçue. */
  taxReceivedCents: number;
  /** Restant à encaisser (négatif en cas de trop-perçu) ; null si l'attendu est inconnu. */
  remainingCents: number | null;
  /** Écarts à signaler, sans effet sur le statut. */
  warnings: string[];
};

/**
 * Suivi des versements (B3) : l'encaissé hors taxe est comparé au revenu net attendu. Tarification
 * absente ou incomplète : « Non renseigné ». Écart de taxe signalé si l'hébergeur la collecte.
 */
export function paymentSummary(
  stay: { start: string; end: string },
  pricing: BookingPricing | undefined,
  payments: Payment[] = [],
): PaymentSummary {
  const receivedCents = payments.reduce((t, x) => t + x.amountCents - x.taxCents, 0);
  const taxReceivedCents = payments.reduce((t, x) => t + x.taxCents, 0);
  const f = pricing ? computeStay(stay, pricing) : null;
  const expectedCents = f && !f.missing.length ? f.netCents : null;
  const warnings: string[] = [];
  let status: FinancialStatus;
  if (expectedCents === null) status = 'unknown';
  else if (receivedCents === expectedCents) status = 'paid';
  else if (receivedCents > expectedCents) status = 'overpaid';
  else status = receivedCents > 0 ? 'partial' : 'pending';
  if (pricing && f) {
    if (pricing.taxCollector === 'host' && f.taxCents !== null) {
      if ((status === 'paid' || status === 'overpaid') && taxReceivedCents !== f.taxCents)
        warnings.push(
          `taxe de séjour reçue (${formatEuros(taxReceivedCents)}) différente de la taxe attendue (${formatEuros(f.taxCents)})`,
        );
    } else if (pricing.taxCollector === 'platform' && taxReceivedCents !== 0)
      warnings.push('part de taxe reçue alors que la taxe est collectée par la plateforme');
  }
  if (status === 'overpaid') warnings.push('montant encaissé supérieur au revenu net attendu');
  return {
    status,
    expectedCents,
    receivedCents,
    taxReceivedCents,
    remainingCents: expectedCents === null ? null : expectedCents - receivedCents,
    warnings,
  };
}
