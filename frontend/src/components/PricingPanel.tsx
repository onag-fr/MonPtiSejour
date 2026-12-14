import type { Booking } from '@monptisejour/shared/domain';
import { platformName, type Settings } from '@monptisejour/shared/settings';
import {
  type BookingPricing,
  type DiscountKind,
  type TaxCollector,
  type TaxStatus,
  commissionTtcRateBp,
  computeStay,
} from '@monptisejour/shared/finance';
import { formatEuros, formatPercent } from '@monptisejour/shared/money';
import {
  defaultBookingPricing,
  hasManualValues,
  reapplyCurrentRates,
  settingsValue,
  type ReviewField,
} from '@monptisejour/shared/pricingForm';
import { AmountInput } from './AmountInput';
import { nightsLabel, PricingSummary } from './PricingSummary';
import { InfoPanel } from './InfoPanel';

type Mode = 'auto' | 'actual' | 'none';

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
  /** Montant (€) ou taux (%) avec retour aux paramètres lorsqu'il a été saisi. */
  const rateField = (
    label: string,
    field: 'weekdayRateCents' | 'weekendRateCents' | 'cleaningCents' | 'commissionVatBp',
    source: 'weekdayRateSource' | 'weekendRateSource' | 'cleaningSource' | 'commissionVatSource',
    nights?: number,
  ) =>
    p && (
      <div className="pricing-field">
        <label className="field">
          {nights === undefined ? label : `${label} (${nightsLabel(nights)})`}
          <AmountInput
            kind={field === 'commissionVatBp' ? 'percent' : 'euros'}
            label={label + (field === 'commissionVatBp' ? ' (%)' : ' (€)')}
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
  const ttcRate = p ? commissionTtcRateBp(p.commissionRateBp, p.commissionVatBp) : null;
  const occupants = r.adults + r.children + r.babies;
  const defaultExempt = r.children + r.babies;
  const years = new Set(f?.nights.map((n) => Number(n.date.slice(0, 4))));
  const usedRules = (p?.taxRules ?? []).filter((x) => years.has(x.year));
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
              ` → ${formatEuros(f.commissionCents)} HT`}
            {ttcRate !== null && ` · ${formatPercent(ttcRate)} TTC (information)`}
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
            {rateField('TVA sur la commission', 'commissionVatBp', 'commissionVatSource')}
          </div>
          <label className="pricing-check">
            <input
              type="checkbox"
              checked={p.commissionVatAmountSource === 'manual'}
              onChange={(e) =>
                update(
                  e.target.checked
                    ? {
                        commissionVatAmountSource: 'manual',
                        commissionVatCents: f.commissionVatCents,
                      }
                    : { commissionVatAmountSource: 'auto', commissionVatCents: null },
                )
              }
            />{' '}
            Saisir le montant réel de la TVA sur commission
          </label>
          {p.commissionVatAmountSource === 'manual' && (
            <label className="field">
              TVA réelle sur commission
              <AmountInput
                kind="euros"
                label="TVA réelle sur commission (€)"
                value={p.commissionVatCents}
                onChange={(v) => update({ commissionVatCents: v })}
              />
            </label>
          )}
          <label className="pricing-check">
            <input
              type="checkbox"
              checked={p.commissionTtcSource === 'manual'}
              onChange={(e) =>
                update(
                  e.target.checked
                    ? { commissionTtcSource: 'manual', commissionTtcCents: f.commissionTotalCents }
                    : { commissionTtcSource: 'auto', commissionTtcCents: null },
                )
              }
            />{' '}
            Saisir la commission réelle TTC (montant indiqué par la plateforme)
          </label>
          {p.commissionTtcSource === 'manual' && (
            <>
              <label className="field">
                Commission réelle TTC
                <AmountInput
                  kind="euros"
                  label="Commission réelle TTC (€)"
                  value={p.commissionTtcCents}
                  onChange={(v) => update({ commissionTtcCents: v })}
                />
              </label>
              {f.commissionTheoreticalCents !== null && f.commissionTotalCents !== null && (
                <p className="muted">
                  Commission théorique TTC : {formatEuros(f.commissionTheoreticalCents)} · écart :{' '}
                  {formatEuros(f.commissionTotalCents - f.commissionTheoreticalCents)}
                </p>
              )}
            </>
          )}
          <div className="grid">
            <label className="field">
              Taxe de séjour
              <select
                value={p.taxStatus}
                onChange={(e) => {
                  const taxStatus = e.target.value as TaxStatus;
                  update({
                    taxStatus,
                    taxCents: taxStatus === 'amount' ? p.taxCents : null,
                    // Calcul : instantané des règles actuelles s'il n'en existe pas (A6, C4).
                    taxRules:
                      taxStatus === 'auto' && !p.taxRules && settings.touristTaxRules.length
                        ? structuredClone(settings.touristTaxRules)
                        : p.taxRules,
                  });
                }}
              >
                <option value="auto">Calculée</option>
                <option value="amount">Montant réel</option>
                <option value="none">Aucune (0 €)</option>
                <option value="unknown">Non renseignée</option>
              </select>
            </label>
            {p.taxStatus === 'auto' && (
              <label className="field">
                Personnes exonérées
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={occupants}
                  value={p.taxExemptCount ?? ''}
                  placeholder={`${defaultExempt} (enfants et bébés)`}
                  onChange={(e) =>
                    update({
                      taxExemptCount: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                />
              </label>
            )}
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
          {p.taxStatus === 'auto' && f.taxDetail && f.taxDetail.cents !== null && (
            <p className="muted">
              Taxe calculée pour {f.taxDetail.payers} personne{f.taxDetail.payers > 1 ? 's' : ''}{' '}
              sur {f.taxDetail.occupants} occupant{f.taxDetail.occupants > 1 ? 's' : ''}
              {usedRules.map(
                (x) =>
                  ` · ${x.year} : ${formatPercent(x.communalRateBp ?? 0)} majoré de ${formatPercent(x.surchargeBp ?? 0)}, plafond ${formatEuros(x.capCents ?? 0)} par personne et par nuit`,
              )}
              {f.taxDetail.cappedNights
                ? ` · plafond appliqué sur ${f.taxDetail.cappedNights} nuit${f.taxDetail.cappedNights > 1 ? 's' : ''}`
                : ''}
              .
            </p>
          )}
          <PricingSummary p={p} f={f} />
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
