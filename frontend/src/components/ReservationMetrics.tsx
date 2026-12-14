import { Users, Moon, CarFront } from 'lucide-react';
import { type Booking, formatGuestSummary, nights, nightLabel } from '@monptisejour/shared/domain';
const icons = { guests: Users, nights: Moon, vehicles: CarFront };
export type MetricKind = keyof typeof icons;
export function ReservationMetrics({
  r,
  metrics = ['guests', 'nights', 'vehicles'],
}: {
  r: Booking;
  metrics?: readonly MetricKind[];
}) {
  const n = nights(r),
    v = r.vehicleCount;
  const labels = {
    guests: formatGuestSummary(r),
    nights: Number.isFinite(n) && n > 0 ? nightLabel(n) : '— nuits',
    vehicles: v == null ? 'Véhicules : à définir' : `${v} véhicule${v > 1 ? 's' : ''}`,
  };
  return (
    <span className="reservation-metrics">
      {metrics.map((kind) => {
        const Icon = icons[kind];
        return (
          <span key={kind} className={'reservation-metric metric-' + kind}>
            <Icon size={16} aria-hidden="true" />
            <span>{labels[kind]}</span>
          </span>
        );
      })}
    </span>
  );
}
