import { useSettings } from '../app/SettingsContext';
import { DEMO_CLOCK } from '../app/mode';
import type { WallClock } from '@monptisejour/shared/clock';
import {
  type Booking,
  formatPreparationDuration,
  staySituation,
  status,
} from '@monptisejour/shared/domain';
import { bookingData } from '../sectionExport';
import { InfoPanel } from '../components/InfoPanel';
import { SectionCard } from '../components/SectionCard';
import { ReservationRow } from '../components/Reservation';
import { UpcomingEvents } from '../components/UpcomingEvents';
import type { ChecklistApi } from '../api/checklistSync';
import { PreparationHomeBlock } from '../components/PreparationSummary';
import { useChecklistSummary } from '../hooks/useChecklist';
import { TasksHomeCard } from '../components/TasksHomeCard';
import type { Task } from '@monptisejour/shared/tasks';

export function HomePage({
  all,
  sorted,
  now,
  date,
  time,
  adjustClock,
  open,
  checklists,
  openPreparation,
  tasks,
}: {
  all: Booking[];
  /** Réservations triées par arrivée. */
  sorted: Booking[];
  now: string;
  date: string;
  time: string;
  /** Réglage de l'heure de démonstration (mode démonstration uniquement, V0.4.6.1). */
  adjustClock?: (c: Partial<WallClock>) => void;
  open: (r: Booking) => void;
  /** Checklists de préparation (V0.9.2.0) et accès à la page dédiée. */
  checklists: ChecklistApi;
  openPreparation: (r: Booking) => void;
  /** Synthèse des tâches (V0.9.3.0, T8) : fiche, liste « À réaliser » et création. */
  tasks: { open: (t: Task) => void; seeAll: () => void; create: () => void };
}) {
  const config = useSettings();
  const row = (r: Booking) => <ReservationRow key={r.id} r={r} now={now} open={() => open(r)} />;
  const { current, next, turn, remainingMinutes } = staySituation(all, now),
    situationStay = current ?? turn?.s ?? next;
  const future = sorted.filter((r) => status(r, now) === 'future');
  // Préparation (V0.9.2.0, P7) : seulement lorsque la carte montre la prochaine arrivée.
  const preparationStay = config.preparation.enabled && !current ? situationStay : undefined;
  const preparation = useChecklistSummary(checklists, preparationStay?.id, config.preparation);
  const situationLabel = current ? 'Occupé' : turn ? 'En préparation' : 'Disponible';
  const situationData = bookingData(
    'L’hébergement est actuellement',
    situationStay ? [situationStay] : [],
    now,
    `${situationLabel} · ${date} ${time}${turn && remainingMinutes !== null ? ' · Encore ' + formatPreparationDuration(remainingMinutes) + ' pour préparer l’hébergement' : ''}`,
    false,
    config,
  );
  situationData.headers.unshift('État de l’hébergement', 'Temps de préparation restant');
  situationData.rows = situationData.rows.length
    ? situationData.rows.map((r) => [
        situationLabel,
        turn && remainingMinutes !== null ? formatPreparationDuration(remainingMinutes) : '',
        ...r,
      ])
    : [[situationLabel, '', ...Array(situationData.headers.length - 2).fill('')]];
  return (
    <>
      <h1>Tableau de bord</h1>
      {adjustClock && (
        // Heure de démonstration (V0.4.6.1) : déplace l'heure simulée du serveur.
        <div className="muted demo-clock">
          Date et heure de démonstration :{' '}
          <input
            type="date"
            aria-label="Date de démonstration"
            value={date}
            onChange={(e) => e.target.value && adjustClock({ date: e.target.value })}
          />
          <input
            type="time"
            aria-label="Heure de démonstration"
            value={time}
            onChange={(e) => e.target.value && adjustClock({ time: e.target.value })}
          />
          <button onClick={() => adjustClock(DEMO_CLOCK)}>Réinitialiser</button>
        </div>
      )}
      <SectionCard
        title="L’hébergement est actuellement"
        className="situation"
        data={situationData}
      >
        <div
          className="state-title"
          style={{ color: current ? '#245ba6' : turn ? '#946018' : '#247650' }}
        >
          {current ? '● Occupé' : turn ? '● En préparation' : '● Disponible'}
        </div>
        {situationStay ? (
          <InfoPanel title={current ? 'Séjour en cours' : 'Prochain séjour'} icon="calendar">
            {!current && turn && remainingMinutes !== null && (
              <p className="guest-info rotation-remaining">
                Encore <strong>{formatPreparationDuration(remainingMinutes)}</strong> pour préparer
                l’hébergement
              </p>
            )}
            <ReservationRow r={situationStay} now={now} open={() => open(situationStay)} summary />
            {preparationStay && (
              <PreparationHomeBlock
                summary={preparation}
                onOpen={() => openPreparation(preparationStay)}
              />
            )}
          </InfoPanel>
        ) : (
          <p>Aucune réservation à venir.</p>
        )}
      </SectionCard>
      <UpcomingEvents all={all} now={now} open={open} />
      <TasksHomeCard onOpen={tasks.open} onSeeAll={tasks.seeAll} onCreate={tasks.create} />
      <SectionCard
        title="Prochaines réservations"
        className="upcoming"
        data={bookingData('Prochaines réservations', future, now, undefined, false, config)}
      >
        {future.map(row)}
        {!future.length && <p>Aucune réservation à venir.</p>}
      </SectionCard>
    </>
  );
}
