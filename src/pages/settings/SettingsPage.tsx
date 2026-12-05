import { type ComponentType, useEffect, useState } from 'react';
import { BadgeCheck, Clock, Database, Globe, House, ListChecks, Palette } from 'lucide-react';
import { validSettings, type Settings } from '../../settings';
import type { Data } from '../../backup';
import { SectionCard } from '../../components/SectionCard';
import { SettingsActions, SettingsHeader, SettingsMenuItem } from '../../components/SettingsUI';
import { OptionsEditor } from '../../components/OptionsEditor';
import type { RubricProps } from './types';
import { BrandingSettings } from './BrandingSettings';
import { AccommodationSettings } from './AccommodationSettings';
import { ScheduleSettings } from './ScheduleSettings';
import { PlatformsSettings } from './PlatformsSettings';
import { AppearanceSettings } from './AppearanceSettings';
import { BackupSettings } from './BackupSettings';

type Rubric = {
  title: string;
  Icon: typeof House;
  description: string;
  /** Absent pour la sauvegarde, qui enregistre immédiatement sans brouillon. */
  Editor?: ComponentType<RubricProps>;
};

const OptionsSettings = ({ s, change, data }: RubricProps) => (
  <OptionsEditor
    options={s.options}
    bookings={data.bookings}
    change={(v) => change('options', v)}
  />
);

const BACKUP = 'Sauvegarde et restauration';
const rubrics: Rubric[] = [
  {
    title: 'Identité visuelle',
    Icon: BadgeCheck,
    description: 'Nom, hébergement et logo',
    Editor: BrandingSettings,
  },
  {
    title: 'Configuration de l’hébergement',
    Icon: House,
    description: 'Capacité et durée minimale',
    Editor: AccommodationSettings,
  },
  {
    title: 'Horaires des séjours',
    Icon: Clock,
    description: 'Arrivée, départ et préparation',
    Editor: ScheduleSettings,
  },
  {
    title: 'Plateformes de réservation',
    Icon: Globe,
    description: 'Plateformes et couleurs',
    Editor: PlatformsSettings,
  },
  {
    title: 'Apparence',
    Icon: Palette,
    description: 'Thèmes et couleurs',
    Editor: AppearanceSettings,
  },
  { title: BACKUP, Icon: Database, description: 'Sauvegarde et récupération' },
  {
    title: 'Options de l’hébergement',
    Icon: ListChecks,
    description: 'Équipements et prestations complémentaires',
    Editor: OptionsSettings,
  },
];
// Menu trié alphabétiquement (locale française).
const menu = [...rubrics].sort((a, b) => a.title.localeCompare(b.title, 'fr'));

export function SettingsPage({
  data,
  save,
  onDirtyChange,
}: {
  data: Data;
  save: (d: Data) => void;
  /** Signale les modifications non enregistrées (mise à jour depuis un autre onglet, AUD-02). */
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [s, setS] = useState(structuredClone(data.settings)),
    [tab, setTab] = useState(''),
    [msg, setMsg] = useState(''),
    [restoreKey, setRestoreKey] = useState(0);
  const dirty = JSON.stringify(s) !== JSON.stringify(data.settings);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  const back = () => {
    if (dirty && !confirm('Abandonner les modifications non enregistrées ?')) return;
    setS(structuredClone(data.settings));
    setTab('');
    setRestoreKey((k) => k + 1);
    setMsg('');
  };
  const change = <K extends keyof Settings>(k: K, v: Settings[K]) =>
    setS((x) => ({
      ...x,
      [k]: v,
      ...(k === 'capacity' && typeof v === 'number'
        ? { adults: Math.min(x.adults, v), children: Math.min(x.children, v) }
        : {}),
    }));
  const commit = (d: Data) => {
    try {
      save(d);
      setMsg('Paramètres enregistrés.');
    } catch (e) {
      setMsg('Enregistrement impossible. ' + (e as Error).message);
    }
  };
  const rubric = rubrics.find((r) => r.title === tab);
  return (
    <>
      <h1>Paramètres</h1>
      {!rubric ? (
        <SectionCard title="Configuration">
          {menu.map((r) => (
            <SettingsMenuItem
              key={r.title}
              title={r.title}
              Icon={r.Icon}
              description={r.description}
              onClick={() => {
                setTab(r.title);
                setMsg('');
              }}
            />
          ))}
        </SectionCard>
      ) : (
        <SectionCard
          title={rubric.title}
          className="settings-page"
          action={<SettingsHeader back={back} />}
        >
          {rubric.Editor ? (
            <>
              <rubric.Editor s={s} setS={setS} change={change} data={data} />
              <SettingsActions
                disabled={!validSettings(s)}
                save={() => commit({ ...data, settings: s })}
              />
              {!validSettings(s) && (
                <p role="alert">
                  Vérifiez les valeurs : capacité et adultes positifs, adultes et enfants au maximum
                  égaux à la capacité totale, durée minimale positive, couleurs et noms valides.
                </p>
              )}
            </>
          ) : (
            <BackupSettings
              data={data}
              save={save}
              onRestored={setS}
              setMsg={setMsg}
              restoreKey={restoreKey}
            />
          )}
          <p role="status">{msg}</p>
        </SectionCard>
      )}
    </>
  );
}
