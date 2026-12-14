import { House, LogIn, LogOut, Timer } from 'lucide-react';
import { SettingsField } from '../../components/SettingsField';
import type { RubricProps } from './types';

const times = Array.from(
  { length: 96 },
  (_, i) =>
    `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`,
);
const durationLabel = (m: number) =>
  m === 0
    ? 'Aucune alerte'
    : `${Math.floor(m / 60) ? Math.floor(m / 60) + ' h' : ''}${m % 60 ? ' ' + (m % 60) + ' min' : ''}`.trim();

/** Rubrique « Horaires des séjours ». */
export function ScheduleSettings({ s, change }: RubricProps) {
  const timeField = (k: 'arrival' | 'departure', label: string, Icon: typeof House) => (
    <SettingsField label={label} Icon={Icon}>
      <select aria-label={label} value={s[k]} onChange={(e) => change(k, e.target.value)}>
        {[...new Set([...times, s[k]])].sort().map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </SettingsField>
  );
  const durations = [
    ...new Set([0, ...Array.from({ length: 16 }, (_, i) => (i + 1) * 30), s.prep]),
  ].sort((a, b) => a - b);
  return (
    <div className="settings-fields">
      {timeField('arrival', 'Heure d’arrivée par défaut', LogIn)}
      {timeField('departure', 'Heure de départ par défaut', LogOut)}
      <SettingsField
        label="Temps minimal de préparation de l’hébergement"
        Icon={Timer}
        description="Déclenche une alerte si le temps disponible est insuffisant."
      >
        <select
          aria-label="Temps minimal de préparation de l’hébergement"
          value={s.prep}
          onChange={(e) => change('prep', Number(e.target.value))}
        >
          {durations.map((m) => (
            <option key={m} value={m}>
              {durationLabel(m)}
            </option>
          ))}
        </select>
      </SettingsField>
    </div>
  );
}
