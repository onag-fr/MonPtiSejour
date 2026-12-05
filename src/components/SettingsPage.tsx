import {
  BadgeCheck,
  House,
  Clock,
  Globe,
  Palette,
  Database,
  Trash2,
  Download,
  Upload,
  Users,
  User,
  Smile,
  Baby,
  CarFront,
  Moon,
  LogIn,
  LogOut,
  Timer,
  AppWindow,
  Image,
  ListChecks,
  ExternalLink,
} from 'lucide-react';
import { OptionsEditor } from './OptionsEditor';
import { LogoPicker } from './LogoPicker';
import { SettingsField } from './SettingsField';
import { ColorPicker } from './ColorPicker';
import { SettingsHeader, SettingsActions, SettingsMenuItem, ThemeCard } from './SettingsUI';
import { InfoPanel } from './InfoPanel';
import { useState, useRef } from 'react';
import {
  defaults,
  validSettings,
  safeManagementUrl,
  validManagementUrl,
  type Settings,
} from '../settings';
import { type Data, downloadBackup, parseBackup } from '../backup';
import { newId } from '../ids';
import { SectionCard } from './SectionCard';
export function SettingsPage({ data, save }: { data: Data; save: (d: Data) => void }) {
  const [s, setS] = useState(structuredClone(data.settings)),
    [tab, setTab] = useState(''),
    [msg, setMsg] = useState(''),
    [restore, setRestore] = useState<Data | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(s) !== JSON.stringify(data.settings);
  const back = () => {
    if (dirty && !confirm('Abandonner les modifications non enregistrées ?')) return;
    setS(structuredClone(data.settings));
    setTab('');
    setRestore(null);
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
  const times = Array.from(
    { length: 96 },
    (_, i) =>
      `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`,
  );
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
  const durationLabel = (m: number) =>
    m === 0
      ? 'Aucune alerte'
      : `${Math.floor(m / 60) ? Math.floor(m / 60) + ' h' : ''}${m % 60 ? ' ' + (m % 60) + ' min' : ''}`.trim();
  const tabs = [
    'Identité visuelle',
    'Configuration de l’hébergement',
    'Horaires des séjours',
    'Plateformes de réservation',
    'Apparence',
    'Sauvegarde et restauration',
    'Options de l’hébergement',
  ];
  const commit = (d: Data) => {
    try {
      save(d);
      setMsg('Paramètres enregistrés.');
    } catch {
      setMsg('Enregistrement impossible : espace de stockage insuffisant ou données invalides.');
    }
  };
  return (
    <>
      <h1>Paramètres</h1>
      {!tab ? (
        <SectionCard title="Configuration">
          {tabs
            .map((_, i) => i)
            .sort((a, b) => tabs[a].localeCompare(tabs[b], 'fr'))
            .map((i) => {
              const t = tabs[i];
              return (
                <SettingsMenuItem
                  key={t}
                  title={t}
                  Icon={[BadgeCheck, House, Clock, Globe, Palette, Database, ListChecks][i]}
                  description={
                    [
                      'Nom, hébergement et logo',
                      'Capacité et durée minimale',
                      'Arrivée, départ et préparation',
                      'Plateformes et couleurs',
                      'Thèmes et couleurs',
                      'Sauvegarde et récupération',
                      'Équipements et prestations complémentaires',
                    ][i]
                  }
                  onClick={() => {
                    setTab(t);
                    setMsg('');
                  }}
                />
              );
            })}
        </SectionCard>
      ) : (
        <SectionCard title={tab} className="settings-page" action={<SettingsHeader back={back} />}>
          {tab === tabs[0] && (
            <div className="settings-fields branding-fields">
              <SettingsField
                label="Nom de l’application"
                Icon={AppWindow}
                description="Nom affiché dans l’en-tête et l’onglet du navigateur."
              >
                <input
                  aria-label="Nom de l’application"
                  value={s.appName}
                  onChange={(e) => change('appName', e.target.value)}
                />
              </SettingsField>
              <SettingsField
                label="Nom de l’hébergement"
                Icon={House}
                description="Nom utilisé dans les impressions et les partages."
              >
                <input
                  aria-label="Nom de l’hébergement"
                  value={s.propertyName}
                  onChange={(e) => change('propertyName', e.target.value)}
                />
              </SettingsField>
              <div className="branding-logo-heading">
                <Image size={20} aria-hidden="true" />
                <span className="settings-field-text">
                  <strong>Logo de l’application</strong>
                  <small>PNG, JPEG ou WebP — 2 Mo maximum.</small>
                </span>
              </div>
              <LogoPicker value={s.logo} onChange={(v) => change('logo', v)} />
            </div>
          )}
          {tab === tabs[1] && (
            <div className="settings-fields">
              {num('capacity', 'Capacité totale', Users, 'Adultes et enfants, hors bébés')}
              {num('adults', 'Nombre maximal d’adultes', User)}
              {num('children', 'Nombre maximal d’enfants', Smile)}
              {num('babies', 'Nombre maximal de bébés', Baby)}
              {num('vehicles', 'Nombre maximal de véhicules', CarFront)}
              {num('minNights', 'Durée minimale d’un séjour (nuits)', Moon)}
            </div>
          )}
          {tab === tabs[2] && (
            <div className="settings-fields">
              {timeField('arrival', 'Heure d’arrivée par défaut', LogIn)}
              {timeField('departure', 'Heure de départ par défaut', LogOut)}
              <SettingsField
                label="Temps minimal de préparation du gîte"
                Icon={Timer}
                description="Déclenche une alerte si le temps disponible est insuffisant."
              >
                <select
                  aria-label="Temps minimal de préparation du gîte"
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
          )}
          {tab === tabs[3] && (
            <>
              {s.platforms.map((p) => (
                <div className="platform-editor" key={p.id}>
                  <label className="field">
                    Nom de la plateforme
                    <input
                      value={p.name}
                      onChange={(e) =>
                        change(
                          'platforms',
                          s.platforms.map((x) =>
                            x.id === p.id ? { ...x, name: e.target.value } : x,
                          ),
                        )
                      }
                    />
                  </label>
                  <div>
                    <span className="settings-label">Couleur</span>
                    <ColorPicker
                      label={'Couleur ' + p.name}
                      value={p.color}
                      onChange={(v) =>
                        change(
                          'platforms',
                          s.platforms.map((x) => (x.id === p.id ? { ...x, color: v } : x)),
                        )
                      }
                    />
                  </div>
                  <label className="platform-active">
                    <input
                      type="checkbox"
                      checked={p.active}
                      onChange={(e) =>
                        change(
                          'platforms',
                          s.platforms.map((x) =>
                            x.id === p.id ? { ...x, active: e.target.checked } : x,
                          ),
                        )
                      }
                    />{' '}
                    Active
                  </label>
                  <button
                    className="settings-icon delete-platform"
                    aria-label={'Supprimer ' + p.name}
                    title={
                      data.bookings.some((r) => r.platform === p.id)
                        ? 'Plateforme utilisée : désactivez-la plutôt'
                        : 'Supprimer'
                    }
                    onClick={() => {
                      if (data.bookings.some((r) => r.platform === p.id)) {
                        alert(
                          'La plateforme « ' +
                            p.name +
                            ' » est associée à une ou plusieurs réservations et ne peut pas être supprimée. Vous pouvez toutefois la désactiver.',
                        );
                        return;
                      }
                      if (confirm('Supprimer ' + p.name + ' ?'))
                        change(
                          'platforms',
                          s.platforms.filter((x) => x.id !== p.id),
                        );
                    }}
                  >
                    <Trash2 size={18} />
                  </button>
                  <div className="platform-url">
                    <label className="field">
                      URL de gestion (facultative)
                      <input
                        type="url"
                        placeholder="https://…"
                        value={p.managementUrl ?? ''}
                        aria-invalid={!validManagementUrl(p.managementUrl)}
                        onChange={(e) =>
                          change(
                            'platforms',
                            s.platforms.map((x) =>
                              x.id === p.id ? { ...x, managementUrl: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    </label>
                    {safeManagementUrl(p.managementUrl) && (
                      <a
                        href={safeManagementUrl(p.managementUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={'Ouvrir ' + p.name}
                      >
                        <ExternalLink size={18} />
                      </a>
                    )}
                    {!validManagementUrl(p.managementUrl) && (
                      <small className="url-error">Saisissez une URL HTTP ou HTTPS valide.</small>
                    )}
                  </div>
                </div>
              ))}
              <button
                onClick={() =>
                  change('platforms', [
                    ...s.platforms,
                    {
                      id: newId(),
                      name: 'Nouvelle plateforme ' + (s.platforms.length + 1),
                      color: '#64748b',
                      active: true,
                    },
                  ])
                }
              >
                + Ajouter une plateforme
              </button>
            </>
          )}
          {tab === tabs[4] && (
            <>
              <InfoPanel title="Thèmes prédéfinis" icon="info">
                <div className="theme-grid">
                  {[
                    ['Vert naturel', '#52715f', '#24332c'],
                    ['Bleu ardoise', '#52789a', '#253746'],
                    ['Terracotta', '#ad7259', '#49332b'],
                    ['Violet', '#80639d', '#382b47'],
                    ['Anthracite', '#64748b', '#24282e'],
                  ].map(([n, p, v]) => (
                    <ThemeCard
                      key={n}
                      name={n}
                      primary={p}
                      nav={v}
                      selected={s.primary.toLowerCase() === p && s.nav.toLowerCase() === v}
                      onClick={() => setS((x) => ({ ...x, primary: p, nav: v }))}
                    />
                  ))}
                </div>
              </InfoPanel>
              <InfoPanel title="Personnalisation des couleurs" icon="info">
                <div className="appearance-colors">
                  <div>
                    Couleur principale
                    <ColorPicker
                      label="Couleur principale"
                      value={s.primary}
                      initial={defaults.primary}
                      onChange={(v) => change('primary', v)}
                    />
                  </div>
                  <div>
                    Couleur de navigation
                    <ColorPicker
                      label="Navigation"
                      value={s.nav}
                      initial={defaults.nav}
                      onChange={(v) => change('nav', v)}
                    />
                  </div>
                </div>
              </InfoPanel>
              <InfoPanel title="Aperçu de l’application" icon="info">
                <div className="theme-preview">
                  <div className="preview-nav">
                    <span style={{ background: s.nav, color: 'white' }}>Accueil</span> Calendrier ·
                    Réservations · Paramètres
                  </div>
                  <div className="preview-panel">
                    <b>Le gîte est actuellement</b>
                    <p style={{ color: '#247650' }}>Disponible</p>
                    <span
                      className="preview-action"
                      style={{ background: s.primary, color: 'white' }}
                    >
                      + Créer une réservation
                    </span>
                  </div>
                </div>
              </InfoPanel>
              <button
                onClick={() =>
                  setS((x) => ({ ...x, primary: defaults.primary, nav: defaults.nav }))
                }
              >
                Réinitialiser le thème
              </button>
            </>
          )}
          {tab === tabs[6] && (
            <OptionsEditor
              options={s.options}
              bookings={data.bookings}
              change={(v) => change('options', v)}
            />
          )}
          {tab === tabs[5] ? (
            <>
              <InfoPanel title="Sauvegarde des données" icon="info">
                <p>
                  La sauvegarde contient toutes les réservations et les paramètres. Conservez-la en
                  lieu sûr.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    downloadBackup(data);
                    setMsg('Téléchargement de la sauvegarde lancé.');
                  }}
                >
                  <Download size={16} /> Sauvegarder
                </button>
              </InfoPanel>
              <InfoPanel title="Restauration des données" icon="info">
                <p>
                  Restaurer les données à partir d’un fichier JSON. Les données actuelles seront
                  remplacées après confirmation ; une sauvegarde de sécurité des données actuelles
                  est téléchargée au préalable.
                </p>
                <button className="primary" onClick={() => fileRef.current?.click()}>
                  <Upload size={16} /> Restaurer
                </button>
                <input
                  ref={fileRef}
                  hidden
                  type="file"
                  accept=".json,application/json"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    setRestore(null);
                    try {
                      if (f) setRestore(parseBackup(await f.text()));
                    } catch {
                      setMsg('Sauvegarde invalide ou incompatible.');
                    }
                  }}
                />
                {restore && (
                  <>
                    <p>
                      {restore.bookings.length} réservation(s) · {restore.settings.propertyName}
                    </p>
                    <button
                      onClick={() => {
                        if (confirm('Remplacer toutes les données actuelles ?')) {
                          downloadBackup(data);
                          try {
                            save(restore);
                            setS(restore.settings);
                            setRestore(null);
                            setMsg(
                              'Données restaurées. Une sauvegarde de sécurité des données précédentes a été téléchargée.',
                            );
                          } catch {
                            setMsg('Restauration impossible.');
                          }
                        }
                      }}
                    >
                      Confirmer la restauration
                    </button>
                  </>
                )}
              </InfoPanel>
            </>
          ) : (
            <>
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
          )}
          <p role="status">{msg}</p>
        </SectionCard>
      )}
    </>
  );
}
