/**
 * Données d'export des sections Revenus (V0.2.9.4, R8) : CSV, impression et partage, comme les
 * autres sections. Aucune donnée personnelle (ni nom ni référence) ; période, mode et plateforme
 * indiqués ; montants au format des tableurs français.
 */
import { amountCell, type SectionData } from './sectionExport';
import type {
  AllTimeSummary,
  Amounts,
  PlatformRow,
  RevenueMode,
} from '@monptisejour/shared/revenue';
import { monthlyAverage, total } from '@monptisejour/shared/revenue';

export const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
/** Abréviations des mois pour l'axe des graphiques. */
export const SHORT_MONTHS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
export const MODE_LABELS: Record<RevenueMode, string> = {
  activity: 'Revenus nets d’activité',
  collections: 'Encaissements',
};
const MODE_RULES: Record<RevenueMode, string> = {
  activity: 'revenu net des nuits, chaque nuit affectée à son mois',
  collections: 'versements à leur date réelle, hors taxe de séjour, remboursements déduits',
};

/** Contexte affiché à l'impression et dans le partage : période, plateforme et mode. */
export function revenueContext(period: string, platformLabel: string, mode?: RevenueMode) {
  return [period, platformLabel, mode ? `${MODE_LABELS[mode]} (${MODE_RULES[mode]})` : '']
    .filter(Boolean)
    .join(' · ');
}

/** Part en pourcentage, une décimale (« 50,2 ») ; vide si le total n'est pas positif. */
export function shareCell(cents: number, totalCents: number) {
  return totalCents > 0
    ? (Math.round((cents * 1000) / totalCents) / 10).toFixed(1).replace('.', ',')
    : '';
}

/** Revenus mensuels du mode choisi, avec total et moyenne mensuelle (total ÷ 12). */
export function monthlyData(
  title: string,
  context: string,
  year: number,
  values: number[],
): SectionData {
  const sum = total(values);
  return {
    title,
    context,
    headers: ['Mois', 'Montant (€)'],
    rows: [
      ...values.map((v, i) => [`${MONTHS[i]} ${year}`, amountCell(v)]),
      ['Total', amountCell(sum)],
      ['Moyenne mensuelle (total ÷ 12)', amountCell(monthlyAverage(sum))],
    ],
  };
}

/** Détail mensuel : activité (CA brut, commissions TTC, frais, revenu net) et encaissements. */
export function detailMonthlyData(
  title: string,
  context: string,
  year: number,
  activity: Amounts[],
  /** Encaissements par mois ; absents si le suivi des versements est désactivé (E1). */
  collections?: number[],
): SectionData {
  const row = (label: string, a: Amounts, c: number) => [
    label,
    amountCell(a.grossCents),
    amountCell(a.commissionCents),
    amountCell(a.otherFeesCents),
    amountCell(a.netCents),
    ...(collections ? [amountCell(c)] : []),
  ];
  const sum = activity.reduce(
    (t, a) => ({
      grossCents: t.grossCents + a.grossCents,
      commissionCents: t.commissionCents + a.commissionCents,
      otherFeesCents: t.otherFeesCents + a.otherFeesCents,
      netCents: t.netCents + a.netCents,
    }),
    { grossCents: 0, commissionCents: 0, otherFeesCents: 0, netCents: 0 },
  );
  return {
    title,
    context,
    headers: [
      'Mois',
      'CA brut (€)',
      'Commissions TTC (€)',
      'Autres frais (€)',
      'Revenu net (€)',
      ...(collections ? ['Encaissé hors taxe (€)'] : []),
    ],
    rows: [
      ...activity.map((a, i) => row(`${MONTHS[i]} ${year}`, a, collections?.[i] ?? 0)),
      row('Total', sum, collections ? total(collections) : 0),
    ],
  };
}

/** Répartition par plateforme : montant et part. */
export function platformData(
  title: string,
  context: string,
  rows: { name: string; cents: number }[],
): SectionData {
  const positive = rows.reduce((t, x) => t + Math.max(x.cents, 0), 0);
  return {
    title,
    context,
    headers: ['Plateforme', 'Montant (€)', 'Part (%)'],
    rows: rows.map((x) => [
      x.name,
      amountCell(x.cents),
      x.cents > 0 ? shareCell(x.cents, positive) : '',
    ]),
  };
}

