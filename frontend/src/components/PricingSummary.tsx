import {
  type BookingPricing,
  type StayFinance,
  commissionTtcRateBp,
} from '@monptisejour/shared/finance';
import { formatEuros, formatPercent } from '@monptisejour/shared/money';

export const nightsLabel = (n: number) => `${n} nuit${n > 1 ? 's' : ''}`;
const money = (cents: number | null) => (cents === null ? '—' : formatEuros(cents));

/**
 * Synthèse financière d'un séjour (V0.2.9.1), commune au formulaire et au détail de la
 * réservation. Les montants viennent du moteur financier (computeStay), jamais recalculés ici.
 */
export function PricingSummary({ p, f }: { p: BookingPricing; f: StayFinance }) {
  const rate = p.commissionRateBp;
  const ttcRate = commissionTtcRateBp(rate, p.commissionVatBp);
  return (
    <table className="pricing-summary">
      <caption>Synthèse du séjour</caption>
      <tbody>
        {p.mode === 'auto' ? (
          <tr>
            <th scope="row">
              {[
                f.weekdayNights && `${nightsLabel(f.weekdayNights)} × ${money(p.weekdayRateCents)}`,
                f.weekendNights && `${nightsLabel(f.weekendNights)} × ${money(p.weekendRateCents)}`,
              ]
                .filter(Boolean)
                .join(' + ') || 'Aucune nuit'}
            </th>
            <td>{money(f.nightsBeforeDiscountCents)}</td>
          </tr>
        ) : (
          <tr>
            <th scope="row">Nuitées ({nightsLabel(f.nights.length)}), montant réel</th>
            <td>{money(f.nightsCents)}</td>
          </tr>
        )}
        {p.mode === 'auto' && (
          <tr>
            <th scope="row">Remise</th>
            <td>{f.discountCents ? '− ' + formatEuros(f.discountCents) : formatEuros(0)}</td>
          </tr>
        )}
        <tr>
          <th scope="row">Ménage</th>
          <td>{money(f.cleaningCents)}</td>
        </tr>
        <tr>
          <th scope="row">Prestations</th>
          <td>{money(f.extrasCents)}</td>
        </tr>
        <tr className="pricing-total">
          <th scope="row">Chiffre d’affaires brut</th>
          <td>{money(f.grossCents)}</td>
        </tr>
        <tr>
          <th scope="row">
            Taxe de séjour
            {p.taxStatus === 'auto'
              ? ' (calculée)'
              : p.taxStatus === 'amount'
                ? ' (montant réel)'
                : ''}
          </th>
          <td>{f.taxCents === null ? 'non renseignée' : formatEuros(f.taxCents)}</td>
        </tr>
        <tr>
          <th scope="row">Total du séjour avec taxe</th>
          <td>{money(f.totalWithTaxCents)}</td>
        </tr>
        {f.commissionTtcActual ? (
          <>
            <tr>
              <th scope="row">Commission TTC (montant réel)</th>
              <td>
                {f.commissionTotalCents === null ? '—' : '− ' + formatEuros(f.commissionTotalCents)}
              </td>
            </tr>
            <tr className="pricing-detail-row">
              <th scope="row">Commission théorique TTC, pour comparaison</th>
              <td>
                {f.commissionTheoreticalCents === null
                  ? '—'
                  : formatEuros(f.commissionTheoreticalCents)}
              </td>
            </tr>
          </>
        ) : (
          <>
            <tr className="pricing-detail-row">
              <th scope="row">
                Commission HT
                {rate != null && p.commissionSource === 'auto' ? ` (${formatPercent(rate)})` : ''}
              </th>
              <td>{money(f.commissionCents)}</td>
            </tr>
            <tr className="pricing-detail-row">
              <th scope="row">
                TVA sur commission
                {p.commissionVatBp !== null && p.commissionVatAmountSource === 'auto'
                  ? ` (${formatPercent(p.commissionVatBp)})`
                  : ''}
              </th>
              <td>
                {f.commissionVatCents === null
                  ? p.commissionVatBp === null
                    ? 'non renseignée'
                    : '—'
                  : formatEuros(f.commissionVatCents)}
              </td>
            </tr>
            <tr>
              <th scope="row">
                Commission TTC
                {ttcRate !== null &&
                p.commissionSource === 'auto' &&
                p.commissionVatAmountSource === 'auto'
                  ? ` (${formatPercent(ttcRate)})`
                  : ''}
              </th>
              <td>
                {f.commissionTotalCents === null ? '—' : '− ' + formatEuros(f.commissionTotalCents)}
              </td>
            </tr>
          </>
        )}
        <tr>
          <th scope="row">Autres frais</th>
          <td>{f.otherFeesCents ? '− ' + formatEuros(f.otherFeesCents) : formatEuros(0)}</td>
        </tr>
        <tr className="pricing-total">
          <th scope="row">Revenu net attendu</th>
          <td>{money(f.netCents)}</td>
        </tr>
        <tr>
          <th scope="row">Encaissement attendu (taxe incluse si collectée par l’hébergeur)</th>
          <td>{money(f.expectedCollectionCents)}</td>
        </tr>
      </tbody>
    </table>
  );
}
