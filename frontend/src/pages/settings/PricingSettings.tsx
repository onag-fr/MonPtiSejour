import { CalendarDays, Moon, Percent, Receipt, Sparkles, Trash2 } from 'lucide-react';
import {
  commissionTtcRateBp,
  type TaxCollector,
  type TouristTaxRule,
} from '@monptisejour/shared/finance';
import { formatEuros, formatPercent } from '@monptisejour/shared/money';
import type { PricingDefaults } from '@monptisejour/shared/settings';
import { AmountInput } from '../../components/AmountInput';
import { InfoPanel } from '../../components/InfoPanel';
import { SettingsField } from '../../components/SettingsField';
import type { RubricProps } from './types';

/**
 * Rubrique « Tarification » (V0.2.9.0) : tarifs par défaut, commission, TVA sur commission et collecteur de taxe de
 * chaque plateforme. La commission est enregistrée dans la configuration des plateformes (source
 * unique). Ces valeurs ne modifient jamais les réservations existantes (instantané, A6).
 */
export function PricingSettings({ s, change }: RubricProps) {
  const setPricing = (k: keyof PricingDefaults, v: number | null) =>
    change('pricing', { ...s.pricing, [k]: v });
  const setPlatform = (
    id: string,
    patch: {
      commissionRateBp?: number | null;
      commissionVatBp?: number | null;
      taxCollector?: TaxCollector | null;
    },
  ) =>
    change(
      'platforms',
      s.platforms.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );
  const name = (p: { name: string; active: boolean }) => p.name + (p.active ? '' : ' (inactive)');
  const setRule = (i: number, patch: Partial<TouristTaxRule>) =>
    change(
      'touristTaxRules',
      s.touristTaxRules.map((r, j) => (j === i ? { ...r, ...patch } : r)),
    );
  return (
    <>
      <p className="muted">
        Valeurs proposées à la création d’une réservation. Elles sont indicatives : vérifiez-les sur
        vos contrats et factures. Les réservations existantes ne sont jamais modifiées par ces
        paramètres. Montants en euros ; un champ vide signifie « non renseigné ».
      </p>
      <InfoPanel title="Tarifs par défaut" icon="info">
        <div className="settings-fields">
          <SettingsField
            label="Nuit en semaine"
            Icon={Moon}
            description="Nuits du dimanche au jeudi inclus."
          >
            <AmountInput
              kind="euros"
              label="Nuit en semaine (€)"
              value={s.pricing.weekdayNightCents}
              onChange={(v) => setPricing('weekdayNightCents', v)}
            />
          </SettingsField>
          <SettingsField
            label="Nuit en week-end"
            Icon={CalendarDays}
            description="Nuits du vendredi et du samedi."
          >
            <AmountInput
              kind="euros"
              label="Nuit en week-end (€)"
              value={s.pricing.weekendNightCents}
              onChange={(v) => setPricing('weekendNightCents', v)}
            />
          </SettingsField>
          <SettingsField label="Frais de ménage" Icon={Sparkles} description="Par séjour.">
            <AmountInput
              kind="euros"
              label="Frais de ménage (€)"
              value={s.pricing.cleaningCents}
              onChange={(v) => setPricing('cleaningCents', v)}
            />
          </SettingsField>
        </div>
      </InfoPanel>
      <InfoPanel title="Suivi des versements" icon="info">
        <label className="pricing-check">
          <input
            type="checkbox"
            checked={s.trackPayments}
            onChange={(e) => change('trackPayments', e.target.checked)}
          />{' '}
          Suivre les versements et les encaissements
        </label>
        <p className="muted">
          Décoché : pas de saisie des versements, ni de statut financier, d’encaissé ou de restant à
          encaisser ; les revenus d’activité restent calculés. Les versements déjà saisis sont
          conservés et réapparaissent si le suivi est réactivé.
        </p>
      </InfoPanel>
      <InfoPanel title="Commissions des plateformes" icon="info">
        <p className="muted">
          Taux estimé sur le chiffre d’affaires du séjour (nuitées, ménage et prestations), en
          pourcentage. Le montant réel pourra être saisi dans chaque réservation.
        </p>
        <div className="settings-fields">
          {s.platforms.map((p) => (
            <SettingsField key={p.id} label={name(p)} Icon={Percent} description="Commission (%)">
              <AmountInput
                kind="percent"
                label={`Commission ${p.name} (%)`}
                value={p.commissionRateBp}
                onChange={(v) => setPlatform(p.id, { commissionRateBp: v })}
              />
            </SettingsField>
          ))}
        </div>
      </InfoPanel>
      <InfoPanel title="TVA sur les commissions" icon="info">
        <p className="muted">
          TVA facturée par la plateforme sur sa commission, arrondie au centime et déduite du revenu
          net. Indiquez 0 % si la plateforme n’en facture pas ou si vous la récupérez.
        </p>
        <div className="settings-fields">
          {s.platforms.map((p) => (
            <SettingsField
              key={p.id}
              label={name(p)}
              Icon={Percent}
              description={
                'TVA (%)' +
                (commissionTtcRateBp(p.commissionRateBp, p.commissionVatBp) === null
                  ? ''
                  : ` · commission TTC : ${formatPercent(commissionTtcRateBp(p.commissionRateBp, p.commissionVatBp) as number)} (information)`)
              }
            >
              <AmountInput
                kind="percent"
                label={`TVA sur commission ${p.name} (%)`}
                value={p.commissionVatBp}
                onChange={(v) => setPlatform(p.id, { commissionVatBp: v })}
              />
            </SettingsField>
          ))}
        </div>
      </InfoPanel>
      <InfoPanel title="Taxe de séjour : règles par année" icon="info">
        <p className="muted">
          Taxe proportionnelle d’un meublé non classé : prix de chaque nuit après remise (hors
          ménage) divisé par le nombre d’occupants, multiplié par le taux communal, plafonné par
          personne et par nuit, puis majoré ; enfants et bébés exonérés par défaut. Chaque nuit
          utilise la règle de son année. Valeurs locales à vérifier chaque année. Les réservations
          existantes conservent les règles enregistrées.
        </p>
        {s.touristTaxRules.map((rule, i) => (
          <div key={i} className="tax-rule" role="group" aria-label={`Règle ${rule.year}`}>
            <label className="field">
              Année
              <input
                type="number"
                inputMode="numeric"
                min={2000}
                max={2100}
                value={Number.isNaN(rule.year) ? '' : rule.year}
                onChange={(e) => setRule(i, { year: Number(e.target.value || Number.NaN) })}
              />
            </label>
            <label className="field">
              Taux communal (%)
              <AmountInput
                kind="percent"
                label={`Taux communal ${rule.year} (%)`}
                value={rule.communalRateBp}
                onChange={(v) => setRule(i, { communalRateBp: v })}
              />
            </label>
            <label className="field">
              Majoration (%)
              <AmountInput
                kind="percent"
                label={`Majoration départementale ${rule.year} (%)`}
                value={rule.surchargeBp}
                onChange={(v) => setRule(i, { surchargeBp: v })}
              />
            </label>
            <label className="field">
              Plafond (€)
              <AmountInput
                kind="euros"
                label={`Plafond ${rule.year} par personne et par nuit, avant majoration (€)`}
                value={rule.capCents}
                onChange={(v) => setRule(i, { capCents: v })}
              />
            </label>
            <button
              type="button"
              className="settings-icon delete-platform"
              aria-label={`Supprimer la règle ${rule.year}`}
              title="Supprimer la règle"
              onClick={() => {
                if (
                  confirm(
                    `Supprimer la règle ${rule.year} ? Les réservations existantes conservent leurs règles.`,
                  )
                )
                  change(
                    'touristTaxRules',
                    s.touristTaxRules.filter((_, j) => j !== i),
                  );
              }}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
            {rule.communalRateBp !== null &&
              rule.surchargeBp !== null &&
              rule.capCents !== null && (
                <p className="muted tax-rule-summary">
                  Taux effectif{' '}
                  {formatPercent((rule.communalRateBp * (10_000 + rule.surchargeBp)) / 10_000)} ·
                  plafond majoré{' '}
                  {formatEuros(Math.round((rule.capCents * (10_000 + rule.surchargeBp)) / 10_000))}
                </p>
              )}
          </div>
        ))}
        {!s.touristTaxRules.length && <p className="muted">Aucune règle : taxe non calculée.</p>}
        <button
          type="button"
          onClick={() => {
            const last = s.touristTaxRules.at(-1);
            change('touristTaxRules', [
              ...s.touristTaxRules,
              last
                ? { ...last, year: last.year + 1 }
                : { year: 2026, communalRateBp: null, surchargeBp: null, capCents: null },
            ]);
          }}
        >
          + Ajouter une année
        </button>
      </InfoPanel>
      <InfoPanel title="Taxe de séjour : collecteur" icon="info">
        <p className="muted">
          Collecteur proposé par défaut. Sans collecteur, l’encaissement attendu taxe incluse reste
          indéterminé. La taxe de séjour n’est jamais comptée dans les revenus.
        </p>
        <div className="settings-fields">
          {s.platforms.map((p) => (
            <SettingsField key={p.id} label={name(p)} Icon={Receipt} description="Collecteur">
              <select
                aria-label={`Collecteur de la taxe de séjour ${p.name}`}
                value={p.taxCollector ?? ''}
                onChange={(e) =>
                  setPlatform(p.id, {
                    taxCollector: (e.target.value || null) as TaxCollector | null,
                  })
                }
              >
                <option value="">Non renseigné</option>
                <option value="platform">Plateforme</option>
                <option value="host">Hébergeur</option>
              </select>
            </SettingsField>
          ))}
        </div>
      </InfoPanel>
    </>
  );
}
