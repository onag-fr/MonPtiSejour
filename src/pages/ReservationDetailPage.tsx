import { CheckCircle, Handshake, StickyNote } from 'lucide-react';
import { useSettings } from '../app/SettingsContext';
import { type Booking, fmt, labels, status } from '../domain';
import { bookingData } from '../sectionExport';
import { BackButton } from '../components/BackButton';
import { InfoPanel } from '../components/InfoPanel';
import { SectionCard } from '../components/SectionCard';
import { ReservationMetrics } from '../components/ReservationMetrics';
import { Tag } from '../components/Reservation';
import { PricingSummary } from '../components/PricingSummary';
import { computeStay } from '../finance';
import { formatEuros } from '../money';

export function ReservationDetailPage({
  booking: selected,
  now,
  onEdit,
  onBack,
  onDelete,
}: {
  /** Réservation affichée ; absente si elle a été supprimée dans un autre onglet. */
  booking: Booking | undefined;
  now: string;
  onEdit: (r: Booking) => void;
  onBack: () => void;
  onDelete: (r: Booking) => void;
}) {
  const config = useSettings();
  const finance = selected?.pricing ? computeStay(selected, selected.pricing) : null;
  if (!selected)
    return (
      <>
        <h1>Réservation</h1>
        <p>Cette réservation n’existe plus : elle a été supprimée dans un autre onglet.</p>
        <BackButton onClick={onBack} />
      </>
    );
  return (
    <>
      <h1>Réservation</h1>
      <SectionCard
        title="Détail de la réservation"
        data={bookingData('Détail de la réservation', [selected], now, undefined, true, config)}
      >
        <InfoPanel title="Informations générales" icon="info">
          <div className="bar spread">
            <strong className="guest-name">{selected.name}</strong>
            <Tag r={selected} link />
          </div>
          <span className={'stay-state ' + status(selected, now)}>
            {labels[status(selected, now)]}
          </span>
          <dl className="detail-grid">
            <div>
              <dt>Référence</dt>
              <dd>{selected.reference || 'Non renseignée'}</dd>
            </div>
            <div>
              <dt>Durée</dt>
              <dd>
                <ReservationMetrics r={selected} metrics={['nights']} />
              </dd>
            </div>
          </dl>
        </InfoPanel>
        <InfoPanel title="Séjour" icon="calendar">
          <dl className="detail-grid">
            <div>
              <dt>Arrivée</dt>
              <dd>
                {fmt(selected.start, true)} à {selected.arrival}
              </dd>
            </div>
            <div>
              <dt>Départ</dt>
              <dd>
                {fmt(selected.end, true)} à {selected.departure}
              </dd>
            </div>
          </dl>
        </InfoPanel>
        <InfoPanel title="Voyageurs et véhicules" icon="users">
          <ReservationMetrics r={selected} metrics={['guests', 'vehicles']} />
        </InfoPanel>
        <InfoPanel title="Options de l’hébergement" icon="options">
          {config.options
            .filter((o) => selected.optionIds?.includes(o.id))
            .map((o) => (
              <div key={o.id} className="detail-extra">
                <CheckCircle size={16} aria-hidden="true" />
                <span>{o.name}</span>
              </div>
            ))}
          {!selected.optionIds?.length && <p className="muted">Aucune option sélectionnée.</p>}
        </InfoPanel>
        {/* Tarification en lecture seule (V0.2.9.1) ; hors impression et exports jusqu'en V0.2.9.2. */}
        <div className="pricing-detail">
          <InfoPanel title="Tarification" icon="pricing">
            {selected.pricing && finance ? (
              <>
                <p className="pricing-net">
                  <b>Revenu net attendu :</b>{' '}
                  {finance.netCents === null ? 'non calculable' : formatEuros(finance.netCents)}
                </p>
                <p className="muted">
                  {selected.pricing.mode === 'auto'
                    ? 'Calcul automatique à partir des tarifs'
                    : 'Montants réels de la plateforme'}
                </p>
                <PricingSummary p={selected.pricing} f={finance} />
                {!!finance.missing.length && (
                  <p className="muted">Tarification incomplète : {finance.missing.join(', ')}.</p>
                )}
              </>
            ) : (
              <p className="muted">Non renseignée.</p>
            )}
          </InfoPanel>
        </div>
        <InfoPanel title="Informations complémentaires" icon="notes">
          <div className="detail-extra">
            <Handshake size={16} aria-hidden="true" />
            <span>
              <b>Accueil :</b> {selected.welcome}
            </span>
          </div>
          <div className="detail-extra">
            <StickyNote size={16} aria-hidden="true" />
            <span className="detail-notes">
              <b>Note :</b> {selected.notes?.trim() ? selected.notes : 'Aucune'}
            </span>
          </div>
        </InfoPanel>
        <div className="bar">
          <button className="primary" onClick={() => onEdit(selected)}>
            Modifier
          </button>
          <BackButton onClick={onBack} />
          <button
            className="delete-reservation"
            onClick={() => {
              if (confirm('Supprimer définitivement cette réservation ?')) onDelete(selected);
            }}
          >
            Supprimer
          </button>
        </div>
      </SectionCard>
    </>
  );
}
