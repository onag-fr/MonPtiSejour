import { useSettings } from '../app/SettingsContext';
import type { Booking } from '@monptisejour/shared/domain';
import { PlatformBadge } from './PlatformBadge';

/** Une réservation correspond au filtre de plateforme (null : toutes les plateformes). */
export const matchesPlatform = (filter: string | null, platform: string) =>
  filter === null || filter === platform;

/**
 * Plateformes proposées dans les filtres (H4) : plateformes actives et plateformes désactivées
 * ayant des réservations, dans l'ordre des paramètres.
 */
export function useFilterPlatforms(bookings: Booking[]) {
  const settings = useSettings();
  const used = new Set(bookings.map((b) => b.platform));
  return settings.platforms.filter((p) => p.active || used.has(p.id));
}

/**
 * Filtre de plateforme en liste déroulante, commun au Calendrier, aux Réservations et aux
 * Revenus (V0.2.9.5, H1) : « Toutes les plateformes » ou une seule plateforme.
 */
export function PlatformSelect({
  value,
  onChange,
  bookings,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  bookings: Booking[];
}) {
  const platforms = useFilterPlatforms(bookings);
  return (
    <label className="field">
      Plateforme
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Toutes les plateformes</option>
        {platforms.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name + (p.active ? '' : ' (inactive)')}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Légende des couleurs des bandes du calendrier (H2), non cliquable. */
export function PlatformLegend({ ids }: { ids: string[] }) {
  return (
    <ul className="platform-legend" aria-label="Légende des couleurs des plateformes">
      {ids.map((id) => (
        <li key={id}>
          <PlatformBadge id={id} link={false} />
        </li>
      ))}
    </ul>
  );
}
