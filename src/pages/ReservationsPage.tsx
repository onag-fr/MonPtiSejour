import { Plus } from 'lucide-react';
import { useSettings } from '../app/SettingsContext';
import { type Booking, type Platform, status } from '../domain';
import { platformName } from '../settings';
import { bookingData } from '../sectionExport';
import { SectionCard } from '../components/SectionCard';
import { ReservationRow, Filters } from '../components/Reservation';

export function ReservationsPage({
  sorted,
  now,
  filter,
  setFilter,
  query,
  setQuery,
  platforms,
  setPlatforms,
  open,
  create,
}: {
  /** Réservations triées par arrivée. */
  sorted: Booking[];
  now: string;
  filter: string;
  setFilter: (v: string) => void;
  query: string;
  setQuery: (v: string) => void;
  platforms: Platform[];
  setPlatforms: (v: Platform[]) => void;
  open: (r: Booking) => void;
  create: () => void;
}) {
  const config = useSettings();
  const list = sorted.filter(
    (r) =>
      (filter === 'all' || status(r, now) === filter) &&
      platforms.includes(r.platform as Platform) &&
      (r.name + ' ' + r.reference + ' ' + platformName(r.platform, config))
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <h1>Réservations</h1>
      <SectionCard title="Nouvelle réservation">
        <p>Enregistrer un nouveau séjour dans le calendrier des réservations.</p>
        <button className="primary" onClick={create}>
          <Plus size={16} /> Créer une réservation
        </button>
      </SectionCard>
      <SectionCard
        title="Liste des réservations"
        data={bookingData('Liste des réservations', list, now, undefined, false, config)}
      >
        <div className="list-filter-bar">
          <div className="reservation-filters">
            {[
              ['all', 'Toutes'],
              ['future', 'À venir'],
              ['current', 'En cours'],
              ['past', 'Terminées'],
            ].map(([v, t]) => (
              <button
                key={v}
                className={filter === v ? 'active' : ''}
                aria-pressed={filter === v}
                onClick={() => setFilter(v)}
              >
                {t}
              </button>
            ))}
          </div>
          <Filters value={platforms} set={setPlatforms} />
        </div>
        <label className="field">
          Rechercher
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nom, référence ou plateforme"
          />
        </label>
        <p className="muted">{list.length} réservation(s)</p>
        {list.map((r) => (
          <ReservationRow key={r.id} r={r} now={now} open={() => open(r)} />
        ))}
        {!list.length && <p>Aucune réservation correspondant aux filtres.</p>}
      </SectionCard>
    </>
  );
}
