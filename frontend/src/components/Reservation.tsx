import { PlatformBadge } from './PlatformBadge';
import { ReservationMetrics } from './ReservationMetrics';
import { type Booking, fmt, status, labels } from '@monptisejour/shared/domain';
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
