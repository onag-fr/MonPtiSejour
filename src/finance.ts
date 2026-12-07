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
/**
 * Taxe de séjour : non renseignée, nulle (0 €), montant réel connu (A7), ou calculée à partir des
 * règles enregistrées dans la réservation (C4, V0.2.9.3).
 */
export type TaxStatus = 'unknown' | 'none' | 'amount' | 'auto';

/**
 * Règle de taxe de séjour proportionnelle d'une année d'application (C4, C6) : taux communal,
 * majoration départementale et plafond par personne et par nuit (avant majoration). Valeurs
 * locales à vérifier chaque année ; null : non renseigné.
 */
export type TouristTaxRule = {
  year: number;
  communalRateBp: number | null;
  surchargeBp: number | null;
  capCents: number | null;
};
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
  /**
   * Commission réelle TTC communiquée par la plateforme (C3, format 6) : prioritaire sur la
   * commission calculée, conservée pour comparaison ; 0 est une valeur valide.
   */
  commissionTtcCents: number | null;
  commissionTtcSource: AmountSource;
  taxStatus: TaxStatus;
  /** Montant réel de la taxe (statut « amount »). */
  taxCents: number | null;
  taxCollector: TaxCollector | null;
  /** Règles de taxe enregistrées pour le calcul automatique (instantané, A6) ; null : aucune. */
  taxRules: TouristTaxRule[] | null;
  /** Personnes exonérées ; null : enfants et bébés (C5). */
  taxExemptCount: number | null;
}

/** Occupants d'un séjour, pour la taxe de séjour (distincts des règles de capacité). */
export type StayInput = {
  start: string;
  end: string;
  adults?: number;
  children?: number;
  babies?: number;
};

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
  /** Commission HT (calculée ou saisie) ; null si non calculable ou remplacée par le TTC réel. */
  commissionCents: number | null;
  /** TVA sur la commission, arrondie au centime (0,5 vers le haut) ; null : non calculable. */
  commissionVatCents: number | null;
  /** Commission TTC retenue : montant réel TTC s'il est saisi, sinon HT + TVA. */
  commissionTotalCents: number | null;
  /** Commission TTC théorique (HT + TVA), conservée pour comparaison avec le réel (C3). */
  commissionTheoreticalCents: number | null;
  /** Vrai si la commission retenue est le montant réel TTC. */
  commissionTtcActual: boolean;
  otherFeesCents: number;
  /** Revenu net de commissions, TVA sur commission et frais (pas un bénéfice). */
  netCents: number | null;
  taxCents: number | null;
  /** Détail de la taxe calculée (statut « auto ») ; null sinon. */
  taxDetail: TouristTaxResult | null;
  /** Total du séjour taxe comprise, hors frais facturés au voyageur par la plateforme. */
  totalWithTaxCents: number | null;
  /** Montant attendu par l'hébergeur : revenu net, plus la taxe s'il la collecte. */
  expectedCollectionCents: number | null;
  /** Éléments manquants empêchant le calcul du revenu (statut « Non renseigné »). */
  missing: string[];
  warnings: string[];
};

/** Calcule la synthèse financière d'un séjour à partir de sa tarification. */
export function computeStay(stay: StayInput, p: BookingPricing): StayFinance {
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
  // Commission réelle TTC (C3) : prioritaire ; la ventilation HT/TVA n'est pas reconstituée et
  // les éléments du calcul théorique ne sont alors plus exigés.
  const ttcActual = p.commissionTtcSource === 'manual';
  const theoretical: string[] = [];
  let commissionCents: number | null = null;
  if (p.commissionSource === 'manual') commissionCents = p.commissionCents;
  else if (p.commissionRateBp !== null && grossCents !== null)
    commissionCents = percentOf(grossCents, p.commissionRateBp);
  if (commissionCents === null && p.commissionSource === 'manual') theoretical.push('commission');
  if (p.commissionSource === 'auto' && p.commissionRateBp === null)
    theoretical.push('taux de commission');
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
    theoretical.push('TVA sur commission');
  const commissionTheoreticalCents =
    commissionCents === null ? null : commissionCents + (commissionVatCents ?? 0);
  if (ttcActual) {
    if (p.commissionTtcCents === null) missing.push('commission réelle TTC');
  } else missing.push(...theoretical);
  const commissionTotalCents = ttcActual ? p.commissionTtcCents : commissionTheoreticalCents;
  const netCents =
    grossCents === null || commissionTotalCents === null
      ? null
      : grossCents - commissionTotalCents - p.otherFeesCents;
  if (netCents !== null && netCents < 0)
    warnings.push('revenu net négatif : vérifier la commission et les frais');
  // Taxe de séjour calculée (C4) : prix de chaque nuit après remise, hors ménage.
  let taxDetail: TouristTaxResult | null = null;
  if (p.taxStatus === 'auto') {
    const prices =
      nightsCents === null
        ? null
        : allocate(
            nightsCents,
            p.mode === 'auto'
              ? nights.map((n) =>
                  n.weekend ? (p.weekendRateCents ?? 0) : (p.weekdayRateCents ?? 0),
                )
              : nights.map(() => 1),
          );
    taxDetail = touristTax({
      nights: nights.map((n, i) => ({ date: n.date, priceCents: prices?.[i] ?? null })),
      occupants: (stay.adults ?? 0) + (stay.children ?? 0) + (stay.babies ?? 0),
      exempt: p.taxExemptCount ?? (stay.children ?? 0) + (stay.babies ?? 0),
      rules: p.taxRules ?? [],
    });
    if (taxDetail.cents === null)
      warnings.push('taxe de séjour non calculable : ' + taxDetail.reason);
  }
  const taxCents =
    p.taxStatus === 'amount'
      ? p.taxCents
      : p.taxStatus === 'none'
        ? 0
        : p.taxStatus === 'auto'
          ? (taxDetail?.cents ?? null)
          : null;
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
    commissionCents: ttcActual ? null : commissionCents,
    commissionVatCents: ttcActual ? null : commissionVatCents,
    commissionTotalCents,
    commissionTheoreticalCents,
    commissionTtcActual: ttcActual,
    otherFeesCents: p.otherFeesCents,
    netCents,
    taxCents,
    taxDetail,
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
  /** Commission TTC retenue (TVA comprise). */
  commissionCents: number;
  otherFeesCents: number;
  netCents: number;
};

