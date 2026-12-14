import { useSettings } from '../app/SettingsContext';
import { bookingData } from '../sectionExport';
import { ReservationMetrics } from './ReservationMetrics';
import { SectionCard } from './SectionCard';
import { LogIn, LogOut, Clock, ChevronRight } from 'lucide-react';
import {
  type Booking,
  upcomingEvents,
  relativeDate,
  rotationMinutes,
  formatPreparationDuration,
} from '@monptisejour/shared/domain';
import { Tag } from './Reservation';
export function UpcomingEvents({
  all,
  now,
  open,
}: {
  all: Booking[];
  now: string;
  open: (r: Booking) => void;
}) {
  const settings = useSettings();
  const events = upcomingEvents(all, now),
    dates = [...new Set(events.map((e) => e.at.slice(0, 10)))].slice(0, 3);
  const data = bookingData('Prochains événements', [], now, undefined, false, settings);
  data.headers.unshift('Événement', 'Date et heure', 'Temps de préparation');
  data.rows = dates.flatMap((date) => {
    const day = events.filter((e) => e.at.startsWith(date));
    return day.map((e, i) => {
      const prev = day[i - 1],
        gap =
          e.kind === 'arrival' && prev?.kind === 'departure' && prev.r.id !== e.r.id
            ? rotationMinutes(prev.r, e.r)
            : null;
      return [
        e.kind === 'arrival' ? 'Arrivée' : 'Départ',
        e.at.replace('T', ' '),
        gap !== null && gap >= 0 ? formatPreparationDuration(gap) : '',
        ...bookingData('', [e.r], now, undefined, false, settings).rows[0],
      ];
    });
  });
  return (
    <SectionCard title="Prochains événements" className="upcoming-events" data={data}>
      {!dates.length && <p>Aucun événement à venir.</p>}
      {dates.map((date) => {
        const day = events.filter((e) => e.at.startsWith(date));
        return (
          <div className="event-day" key={date}>
            <h3>
              {new Date(date + 'T12:00').toLocaleDateString('fr-FR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}{' '}
              · {relativeDate(date, now.slice(0, 10))}
            </h3>
            {day.map((e, i) => {
              const arr = e.kind === 'arrival',
                prev = day[i - 1],
                rotation =
                  arr && prev?.kind === 'departure' && prev.r.id !== e.r.id
                    ? rotationMinutes(prev.r, e.r)
                    : null;
              return (
                <div key={`${e.r.id}-${e.kind}`}>
                  {rotation !== null && rotation >= 0 && (
                    <div className={'event-rotation ' + (rotation < settings.prep ? 'short' : '')}>
                      <Clock size={16} />
                      <span>
                        <strong>{formatPreparationDuration(rotation)}</strong> pour préparer
                        l’hébergement
                        {rotation < settings.prep ? ' · Attention : temps insuffisant' : ''}
                      </span>
                    </div>
                  )}
                  <div className="event-row reservation-clickable">
                    <button
                      type="button"
                      className="reservation-open-overlay"
                      aria-label={`Ouvrir la réservation de ${e.r.name}`}
                      onClick={() => open(e.r)}
                    />
                    <span className={'event-time ' + (arr ? 'arrival-event' : 'departure-event')}>
                      {arr ? <LogIn size={22} /> : <LogOut size={22} />}
                      <strong>{e.at.slice(11)}</strong>
                    </span>
                    <span className="event-info">
                      <strong className="guest-name">
                        {arr ? 'Arrivée' : 'Départ'} · {e.r.name}
                      </strong>
                      <span>
                        <Tag r={e.r} />
                      </span>
                      <ReservationMetrics r={e.r} />
                    </span>
                    <ChevronRight size={18} />
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </SectionCard>
  );
}
