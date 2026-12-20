import { type ComponentType, useEffect, useState } from 'react';
import { useUnsavedChangesGuard } from '../../hooks/useUnsavedChangesGuard';
import {
  ClipboardCheck,
  Clock,
  Database,
  Euro,
  Globe,
  House,
  ListChecks,
  ListTodo,
  Palette,
} from 'lucide-react';
import { validSettings, type Settings } from '@monptisejour/shared/settings';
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
import { BackupSettings, type ServerBackupsAccess } from './BackupSettings';
import { PricingSettings } from './PricingSettings';
import { PreparationSettings } from './PreparationSettings';
import { TasksSettings } from './TasksSettings';

type Rubric = {
  title: string;
  /** Segment d'adresse : /settings/<slug>. */
  slug: string;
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

/**
 * Rubrique « Apparence et identité » (V0.9.1.0, décision E5) : anciennes rubriques Identité
 * visuelle (nom, hébergement, logo) puis Apparence (thèmes, couleurs, aperçu), un seul
 * enregistrement. L'ancienne adresse `/settings/branding` y redirige (`legacyRubrics`).
 */
const AppearanceIdentitySettings = (props: RubricProps) => (
  <>
    <BrandingSettings {...props} />
    <AppearanceSettings {...props} />
  </>
);

const BACKUP = 'Sauvegarde et restauration';
const rubrics: Rubric[] = [
  {
    title: 'Configuration de l’hébergement',
    slug: 'accommodation',
    Icon: House,
    description: 'Capacité et durée minimale',
    Editor: AccommodationSettings,
  },
  {
    title: 'Horaires des séjours',
    slug: 'schedule',
    Icon: Clock,
    description: 'Arrivée, départ et préparation',
    Editor: ScheduleSettings,
  },
  {
    title: 'Plateformes de réservation',
    slug: 'platforms',
    Icon: Globe,
    description: 'Plateformes et couleurs',
    Editor: PlatformsSettings,
  },
  {
    title: 'Apparence et identité',
    slug: 'appearance',
    Icon: Palette,
    description: 'Nom, logo, thèmes et couleurs',
    Editor: AppearanceIdentitySettings,
  },
  {
    title: 'Préparation de l’hébergement',
    slug: 'preparation',
    Icon: ClipboardCheck,
    description: 'Checklist des tâches avant l’arrivée des voyageurs',
    Editor: PreparationSettings,
  },
  {
    title: 'Gestion des tâches',
    slug: 'tasks',
    Icon: ListTodo,
    description: 'Activation et catégories des tâches',
    Editor: TasksSettings,
  },
  { title: BACKUP, slug: 'backup', Icon: Database, description: 'Sauvegarde et récupération' },
  {
    title: 'Tarification',
    slug: 'pricing',
    Icon: Euro,
    description: 'Tarifs, commissions et taxe de séjour',
    Editor: PricingSettings,
  },
  {
    title: 'Options de l’hébergement',
    slug: 'options',
    Icon: ListChecks,
    description: 'Équipements et prestations complémentaires',
    Editor: OptionsSettings,
  },
];
// Menu trié alphabétiquement (locale française).
const menu = [...rubrics].sort((a, b) => a.title.localeCompare(b.title, 'fr'));
export const rubricSlugs = rubrics.map((r) => r.slug);

/**
 * Paramètres : menu (/settings) ou rubrique (/settings/<slug>). Le composant est recréé à chaque
 * changement d'adresse : quitter une rubrique abandonne son brouillon, après confirmation
 * s'il contient des modifications (AUD-21).
 */
export function SettingsPage({
  rubric: slug,
  onSelect,
  onBack,
  data,
  save,
  onDirtyChange,
  server,
}: {
  /** Rubrique affichée ; absente pour le menu. */
  rubric?: string;
  onSelect: (slug: string) => void;
  /** Retour au menu. */
  onBack: () => void;
  data: Data;
  /** Enregistre les données ; rejette avec le motif en cas d'échec. */
  save: (d: Data) => Promise<void>;
  /** Signale les modifications non enregistrées (mise à jour depuis un autre onglet, AUD-02). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Sauvegardes du serveur (V0.4.5.0). */
  server: ServerBackupsAccess;
}) {
  const [s, setS] = useState(structuredClone(data.settings)),
    [msg, setMsg] = useState('');
  const dirty = JSON.stringify(s) !== JSON.stringify(data.settings);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);
  useUnsavedChangesGuard(dirty, 'Abandonner les modifications non enregistrées ?');
  const change = <K extends keyof Settings>(k: K, v: Settings[K]) =>
    setS((x) => ({
      ...x,
      [k]: v,
      ...(k === 'capacity' && typeof v === 'number'
        ? { adults: Math.min(x.adults, v), children: Math.min(x.children, v) }
        : {}),
    }));
  const commit = async (d: Data) => {
    try {
      await save(d);
      setMsg('Paramètres enregistrés.');
    } catch (e) {
      setMsg('Enregistrement impossible. ' + (e as Error).message);
    }
  };
  const rubric = rubrics.find((r) => r.slug === slug);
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
              onClick={() => onSelect(r.slug)}
            />
          ))}
        </SectionCard>
      ) : (
        <SectionCard
          title={rubric.title}
          className="settings-page"
          action={<SettingsHeader back={onBack} />}
        >
          {rubric.Editor ? (
            <>
              <rubric.Editor s={s} setS={setS} change={change} data={data} />
              <SettingsActions
                disabled={!validSettings(s)}
                save={() => void commit({ ...data, settings: s })}
              />
              {!validSettings(s) && (
                <p role="alert">
                  Vérifiez les valeurs : capacité et adultes positifs, adultes et enfants au maximum
                  égaux à la capacité totale, durée minimale positive, couleurs et noms valides,
                  montants et taux de tarification valides, années de taxe de séjour distinctes
                  (2000 à 2100).
                </p>
              )}
            </>
          ) : (
            <BackupSettings server={server} />
          )}
          <p role="status">{msg}</p>
        </SectionCard>
      )}
    </>
  );
}
