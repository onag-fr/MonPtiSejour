import { Baby, CarFront, House, Moon, Smile, User, Users } from 'lucide-react';
import { SettingsField } from '../../components/SettingsField';
import type { RubricProps } from './types';

/** Rubrique « Configuration de l’hébergement ». */
export function AccommodationSettings({ s, change }: RubricProps) {
  const num = (
    k: 'capacity' | 'adults' | 'children' | 'babies' | 'vehicles' | 'minNights',
    label: string,
    Icon: typeof House,
    description?: string,
  ) => (
    <SettingsField label={label} Icon={Icon} description={description}>
      <input
        aria-label={label}
        type="number"
        min={k === 'capacity' || k === 'adults' || k === 'minNights' ? 1 : 0}
        max={k === 'adults' || k === 'children' ? s.capacity : 1000}
        value={s[k]}
        onChange={(e) => change(k, Number(e.target.value))}
      />
    </SettingsField>
  );
  return (
    <div className="settings-fields">
      {num('capacity', 'Capacité totale', Users, 'Adultes et enfants, hors bébés')}
      {num('adults', 'Nombre maximal d’adultes', User)}
      {num('children', 'Nombre maximal d’enfants', Smile)}
      {num('babies', 'Nombre maximal de bébés', Baby)}
      {num('vehicles', 'Nombre maximal de véhicules', CarFront)}
      {num('minNights', 'Durée minimale d’un séjour (nuits)', Moon)}
    </div>
  );
}
