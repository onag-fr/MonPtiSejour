import type { Booking } from '../domain';
import { platformName, type Settings } from '../settings';
import {
  type BookingPricing,
  type DiscountKind,
  type TaxCollector,
  type TaxStatus,
  computeStay,
} from '../finance';
import { formatEuros, formatPercent } from '../money';
import {
  defaultBookingPricing,
  hasManualValues,
  reapplyCurrentRates,
  settingsValue,
  type ReviewField,
} from '../pricingForm';
import { AmountInput } from './AmountInput';
import { InfoPanel } from './InfoPanel';

type Mode = 'auto' | 'actual' | 'none';
const nightsLabel = (n: number) => `${n} nuit${n > 1 ? 's' : ''}`;
const money = (cents: number | null) => (cents === null ? '—' : formatEuros(cents));

/**
 * Section « Tarification » du formulaire de réservation (V0.2.9.1, maquette validée) : trois
 * modes (calcul automatique, montants réels, non renseignée), valeurs calculées ou saisies,
 * synthèse du séjour. Tous les calculs viennent du moteur financier (finance.ts).
 */
export function PricingPanel({
  r,
  set,
  settings,
  today,
  review,
}: {
  r: Booking;
  set: (next: Booking) => void;
  settings: Settings;
  /** Date du jour de l'hébergement (séjour passé : tarifs actuels à titre indicatif). */
  today: string;
  /** Montants saisis à vérifier après un changement de dates ou de plateforme. */
  review: ReviewField[];
}) {
  const p = r.pricing;
  const mode: Mode = p ? p.mode : 'none';
  const update = (patch: Partial<BookingPricing>) =>
    p && set({ ...r, pricing: { ...p, ...patch } });
  const setMode = (m: Mode) => {
    if (m === 'none') {
      if (p && !confirm('Retirer la tarification de cette réservation ?')) return;
      const { pricing: _removed, ...rest } = r;
      set(rest);
    } else
      set({ ...r, pricing: { ...(p ?? defaultBookingPricing(settings, r.platform)), mode: m } });
  };
  /** Champ en euros avec retour aux paramètres lorsqu'il a été saisi. */
  const rateField = (
    label: string,
    field: 'weekdayRateCents' | 'weekendRateCents' | 'cleaningCents',
    source: 'weekdayRateSource' | 'weekendRateSource' | 'cleaningSource',
    nights?: number,
  ) =>
    p && (
      <div className="pricing-field">
        <label className="field">
          {nights === undefined ? label : `${label} (${nightsLabel(nights)})`}
          <AmountInput
            kind="euros"
            label={label + ' (€)'}
            value={p[field]}
            onChange={(v) => update({ [field]: v, [source]: 'manual' })}
          />
        </label>
        {p[source] === 'manual' && (
          <button
            type="button"
            className="pricing-reset"
            onClick={() =>
              update({ [field]: settingsValue(field, settings, r.platform), [source]: 'auto' })
            }
          >
            ↺ Revenir aux paramètres
          </button>
        )}
      </div>
    );
  const f = p ? computeStay(r, p) : null;
  const rate = p?.commissionRateBp;
  return (
    <InfoPanel level={2} title="Tarification" icon="pricing">
      <label className="field">
        Mode de saisie
        <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
          <option value="auto">Calcul automatique</option>
          <option value="actual">Montants réels de la plateforme</option>
          <option value="none">Non renseignée</option>
        </select>
      </label>
      {!p && (
        <>
          <p className="muted">
            Aucune tarification : la réservation aura le statut financier « Non renseigné ».
          </p>
          <button type="button" onClick={() => setMode('auto')}>
            Renseigner la tarification
          </button>
        </>
      )}
      {p && f && (
        <>
          {r.start < today && (
            <p className="notice">
              Séjour passé : les tarifs actuels sont proposés à titre indicatif. Vérifiez-les ou
              saisissez les montants réels.
            </p>
          )}
          {!!review.length && (
            <p className="notice" role="status">
              Montants saisis à vérifier après la modification du séjour : {review.join(', ')}.
            </p>
          )}
          <div className="grid">
            {mode === 'auto' ? (
              <>
                {rateField(
                  'Nuit en semaine',
                  'weekdayRateCents',
                  'weekdayRateSource',
                  f.weekdayNights,
                )}
                {rateField(
                  'Nuit en week-end',
                  'weekendRateCents',
                  'weekendRateSource',
                  f.weekendNights,
                )}
                <label className="field">
                  Remise
                  <select
                    value={p.discountKind}
                    onChange={(e) =>
                      update({ discountKind: e.target.value as DiscountKind, discountValue: 0 })
                    }
                  >
                    <option value="none">Aucune</option>
                    <option value="percent">En pourcentage</option>
                    <option value="amount">En euros</option>
                  </select>
                </label>
                {p.discountKind !== 'none' && (
                  <label className="field">
                    {p.discountKind === 'percent' ? 'Remise (%)' : 'Remise (€)'}
                    <AmountInput
                      key={p.discountKind}
                      kind={p.discountKind === 'percent' ? 'percent' : 'euros'}
                      label={p.discountKind === 'percent' ? 'Remise (%)' : 'Remise (€)'}
                      value={p.discountValue}
                      onChange={(v) => update({ discountValue: v ?? 0 })}
                    />
                  </label>
                )}
              </>
            ) : (
              <label className="field">
                Montant des nuitées, remise incluse
                <AmountInput
                  kind="euros"
                  label="Montant des nuitées, remise incluse (€)"
                  value={p.actualNightsCents}
                  onChange={(v) => update({ actualNightsCents: v })}
                />
              </label>
            )}
            {rateField('Frais de ménage', 'cleaningCents', 'cleaningSource')}
            <label className="field">
              Prestations complémentaires
              <AmountInput
                kind="euros"
                label="Prestations complémentaires (€)"
                value={p.extrasCents}
                onChange={(v) => update({ extrasCents: v ?? 0 })}
              />
            </label>
            <label className="field">
              Autres frais (paiement…)
              <AmountInput
                kind="euros"
                label="Autres frais (€)"
                value={p.otherFeesCents}
                onChange={(v) => update({ otherFeesCents: v ?? 0 })}
              />
            </label>
          </div>
          <p className="pricing-commission">
            Commission :{' '}
            {rate == null
              ? r.platform
                ? `taux non renseigné pour ${platformName(r.platform, settings)}`
                : 'selon la plateforme'
              : `${formatPercent(rate)}${r.platform ? ` (${platformName(r.platform, settings)})` : ''}`}
            {p.commissionSource === 'auto' &&
              f.commissionCents !== null &&
              ` → ${formatEuros(f.commissionCents)}`}
          </p>
          <label className="pricing-check">
            <input
              type="checkbox"
              checked={p.commissionSource === 'manual'}
              onChange={(e) =>
                update(
                  e.target.checked
                    ? { commissionSource: 'manual', commissionCents: f.commissionCents }
                    : { commissionSource: 'auto', commissionCents: null },
                )
              }
            />{' '}
            Saisir le montant réel de la commission
          </label>
          {p.commissionSource === 'manual' && (
            <label className="field">
              Commission réelle
              <AmountInput
                kind="euros"
                label="Commission réelle (€)"
                value={p.commissionCents}
                onChange={(v) => update({ commissionCents: v })}
              />
            </label>
          )}
          <div className="grid">
            <label className="field">
              Taxe de séjour
              <select
                value={p.taxStatus}
                onChange={(e) => {
                  const taxStatus = e.target.value as TaxStatus;
                  update({ taxStatus, taxCents: taxStatus === 'amount' ? p.taxCents : null });
                }}
              >
                <option value="unknown">Non renseignée</option>
                <option value="none">Aucune (0 €)</option>
                <option value="amount">Montant</option>
              </select>
            </label>
            {p.taxStatus === 'amount' && (
              <label className="field">
                Montant de la taxe
                <AmountInput
                  kind="euros"
                  label="Montant de la taxe de séjour (€)"
                  value={p.taxCents}
                  onChange={(v) => update({ taxCents: v })}
                />
              </label>
            )}
            <label className="field">
              Taxe collectée par
              <select
                value={p.taxCollector ?? ''}
                onChange={(e) =>
                  update({ taxCollector: (e.target.value || null) as TaxCollector | null })
                }
              >
                <option value="">Non renseigné</option>
                <option value="platform">Plateforme</option>
                <option value="host">Hébergeur</option>
              </select>
            </label>
          </div>
          <table className="pricing-summary">
            <caption>Synthèse du séjour</caption>
            <tbody>
              {mode === 'auto' ? (
                <tr>
                  <th scope="row">
                    {[
                      f.weekdayNights &&
                        `${nightsLabel(f.weekdayNights)} × ${money(p.weekdayRateCents)}`,
                      f.weekendNights &&
                        `${nightsLabel(f.weekendNights)} × ${money(p.weekendRateCents)}`,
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
              {mode === 'auto' && (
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
                <th scope="row">Taxe de séjour</th>
                <td>{f.taxCents === null ? 'non renseignée' : formatEuros(f.taxCents)}</td>
              </tr>
              <tr>
                <th scope="row">Total du séjour avec taxe</th>
                <td>{money(f.totalWithTaxCents)}</td>
              </tr>
              <tr>
                <th scope="row">
                  Commission
                  {rate != null && p.commissionSource === 'auto' ? ` (${formatPercent(rate)})` : ''}
                </th>
                <td>{f.commissionCents === null ? '—' : '− ' + formatEuros(f.commissionCents)}</td>
              </tr>
              <tr>
                <th scope="row">Autres frais</th>
                <td>{f.otherFeesCents ? '− ' + formatEuros(f.otherFeesCents) : formatEuros(0)}</td>
              </tr>
              <tr className="pricing-total">
                <th scope="row">Revenu net attendu</th>
                <td>{money(f.netCents)}</td>
              </tr>
              <tr>
                <th scope="row">
                  Encaissement attendu (taxe incluse si collectée par l’hébergeur)
                </th>
                <td>{money(f.expectedCollectionCents)}</td>
              </tr>
            </tbody>
          </table>
          {!!f.missing.length && (
            <p className="muted" role="status">
              Tarification incomplète : {f.missing.join(', ')}. La réservation peut être enregistrée
              ; son statut financier sera « Non renseigné ».
            </p>
          )}
          {f.warnings.map((w) => (
            <p key={w} className="notice">
              {w.charAt(0).toUpperCase() + w.slice(1)}.
            </p>
          ))}
          <button
            type="button"
            onClick={() => {
              if (
                hasManualValues(p) &&
                !confirm('Remplacer les montants saisis par les tarifs actuels des paramètres ?')
              )
                return;
              set({ ...r, pricing: reapplyCurrentRates(p, settings, r.platform) });
            }}
          >
            Réappliquer les tarifs actuels
          </button>
        </>
      )}
    </InfoPanel>
  );
}
