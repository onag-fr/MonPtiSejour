import { CheckCircle, Handshake, StickyNote } from 'lucide-react';
import { useSettings } from '../app/SettingsContext';
import { type Booking, fmt, labels, status } from '@monptisejour/shared/domain';
import { bookingData } from '../sectionExport';
import { BackButton } from '../components/BackButton';
import { InfoPanel } from '../components/InfoPanel';
import { SectionCard } from '../components/SectionCard';
import { ReservationMetrics } from '../components/ReservationMetrics';
import { Tag } from '../components/Reservation';
import { PricingSummary } from '../components/PricingSummary';
import { computeStay, paymentSummary } from '@monptisejour/shared/finance';
import { PaymentTotals } from '../components/PaymentsEditor';
import { formatEuros } from '@monptisejour/shared/money';
import type { ChecklistApi } from '../api/checklistSync';
import { PreparationPanel } from '../components/PreparationSummary';
import { useChecklistSummary } from '../hooks/useChecklist';

export function ReservationDetailPage({
  booking: selected,
  now,
  onEdit,
  onEditPricing,
  onBack,
  onDelete,
  checklists,
  onPreparation,
}: {
  /** Réservation affichée ; absente si elle a été supprimée dans un autre onglet. */
  booking: Booking | undefined;
  now: string;
  onEdit: (r: Booking) => void;
  onEditPricing: (r: Booking) => void;
  onBack: () => void;
  onDelete: (r: Booking) => void;
  /** Checklists de préparation (V0.9.2.0) et accès à la page dédiée. */
  checklists: ChecklistApi;
  onPreparation: (r: Booking) => void;
}) {
  const config = useSettings();
  const preparation = useChecklistSummary(checklists, selected?.id, config.preparation);
  const finance = selected?.pricing ? computeStay(selected, selected.pricing) : null;
  const payments = selected?.payments ?? [];
  const summary = selected ? paymentSummary(selected, selected.pricing, payments) : null;
  if (!selected || !summary)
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
        {/* Préparation de l'hébergement (V0.9.2.0) : résumé compact, masqué si désactivée. */}
        {config.preparation.enabled && (
          <PreparationPanel
            summary={preparation}
            ended={status(selected, now) === 'past'}
            onOpen={() => onPreparation(selected)}
          />
        )}
        {/* Tarification et versements en lecture seule (V0.2.9.2) ; modification sur la page dédiée. */}
        <InfoPanel
          title={config.trackPayments ? 'Tarification et versements' : 'Tarification'}
          icon="pricing"
        >
          <p className="pricing-net">
            <b>Revenu net attendu :</b>{' '}
            {summary.expectedCents === null ? 'non renseigné' : formatEuros(summary.expectedCents)}
          </p>
          {/* Suivi des versements désactivé (E1) : ni statut, ni encaissé, ni versements. */}
          {config.trackPayments && <PaymentTotals summary={summary} />}
          {selected.pricing && finance ? (
            <>
              <p className="muted">
                {selected.pricing.mode === 'auto'
                  ? 'Calcul automatique à partir des tarifs'
                  : 'Montants réels de la plateforme'}{' '}
                · Taxe de séjour{' '}
                {selected.pricing.taxCollector === 'host'
                  ? 'collectée par l’hébergeur'
                  : selected.pricing.taxCollector === 'platform'
                    ? 'collectée par la plateforme'
                    : ': collecteur non renseigné'}
              </p>
              {!!finance.missing.length && (
                <p className="muted">Tarification incomplète : {finance.missing.join(', ')}.</p>
              )}
              <details className="pricing-details">
                <summary>Synthèse du séjour</summary>
                <PricingSummary p={selected.pricing} f={finance} />
              </details>
            </>
          ) : (
            <p className="muted">Tarification non renseignée.</p>
          )}
          {config.trackPayments && <h4 className="payment-list-title">Versements</h4>}
          {!config.trackPayments ? null : payments.length ? (
            <ul className="payment-list">
              {payments.map((x) => (
                <li key={x.id}>
                  <span>{fmt(x.date, true)}</span>
                  <span>{x.label || (x.amountCents < 0 ? 'Remboursement' : 'Versement')}</span>
                  <span className="payment-amount">
                    {formatEuros(x.amountCents)}
                    {x.taxCents ? ` (dont taxe ${formatEuros(x.taxCents)})` : ''}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Aucun versement.</p>
          )}
          <button type="button" onClick={() => onEditPricing(selected)}>
            {config.trackPayments
              ? 'Modifier la tarification et les versements'
              : 'Modifier la tarification'}
          </button>
        </InfoPanel>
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
              // B8 : la confirmation signale les versements, supprimés avec la réservation.
              const warning = payments.length
                ? `Cette réservation a ${payments.length} versement${payments.length > 1 ? 's' : ''} (${formatEuros(summary.receivedCents)} encaissés hors taxe). ${payments.length > 1 ? 'Ils seront supprimés' : 'Il sera supprimé'} avec elle.\n\n`
                : '';
              if (confirm(warning + 'Supprimer définitivement cette réservation ?'))
                onDelete(selected);
            }}
          >
            Supprimer
          </button>
        </div>
      </SectionCard>
    </>
  );
}
