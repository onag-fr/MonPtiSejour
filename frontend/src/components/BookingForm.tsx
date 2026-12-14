import { BackButton } from './BackButton';
import { platformName } from '@monptisejour/shared/settings';
import { useSettings } from '../app/SettingsContext';
import { ReservationMetrics } from './ReservationMetrics';
import { CarFront } from 'lucide-react';
import { InfoPanel } from './InfoPanel';
import {
  type Booking,
  checks,
  canSave,
  minimumDeparture,
  dateOccupancy,
  selectableDate,
  changeArrivalDate,
} from '@monptisejour/shared/domain';
import { DateField } from './DateField';
import { LIMITS } from '@monptisejour/shared/limits';
import { useState } from 'react';
import { PricingPanel } from './PricingPanel';
import { syncPricing, type ReviewField } from '@monptisejour/shared/pricingForm';
import { exemptError, pricingErrors } from '@monptisejour/shared/validation';
export function BookingForm({
  r,
  set,
  all,
  save,
  back,
  today,
}: {
  r: Booking;
  set: (r: Booking) => void;
  all: Booking[];
  save: () => void;
  back: () => void;
  /** Date du jour de l'hébergement. */
  today: string;
}) {
  const settings = useSettings();
  // Montants saisis à vérifier après un changement de dates ou de plateforme (A5).
  const [review, setReview] = useState<ReviewField[]>([]);
  const update = (next: Booking) => {
    const datesChanged = next.start !== r.start || next.end !== r.end;
    if (next.pricing && (datesChanged || next.platform !== r.platform)) {
      const synced = syncPricing(
        next.pricing,
        { platformFrom: r.platform, platformTo: next.platform, datesChanged },
        settings,
      );
      if (synced.review.length) setReview((x) => [...new Set([...x, ...synced.review])]);
      next = { ...next, pricing: synced.pricing };
    }
    set(next);
  };
  const change = <K extends keyof Booking>(k: K, v: Booking[K]) => update({ ...r, [k]: v });
  // Saisie financière invalide (montant mal formé) : enregistrement bloqué.
  const pricingInvalid = !!r.pricing && (pricingErrors(r.pricing).length > 0 || !!exemptError(r));
  const { dateError, guestError } = checks(r, all, settings);
  const times = Array.from(
    { length: 96 },
    (_, i) =>
      `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`,
  );
  const select = (k: keyof Booking, label: string, opts: (string | number)[]) => (
    <label className="field">
      {label}
      <select
        value={String(r[k])}
        onChange={(e) =>
          change(k, typeof r[k] === 'number' ? Number(e.target.value) : e.target.value)
        }
      >
        {opts.map((o) => (
          <option key={o} value={o}>
            {o === '' ? 'À définir' : k === 'platform' ? platformName(String(o), settings) : o}
          </option>
        ))}
      </select>
    </label>
  );
  const field = (k: 'name' | 'reference', label: string) => (
    <label className="field">
      {label}
      <input
        maxLength={k === 'name' ? LIMITS.name : LIMITS.reference}
        value={r[k]}
        onChange={(e) => change(k, e.target.value)}
      />
    </label>
  );
  return (
    <>
      <h1>{r.id ? 'Modifier' : 'Nouvelle'} réservation</h1>
      <form
        className="panel booking-form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <InfoPanel level={2} title="Informations générales" icon="info">
          <div className="grid">
            {select('platform', 'Plateforme', [
              '',
              ...settings.platforms.filter((p) => p.active || p.id === r.platform).map((p) => p.id),
            ])}
            {field('reference', 'Référence (facultative)')}
          </div>
          {field('name', 'Nom du voyageur')}
        </InfoPanel>
        <InfoPanel level={2} title="Séjour" icon="calendar">
          <div className="grid">
            <DateField
              label="Date d’arrivée"
              value={r.start}
              availability={(d) => ({
                ...dateOccupancy(d, r, all),
                allowed: selectableDate(d, 'arrival', r, all, settings),
              })}
              onChange={(v) => update(changeArrivalDate(v, r, all, settings))}
            />
            {select('arrival', 'Heure d’arrivée', [...new Set([...times, r.arrival])].sort())}
            <DateField
              label="Date de départ"
              value={r.end}
              min={minimumDeparture(r.start, settings)}
              availability={(d) => ({
                ...dateOccupancy(d, r, all),
                allowed: selectableDate(d, 'departure', r, all, settings),
              })}
              onChange={(v) => change('end', v)}
            />
            {select('departure', 'Heure de départ', [...new Set([...times, r.departure])].sort())}
          </div>
          <p
            aria-live="polite"
            style={{ whiteSpace: 'pre-line' }}
            className={'form-feedback ' + (dateError ? 'error' : 'ok')}
          >
            {dateError || 'Dates disponibles selon les horaires renseignés.'}
          </p>
        </InfoPanel>
        <InfoPanel level={2} title="Voyageurs et véhicules" icon="users">
          <div className="grid guest-grid">
            {select(
              'adults',
              'Adultes',
              Array.from({ length: Math.max(settings.adults, r.adults) }, (_, i) => i + 1),
            )}
            {select(
              'children',
              'Enfants',
              Array.from({ length: Math.max(settings.children, r.children) + 1 }, (_, i) => i),
            )}
            {select(
              'babies',
              'Bébés',
              Array.from({ length: Math.max(settings.babies, r.babies) + 1 }, (_, i) => i),
            )}
          </div>
          <p className="muted">Bébés hors capacité maximale.</p>
          <p className={'form-feedback ' + (guestError ? 'error' : 'ok')}>
            {guestError || 'Capacité d’accueil respectée (hors bébés).'}
          </p>
          <label className="field">
            <span className="metric-field-label">
              <CarFront size={16} aria-hidden="true" />
              Nombre de véhicules
            </span>
            <select
              value={r.vehicleCount ?? ''}
              onChange={(e) =>
                change('vehicleCount', e.target.value === '' ? null : Number(e.target.value))
              }
            >
              <option value="">À définir</option>
              {Array.from(
                { length: Math.max(settings.vehicles, r.vehicleCount ?? 0) + 1 },
                (_, i) => i,
              ).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </InfoPanel>
        <InfoPanel level={2} title="Options de l’hébergement" icon="options">
          <div className="booking-options">
            {settings.options
              .filter((o) => o.active || r.optionIds?.includes(o.id))
              .map((o) => (
                <label key={o.id}>
                  <input
                    type="checkbox"
                    checked={!!r.optionIds?.includes(o.id)}
                    onChange={(e) =>
                      change(
                        'optionIds',
                        e.target.checked
                          ? [...(r.optionIds ?? []), o.id]
                          : (r.optionIds ?? []).filter((id) => id !== o.id),
                      )
                    }
                  />
                  {o.name}
                  {!o.active && ' (inactive)'}
                </label>
              ))}
          </div>
          {!settings.options.some((o) => o.active || r.optionIds?.includes(o.id)) && (
            <p className="muted">
              Aucune option disponible. Configurez les options dans les paramètres.
            </p>
          )}
        </InfoPanel>
        <PricingPanel r={r} set={update} settings={settings} today={today} review={review} />
        <InfoPanel level={2} title="Informations complémentaires" icon="notes">
          {select('welcome', 'Accueil', ['À définir', 'Personnalisé', 'Autonome'])}
          <label className="field">
            Notes
            <textarea
              rows={3}
              maxLength={LIMITS.notes}
              value={r.notes}
              onChange={(e) => change('notes', e.target.value)}
            />
          </label>
        </InfoPanel>
        <div className="form-summary">
          <ReservationMetrics r={r} />
          <span className="muted">Synthèse du séjour</span>
        </div>
        {pricingInvalid && (
          <p role="alert" className="error">
            Vérifiez les montants de la tarification.
          </p>
        )}
        <div className="bar">
          <button className="primary" disabled={!canSave(r, all, settings) || pricingInvalid}>
            Enregistrer
          </button>
          <BackButton onClick={back} />
        </div>
      </form>
    </>
  );
}
