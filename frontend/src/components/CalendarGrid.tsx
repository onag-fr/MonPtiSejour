import { useSettings } from '../app/SettingsContext';
import { platformColor } from '@monptisejour/shared/settings';
import { type Booking, calendarSegment, nextDay, fmt } from '@monptisejour/shared/domain';
import { matchesPlatform } from './FilterSelects';
export function CalendarGrid({
  firstDay,
  month,
  today,
  all,
  platform,
  open,
  add,
}: {
  firstDay: string;
  month: number;
  today: string;
  all: Booking[];
  /** Plateforme affichée ; null : toutes. */
  platform: string | null;
  open: (r: Booking) => void;
  add: (d: string) => void;
}) {
  const settings = useSettings();
  const dates = [firstDay];
  for (let i = 1; i < 42; i++) dates.push(nextDay(dates[i - 1]));
  return (
    <div className="cal-scroll">
      <div className="calendar-grid">
        <div className="calendar-weekdays">
          {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d, i) => (
            <div key={d} className={'weekday ' + (i >= 5 ? 'weekend' : '')}>
              {d}
            </div>
          ))}
        </div>
        {Array.from({ length: 6 }, (_, w) => {
          const week = dates.slice(w * 7, w * 7 + 7);
          return (
            <div className="calendar-week" key={week[0]}>
              {week.map((k, i) => {
                const d = new Date(k + 'T12:00'),
                  rs = all.filter((r) => r.start <= k && r.end >= k),
                  occupied = rs.some((r) => r.end > k);
                return (
                  <div
                    key={k}
                    className={`day ${d.getMonth() !== month ? 'outside' : ''} ${k === today ? 'today' : ''} ${i >= 5 ? 'weekend' : ''}`}
                  >
                    <b>{d.getDate()}</b>
                    {!occupied && (
                      <button
                        className={'calendar-free ' + (rs.length ? 'half' : '')}
                        aria-label={'Ajouter le ' + fmt(k, true)}
                        onClick={() => add(k)}
                      >
                        +
                      </button>
                    )}
                  </div>
                );
              })}
              {all
                .filter((r) => matchesPlatform(platform, r.platform))
                .map((r) => {
                  const s = calendarSegment(r, week[0]);
                  if (!s) return null;
                  const short = s.right - s.left <= 2;
                  return (
                    <button
                      key={r.id}
                      className={`calendar-band ${short ? 'short' : ''} ${s.arrival ? 'starts' : ''} ${s.departure ? 'ends' : ''}`}
                      style={{
                        background: platformColor(r.platform, settings),
                        // Texte blanc pour toutes les plateformes : décision du propriétaire
                        // (V0.2.8.4), contraste Airbnb 3,05:1 accepté (AUD-22).
                        color: 'white',
                        left: `${(s.left / 14) * 100}%`,
                        width: `${((s.right - s.left) / 14) * 100}%`,
                      }}
                      title={`${r.name} · ${fmt(r.start, true)} ${r.arrival} → ${fmt(r.end, true)} ${r.departure}`}
                      onClick={() => open(r)}
                    >
                      {/* Nom accessible = texte visible complété des dates (WCAG 2.5.3, AUD-23). */}
                      <span className="band-label">Séjour {r.name}</span>{' '}
                      {s.arrival && <span className="band-arrival">{r.arrival}</span>}{' '}
                      {s.departure && <span className="band-departure">{r.departure}</span>}
                      <span className="visually-hidden">
                        {' '}
                        : arrivée le {fmt(r.start, true)} à {r.arrival}, départ le{' '}
                        {fmt(r.end, true)} à {r.departure}
                      </span>
                    </button>
                  );
                })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
