import { CalendarDays, Moon, Percent, Receipt, Sparkles } from 'lucide-react';
import type { TaxCollector } from '../../finance';
import type { PricingDefaults } from '../../settings';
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
            <SettingsField key={p.id} label={name(p)} Icon={Percent} description="TVA (%)">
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
      <InfoPanel title="Taxe de séjour" icon="info">
        <p className="muted">
          Collecteur proposé par défaut. Le montant de la taxe sera saisi dans chaque réservation ;
          le calcul automatique sera ajouté après validation des règles fiscales. La taxe de séjour
          n’est jamais comptée dans les revenus.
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
