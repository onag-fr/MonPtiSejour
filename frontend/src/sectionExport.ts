import { computeStay, FINANCIAL_STATUS_LABELS, paymentSummary } from '@monptisejour/shared/finance';
import { platformName, type Settings } from '@monptisejour/shared/settings';
import {
  type Booking,
  guests,
  nights,
  vehicleLabel,
  labels,
  status,
  fmt,
} from '@monptisejour/shared/domain';
export type SectionData = {
  title: string;
  context?: string;
  headers: string[];
  rows: string[][];
  privateColumns?: number[];
  /** Colonnes exclues du partage (montants financiers, B7). */
  shareExcludedColumns?: number[];
};
/** Montant pour un tableur français (« 1234,50 ») ; vide si inconnu. */
export const amountCell = (cents: number | null) =>
  cents === null ? '' : (cents / 100).toFixed(2).replace('.', ',');
const FINANCE_HEADERS = [
  'CA brut (€)',
  'Commission HT (€)',
  'TVA sur commission (€)',
  'Commission TTC (€)',
  'Taxe de séjour (€)',
  'Revenu net attendu (€)',
];
/** Colonnes du suivi des versements (masquées si le suivi est désactivé, E1). */
const PAYMENT_HEADERS = ['Encaissé hors taxe (€)', 'Restant à encaisser (€)', 'Statut financier'];
function financeCells(r: Booking, trackPayments: boolean): string[] {
  const f = r.pricing ? computeStay(r, r.pricing) : null;
  const p = paymentSummary(r, r.pricing, r.payments);
  return [
    amountCell(f?.grossCents ?? null),
    amountCell(f?.commissionCents ?? null),
    amountCell(f?.commissionVatCents ?? null),
    amountCell(f?.commissionTotalCents ?? null),
    amountCell(f?.taxCents ?? null),
    amountCell(p.expectedCents),
    ...(trackPayments
      ? [
          amountCell(p.receivedCents),
          amountCell(p.remainingCents),
          FINANCIAL_STATUS_LABELS[p.status],
        ]
      : []),
  ];
}
/** Données d'export d'une section ; paramètres de l'hébergement explicites (AUD-09). */
export function bookingData(
  title: string,
  rs: Booking[],
  now: string,
  context: string | undefined,
  detail: boolean,
  s: Settings,
): SectionData {
  const headers = [
    'Voyageur',
    'Plateforme',
    'Statut',
    'Arrivée',
    'Départ',
    'Nuits',
    'Voyageurs',
    'Véhicules',
    ...(detail
      ? [
          'Référence',
          'Accueil',
          'Note',
          ...FINANCE_HEADERS,
          ...(s.trackPayments ? PAYMENT_HEADERS : []),
        ]
      : []),
  ];
  return {
    title,
    context,
    headers,
    rows: rs.map((r) => [
      r.name,
      platformName(r.platform, s),
      labels[status(r, now)],
      `${fmt(r.start, true)} à ${r.arrival}`,
      `${fmt(r.end, true)} à ${r.departure}`,
      String(nights(r)),
      guests(r),
      vehicleLabel(r),
      ...(detail ? [r.reference, r.welcome, r.notes, ...financeCells(r, s.trackPayments)] : []),
    ]),
    privateColumns: detail ? [8, 10] : [],
    shareExcludedColumns: detail ? headers.slice(11).map((_, i) => 11 + i) : [],
  };
}
/**
 * CSV UTF-8 avec BOM, séparateur point-virgule, protection contre l'injection de formules.
 * Colonnes privées (référence, notes) incluses ou non selon `includePrivate` (AUD-17).
 */
export function csv(data: SectionData, includePrivate: boolean) {
  const keep = (_: string, i: number) => includePrivate || !data.privateColumns?.includes(i);
  // Un nombre seul (« -30,00 ») ne peut pas être une formule : pas de préfixe (montants négatifs).
  const cell = (s: string) =>
    '"' +
    (/^-?\d+(,\d+)?$/.test(s) || !/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(s) ? s : "'" + s).replace(
      /"/g,
      '""',
    ) +
    '"';
  return (
    '\uFEFF' +
    [data.headers, ...data.rows].map((r) => r.filter(keep).map(cell).join(';')).join('\r\n')
  );
}
export function shareText(data: SectionData, includePrivate: boolean, s: Settings) {
  return [
    s.propertyName,
    data.title,
    data.context || '',
    ...data.rows.map((r) =>
      data.headers
        .map((h, i) =>
          (!includePrivate && data.privateColumns?.includes(i)) ||
          data.shareExcludedColumns?.includes(i)
            ? ''
            : `${h} : ${r[i] || '—'}`,
        )
        .filter(Boolean)
        .join('\n'),
    ),
    ...(!data.rows.length ? ['Aucune information à afficher.'] : []),
  ]
    .filter(Boolean)
    .join('\n\n');
}