/** Total des revenus toutes années : réalisé, futur (prévisions) et total. */
export function allTimeData(
  title: string,
  context: string,
  s: AllTimeSummary,
  /** Lignes d'encaissement affichées si le suivi des versements est activé (E1). */
  trackPayments = true,
): SectionData {
  const line = (label: string, k: keyof Amounts) => [
    label,
    amountCell(s.realized[k]),
    amountCell(s.future[k]),
    amountCell(s.realized[k] + s.future[k]),
  ];
  return {
    title,
    context,
    headers: ['Montant', 'Réalisé (€)', 'Futur, prévision (€)', 'Total (€)'],
    rows: [
      line('CA brut', 'grossCents'),
      line('Commissions TTC', 'commissionCents'),
      line('Autres frais', 'otherFeesCents'),
      line('Revenu net', 'netCents'),
      ...(trackPayments
        ? [
            ['Encaissé hors taxe', '', '', amountCell(s.receivedCents)],
            ['Restant à encaisser', '', '', amountCell(s.remainingCents)],
            ['Trop-perçus', '', '', amountCell(s.overpaidCents)],
          ]
        : []),
    ],
  };
}

/** Évolution annuelle : réalisé, prévision et total par année. */
export function annualData(
  title: string,
  context: string,
  rows: { year: number; realizedCents: number; futureCents: number }[],
): SectionData {
  return {
    title,
    context,
    headers: ['Année', 'Réalisé (€)', 'Prévision (€)', 'Total (€)'],
    rows: rows.map((r) => [
      String(r.year),
      amountCell(r.realizedCents),
      amountCell(r.futureCents),
      amountCell(r.realizedCents + r.futureCents),
    ]),
  };
}

const decimal = (x: number, digits = 1) =>
  x.toFixed(digits).replace('.', ',').replace('-0,0', '0,0');
/** Taux affiché avec une décimale (« 50,0 % »). */
export const percentText = (fraction: number) => decimal(fraction * 100) + '\u00a0%';
/** Évolution relative signée (« +12,8 % ») ; « — » si incalculable (I2). */
export const changeText = (change: number | null) =>
  change === null ? '—' : (change > 0 ? '+' : '') + decimal(change * 100) + '\u00a0%';
/** Écart de taux en points (« +4,1 pts »). */
export const pointsText = (diff: number) =>
  (diff > 0 ? '+' : '') + decimal(diff * 100) + '\u00a0pts';

export type IndicatorRow = {
  label: string;
  /** Montant en centimes ou taux (0 à 1) selon le type. */
  kind: 'cents' | 'rate' | 'count';
  current: number | null;
  previous?: number | null;
  /** Évolution : relative (montants) ou en points (taux) ; null : non comparée ou incalculable. */
  change?: number | null;
};

/** Indicateurs de l'année et de l'année précédente (I7) ; évolution en % ou en points. */
export function indicatorsData(
  title: string,
  context: string,
  year: number,
  rows: IndicatorRow[],
): SectionData {
  const cell = (r: IndicatorRow, v: number | null | undefined) =>
    v == null
      ? ''
      : r.kind === 'cents'
        ? amountCell(v)
        : r.kind === 'rate'
          ? decimal(v * 100)
          : String(v);
  return {
    title,
    context,
    headers: ['Indicateur', String(year), String(year - 1), 'Évolution (% ou points)'],
    rows: rows.map((r) => [
      r.label,
      cell(r, r.current),
      cell(r, r.previous),
      r.change == null ? '' : decimal(r.change * 100),
    ]),
  };
}

/** Comparaison des plateformes (I5, I7) avec ligne Total. */
export function comparisonData(
  title: string,
  context: string,
  rows: (PlatformRow & { name: string })[],
  total: PlatformRow,
): SectionData {
  const line = (name: string, r: PlatformRow) => [
    name,
    String(r.stays),
    String(r.nights),
    amountCell(r.grossCents),
    amountCell(r.commissionCents),
    amountCell(r.netCents),
    amountCell(r.netPerStayCents),
    amountCell(r.netPerNightCents),
  ];
  return {
    title,
    context,
    headers: [
      'Plateforme',
      'Réservations',
      'Nuits',
      'CA brut (€)',
      'Commissions TTC (€)',
      'Revenu net (€)',
      'Revenu net par séjour (€)',
      'Revenu net par nuit (€)',
    ],
    rows: [...rows.map((r) => line(r.name, r)), line('Total', total)],
  };
}
