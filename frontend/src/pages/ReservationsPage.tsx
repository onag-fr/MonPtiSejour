import { Plus } from 'lucide-react';
import { useSettings } from '../app/SettingsContext';
import { type Booking, status } from '@monptisejour/shared/domain';
import { platformName } from '@monptisejour/shared/settings';
import { bookingData } from '../sectionExport';
import { SectionCard } from '../components/SectionCard';
import { ReservationRow } from '../components/Reservation';
import { matchesPlatform, PlatformSelect } from '../components/FilterSelects';

export function ReservationsPage({
  sorted,
  now,
  filter,
  setFilter,
  query,
  setQuery,
  platform,
  setPlatform,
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
  /** Filtre de plateforme (H1) ; null : toutes. */
  platform: string | null;
  setPlatform: (v: string | null) => void;
  open: (r: Booking) => void;
  create: () => void;
}) {
  const config = useSettings();
  const list = sorted.filter(
    (r) =>
      (filter === 'all' || status(r, now) === filter) &&
      matchesPlatform(platform, r.platform) &&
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
        <div className="list-filter-bar select-filters">
          <label className="field">
            Statut
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">Toutes</option>
              <option value="future">À venir</option>
              <option value="current">En cours</option>
              <option value="past">Terminées</option>
            </select>
          </label>
          <PlatformSelect value={platform} onChange={setPlatform} bookings={sorted} />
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