/** Part d'une nuit dans les revenus d'activité (A11). */
export type NightShare = {
  date: string;
  nightsCents: number;
  grossCents: number;
  /** Commission TTC retenue. */
  commissionCents: number;
  otherFeesCents: number;
  netCents: number;
};

/**
 * Répartition d'un séjour nuit par nuit (revenus d'activité, A1/A11). Nuitées réparties selon le
 * prix de chaque nuit (mode automatique) ou à parts égales (mode montants réels) ; ménage,
 * prestations, commission TTC retenue et frais au prorata des nuits ; net par nuit obtenu par
 * différence. Chaque total est conservé au centime près. null si le revenu n'est pas calculable.
 */
export function nightShares(stay: StayInput, p: BookingPricing): NightShare[] | null {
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
  const commission = allocate(f.commissionTotalCents ?? 0, even);
  const fees = allocate(f.otherFeesCents, even);
  return f.nights.map((n, i) => ({
    date: n.date,
    nightsCents: nightly[i],
    grossCents: nightly[i] + fixed[i],
    commissionCents: commission[i],
    otherFeesCents: fees[i],
    netCents: nightly[i] + fixed[i] - commission[i] - fees[i],
  }));
}

/** Répartition d'un séjour par mois, à partir de la répartition par nuit. */
export function monthlyShares(stay: StayInput, p: BookingPricing) {
  const shares = nightShares(stay, p);
  if (!shares) return null;
  const months = new Map<string, MonthShare>();
  for (const n of shares) {
    const month = n.date.slice(0, 7);
    const m = months.get(month) ?? {
      month,
      nights: 0,
      nightsCents: 0,
      grossCents: 0,
      commissionCents: 0,
      otherFeesCents: 0,
      netCents: 0,
    };
    m.nights++;
    m.nightsCents += n.nightsCents;
    m.grossCents += n.grossCents;
    m.commissionCents += n.commissionCents;
    m.otherFeesCents += n.otherFeesCents;
    m.netCents += n.netCents;
    months.set(month, m);
  }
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

export type TouristTaxResult = {
  /** Montant arrondi au centime ; null si non calculable. */
  cents: number | null;
  /** Motif lorsque le calcul est impossible. */
  reason: string;
  occupants: number;
  /** Personnes non exonérées. */
  payers: number;
  /** Nuits plafonnées. */
  cappedNights: number;
};

/**
 * Taxe de séjour proportionnelle (C4, cas Booking du 29 au 31 décembre 2026 : 3,91 €). Pour chaque
 * nuit : prix après remise (hors ménage) / occupants × taux communal, plafonné par personne, puis
 * majoré ; × personnes non exonérées. Calcul exact en entiers (BigInt), sans arrondi
 * intermédiaire ; arrondi final au centime (0,5 vers le haut). Règle de l'année de chaque nuit.
 */
export function touristTax(input: {
  nights: { date: string; priceCents: number | null }[];
  occupants: number;
  exempt: number;
  rules: TouristTaxRule[];
}): TouristTaxResult {
  const { occupants, exempt } = input;
  const payers = occupants - exempt;
  const fail = (reason: string): TouristTaxResult => ({
    cents: null,
    reason,
    occupants,
    payers: Math.max(payers, 0),
    cappedNights: 0,
  });
  if (occupants < 1) return fail('aucun occupant');
  if (exempt < 0 || exempt > occupants) return fail('nombre de personnes exonérées incohérent');
  if (input.nights.some((n) => n.priceCents === null)) return fail('montant des nuitées inconnu');
  const scale = 10_000n;
  // Dénominateur commun : occupants × 10 000 (taux) × 10 000 (majoration).
  const den = BigInt(occupants) * scale * scale;
  let num = 0n;
  let cappedNights = 0;
  for (const n of input.nights) {
    const year = Number(n.date.slice(0, 4));
    const r = input.rules.find((x) => x.year === year);
    if (!r) return fail(`aucune règle pour ${year}`);
    if (r.communalRateBp === null || r.surchargeBp === null || r.capCents === null)
      return fail(`règle ${year} incomplète`);
    // Taxe par personne avant majoration, en centimes × occupants × 10 000.
    const base = BigInt(n.priceCents as number) * BigInt(r.communalRateBp);
    const cap = BigInt(r.capCents) * BigInt(occupants) * scale;
    const perPerson = base > cap ? cap : base;
    if (base > cap) cappedNights++;
    num += perPerson * (scale + BigInt(r.surchargeBp)) * BigInt(payers);
  }
  const cents = Number((2n * num + den) / (2n * den));
  return { cents, reason: '', occupants, payers, cappedNights };
}

/**
 * Taux de commission TTC, uniquement informatif (C1) : 15,5 % HT et 20 % de TVA donnent 18,6 %.
 * Jamais utilisé pour calculer : la commission est arrondie HT, puis la TVA (46,06 € et non 46,05 €).
 */
export const commissionTtcRateBp = (rateBp: number | null, vatBp: number | null) =>
  rateBp === null || vatBp === null ? null : (rateBp * (10_000 + vatBp)) / 10_000;
