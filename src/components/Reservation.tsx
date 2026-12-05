import { PlatformBadge } from './PlatformBadge';
import { useSettings } from '../app/SettingsContext';
import { ReservationMetrics } from './ReservationMetrics';
import { type Booking, type Platform, fmt, status, labels } from '../domain';
export const Tag = ({ r, link = true }: { r: Booking; link?: boolean }) => (
  <PlatformBadge id={r.platform} link={link} />
);
export function ReservationRow({
  r,
  now,
  open,
  summary = false,
}: {
  r: Booking;
  now: string;
  open: () => void;
  summary?: boolean;
}) {
  return (
    <div className={'list-row reservation-clickable' + (summary ? ' stay-summary' : '')}>
      <button
        type="button"
        className="reservation-open-overlay"
        aria-label={`Ouvrir la réservation de ${r.name}`}
        onClick={open}
      />
      <div className="bar spread">
        <div className="reservation-heading">
          <strong className="guest-name">{r.name}</strong>
          {!summary && (
            <span className={'stay-state ' + status(r, now)}>{labels[status(r, now)]}</span>
          )}
        </div>
        <Tag r={r} />
      </div>
      <p>
        {fmt(r.start)} · {r.arrival} → {fmt(r.end)} · {r.departure}
      </p>
      <div className="meta muted">
        <ReservationMetrics r={r} />
      </div>
    </div>
  );
}
export function Filters({ value, set }: { value: Platform[]; set: (v: Platform[]) => void }) {
  const settings = useSettings();
  return (
    <div className="bar" role="group" aria-label="Plateformes">
      {settings.platforms.map(({ id: p }) => (
        <label key={p} className="platform-filter">
          <input
            className="platform-checkbox"
            type="checkbox"
            checked={value.includes(p)}
            onChange={() => set(value.includes(p) ? value.filter((x) => x !== p) : [...value, p])}
          />
          <PlatformBadge id={p} link={false} />
        </label>
      ))}
    </div>
  );
}
