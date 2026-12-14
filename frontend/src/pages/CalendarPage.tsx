import { useSettings } from '../app/SettingsContext';
import { DEMO_MODE } from '../app/mode';
import { type Booking, iso, monthMetrics } from '@monptisejour/shared/domain';
import { bookingData } from '../sectionExport';
import { SectionCard } from '../components/SectionCard';
import { StatCard } from '../components/StatCard';
import { CalendarGrid } from '../components/CalendarGrid';
import {
  matchesPlatform,
  PlatformLegend,
  PlatformSelect,
  useFilterPlatforms,
} from '../components/FilterSelects';

export function CalendarPage({
  all,
  sorted,
  now,
  date,
  month,
  setMonth,
  platform,
  setPlatform,
  open,
  create,
}: {
  all: Booking[];
  /** Réservations triées par arrivée. */
  sorted: Booking[];
  now: string;
  /** Date courante de l'hébergement. */
  date: string;
  month: Date;
  setMonth: (d: Date) => void;
  /** Filtre de plateforme (H1) ; null : toutes. */
  platform: string | null;
  setPlatform: (v: string | null) => void;
  open: (r: Booking) => void;
  /** Création d'une réservation à partir d'une date du calendrier. */
  create: (date: string) => void;
}) {
  const config = useSettings();
  const legendIds = useFilterPlatforms(all).map((p) => p.id);
  const y = month.getFullYear(),
    m = month.getMonth(),
    offset = (new Date(y, m, 1).getDay() + 6) % 7,
    days = new Date(y, m + 1, 0).getDate(),
    first = iso(new Date(y, m, 1)),
    last = iso(new Date(y, m + 1, 1)),
    { monthly, counts, used, reservationCounts } = monthMetrics(all, y, m, config);
  return (
    <>
      <h1>Calendrier</h1>
      <SectionCard title="Occupation mensuelle" className="occupation-card">
        <div className="bar spread">
          <button aria-label="Mois précédent" onClick={() => setMonth(new Date(y, m - 1, 1))}>
            ‹
          </button>
          <strong className="month-label">
            {month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
          </strong>
          <button aria-label="Mois suivant" onClick={() => setMonth(new Date(y, m + 1, 1))}>
            ›
          </button>
        </div>
        <section className="month-summary">
          <div className="month-stats">
            <StatCard
              value={monthly.length}
              label="Réservations"
              icon="calendar"
              tooltip={{
                title: 'Répartition des réservations',
                items: reservationCounts,
                unit: 'réservation',
              }}
            />
            <StatCard
              value={used}
              label="Nuits réservées"
              icon="moon"
              tooltip={{ title: 'Répartition des nuitées', items: counts, unit: 'nuit' }}
            />
            <StatCard value={days - used} label="Nuits libres" icon="available" />
            <StatCard
              value={Math.round((used / days) * 100) + ' %'}
              label="Occupation"
              icon="occupation"
            />
          </div>
        </section>
      </SectionCard>
      <SectionCard
        title="Calendrier des réservations"
        className="calendar-card"
        data={bookingData(
          'Calendrier des réservations',
          sorted.filter(
            (r) => r.start < last && r.end >= first && matchesPlatform(platform, r.platform),
          ),
          now,
          month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
          false,
          config,
        )}
        action={
          <button onClick={() => setMonth(new Date(date.slice(0, 7) + '-01T12:00'))}>
            {DEMO_MODE ? 'Aujourd’hui (démo)' : 'Aujourd’hui'}
          </button>
        }
      >
        <div className="calendar-filters select-filters">
          <PlatformSelect value={platform} onChange={setPlatform} bookings={all} />
        </div>
        <CalendarGrid
          firstDay={iso(new Date(y, m, 1 - offset))}
          month={m}
          today={date}
          all={sorted}
          platform={platform}
          open={open}
          add={create}
        />
        {/* Légende des couleurs (H2) : les filtres ne la portent plus. */}
        <PlatformLegend ids={platform === null ? legendIds : [platform]} />
        <p className="muted">
          Arrivée : moitié droite · Départ : moitié gauche · Séjour : journée entière.
        </p>
      </SectionCard>
    </>
  );
}
