import { useEffect, useMemo, useRef, useState } from 'react';
// Version du produit à quatre segments (AB14) : source unique, manifeste à la racine du dépôt.
import productManifest from '../../../version.json';
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  CalendarDays,
  ChartColumn,
  House,
  List,
  ListTodo,
  LogOut,
  Settings as SettingsIcon,
} from 'lucide-react';
import type { Data } from '../backup';
import type { DataSource } from '../repositories/dataSource';
import type { ApiClient } from '../api/client';
import { apiRevenueSource } from '../api/revenueSource';
import { legacyEntries } from '../legacy/localData';
import { backupApi } from '../api/backups';
import type { ServerProblem } from '../api/status';
import { useServerStatus } from '../api/useServerStatus';
import { signOut } from '../api/signOut';
import { ServerBanners } from '../components/ServerBanners';
import { type Booking, canSave, startOf } from '@monptisejour/shared/domain';
import { newId } from '@monptisejour/shared/ids';
import { SettingsContext } from './SettingsContext';
import { legacyRubrics, paths, sectionOf, sectionPaths, type Section } from './paths';
import { faviconFor } from './favicon';
import { useAppData } from '../hooks/useAppData';
import { useClock } from '../hooks/useClock';
import { DEMO_CLOCK, DEMO_MODE } from './mode';
import type { WallClock } from '@monptisejour/shared/clock';
import { allowPageUnload, useBack } from '../hooks/useUnsavedChangesGuard';
import { HomePage } from '../pages/HomePage';
import { CalendarPage } from '../pages/CalendarPage';
import { ReservationsPage } from '../pages/ReservationsPage';
import { ReservationDetailPage } from '../pages/ReservationDetailPage';
import { ReservationFormPage } from '../pages/ReservationFormPage';
import { ReservationPricingPage } from '../pages/ReservationPricingPage';
import { ReservationChecklistPage } from '../pages/ReservationChecklistPage';
import { checklistApi, type ChecklistApi } from '../api/checklistSync';
import { RevenuePage, revenueTabs, type RevenueFilters } from '../pages/RevenuePage';
import { SettingsPage, rubricSlugs } from '../pages/settings/SettingsPage';
import { tasksApi } from '../api/tasksSync';
import {
  badgeText,
  DEFAULT_TASK_VIEW,
  openLabel,
  type Task,
  taskCounts,
} from '@monptisejour/shared/tasks';
import { TasksProvider, useTasks } from './TasksContext';
import { type TaskListState, TasksPage } from '../pages/TasksPage';
import { TaskFormPage } from '../pages/TaskFormPage';

const menu: { p: Section; I: typeof House }[] = [
  { p: 'Accueil', I: House },
  { p: 'Calendrier', I: CalendarDays },
  { p: 'Réservations', I: List },
  { p: 'Revenus', I: ChartColumn },
  // Gestion des tâches (V0.9.3.0, T7) : avant Paramètres, seulement si elle est activée.
  { p: 'Tâches', I: ListTodo },
  { p: 'Paramètres', I: SettingsIcon },
];
/** Contexte initial de la liste des tâches (T5) : À réaliser, aucune recherche, cartes dépliées. */
const INITIAL_TASK_LIST: TaskListState = { ...DEFAULT_TASK_VIEW, collapsed: [] };

/**
 * Coque de l'application : en-tête, navigation et routes (AUD-08, AUD-11). L'état d'interface
 * conservé entre les pages (filtres, mois, horloge) reste ici.
 */
export function App({
  initial,
  source,
  server,
}: {
  initial: Data;
  source: DataSource;
  /** Client de l'API (V0.4.1.0) ; seul mode de données depuis V0.4.6.0. */
  server: ApiClient;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Horloge réelle de l'hébergement (AUD-04) ; en démonstration, heure simulée du serveur, relevée
  // à chaque contrôle et déplaçable depuis l'Accueil (V0.4.6.1, D3).
  const realClock = useClock();
  const [demoClock, setDemoClock] = useState<WallClock>(DEMO_CLOCK);
  const { date, time } = DEMO_MODE ? demoClock : realClock;
  const [month, setMonth] = useState(() => new Date(date.slice(0, 7) + '-01T12:00')),
    // Filtres de plateforme (V0.2.9.5, H1) : null = toutes les plateformes.
    [cf, setCf] = useState<string | null>(null),
    [lf, setLf] = useState<string | null>(null),
    [filter, setFilter] = useState('future'),
    [query, setQuery] = useState(''),
    [toast, setToast] = useState(''),
    [formDirty, setFormDirty] = useState(false),
    [settingsDirty, setSettingsDirty] = useState(false),
    // Filtres des revenus conservés pendant la navigation (R2).
    [revenueFilters, setRevenueFilters] = useState<RevenueFilters>(() => ({
      year: Number(date.slice(0, 4)),
      platform: null,
      mode: 'activity',
    }));
  // Revenus lus sur le serveur en mode `api` (V0.4.4.0, D2) ; calculés dans le navigateur sinon.
  const revenueSource = useMemo(() => apiRevenueSource(server), [server]);
  // Anciennes données du navigateur (V0.4.6.0, D5) : bandeau tant qu'elles existent.
  const [legacyCount, setLegacyCount] = useState(() => legacyEntries().length);
  // Sauvegardes du serveur en mode `api` (V0.4.5.0).
  const backups = useMemo(() => backupApi(server), [server]);
  // Checklists de préparation (V0.9.2.0).
  const checklists = useMemo(() => checklistApi(server), [server]);
  // Tâches de l'hébergement (V0.9.3.0) et contexte de leur liste, conservé pendant la navigation.
  const tasks = useMemo(() => tasksApi(server), [server]);
  const [taskList, setTaskList] = useState<TaskListState>(INITIAL_TASK_LIST);
  const resetTaskList = () => setTaskList(INITIAL_TASK_LIST);
  // Enregistrement refusé faute de session, rejoué par « Réessayer » après reconnexion (D6).
  const pendingRetry = useRef<(() => Promise<void>) | null>(null);
  const checkServer = useRef<(() => Promise<ServerProblem>) | null>(null);
  const {
    refresh,
    markStale,
    config,
    bookings: all,
    saveBookings: setAll,
    saveData: saveConfig,
    stale,
    externalVersion,
    reloadPage,
  } = useAppData({
    initial,
    source,
    unsaved: formDirty || settingsDirty,
    onPlatformsReset: () => {
      setCf(null);
      setLf(null);
    },
    notify: setToast,
    onRetryable: (retry) => {
      pendingRetry.current = retry;
      void checkServer.current?.();
    },
  });
  // Mode `api` : session, maintenance et accessibilité du serveur (D4 à D6), paramètres modifiés
  // ou réservations modifiés par une autre session (D5 de V0.4.2.0, D3 de V0.4.3.0).
  const status = useServerStatus({
    client: server,
    enabled: true,
    unsaved: formDirty || settingsDirty,
    knownVersions: source.versions ? () => source.versions?.() ?? null : undefined,
    onRemoteChange: (change) =>
      change === 'refresh' ? refresh('Données mises à jour par une autre session.') : markStale(),
  });
  checkServer.current = status.check;
  // Démonstration : heure de l'interface alignée sur celle du serveur à chaque contrôle.
  const serverDate = status.propertyClock?.date;
  const serverTime = status.propertyClock?.time;
  useEffect(() => {
    if (DEMO_MODE && serverDate && serverTime) setDemoClock({ date: serverDate, time: serverTime });
  }, [serverDate, serverTime]);
  /** Déplace l'heure de démonstration sur le serveur, puis relit toutes les données (D2). */
  const adjustDemoClock = async (change: Partial<WallClock>) => {
    const next = { ...demoClock, ...change };
    try {
      const { data } = await server.request<{ propertyClock: WallClock }>('PUT', '/demo/clock', {
        body: { date: next.date, time: next.time },
      });
      setDemoClock({ date: data.propertyClock.date, time: data.propertyClock.time });
      refresh('Heure de démonstration modifiée.');
    } catch {
      setToast('Heure de démonstration non modifiée : serveur injoignable.');
    }
  };
  /** « Réessayer » : contrôle du serveur, puis rejeu de l'enregistrement en attente (D6). */
  const retry = async () => {
    const problem = await status.check();
    const pending = pendingRetry.current;
    if (problem || !pending) return;
    pendingRetry.current = null;
    try {
      await pending();
      setToast('Modifications enregistrées.');
    } catch (e) {
      setToast('Enregistrement impossible. ' + (e as Error).message);
    }
  };
  useEffect(() => {
    document.title = config.appName;
    document.documentElement.style.setProperty('--brand-primary', config.primary);
    document.documentElement.style.setProperty('--brand-nav', config.nav);
    let icon = document.querySelector<HTMLLinkElement>('link[rel=icon]');
    if (!icon) {
      icon = document.createElement('link');
      icon.rel = 'icon';
      document.head.append(icon);
    }
    // Logo personnalisé, sinon icône du produit (V0.9.1.0) : plus jamais d’onglet sans icône.
    const { href, type } = faviconFor(config.logo);
    icon.href = href;
    if (type) icon.type = type;
    else icon.removeAttribute('type');
  }, [config]);
  useEffect(() => {
    // Corps entre accolades : scrollTo renvoie une Promise dans les navigateurs récents, que
    // React prendrait pour une fonction de nettoyage (« destroy is not a function »).
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  const now = date + 'T' + time,
    sorted = [...all].sort((a, b) => startOf(a).localeCompare(startOf(b))),
    section = sectionOf(pathname);
  const open = (r: Booking) => navigate(paths.reservation(r.id));
  /** Enregistre une réservation du formulaire ; false si refusée. */
  const saveReservation = async (draft: Booking) => {
    if (!canSave(draft, all, config)) return false;
    if (draft.id && !all.some((x) => x.id === draft.id)) {
      alert('Enregistrement impossible : cette réservation a été supprimée entre-temps.');
      return false;
    }
    const r = { ...draft, id: draft.id || newId() };
    return setAll(
      [...all.filter((x) => x.id !== r.id), r],
      draft.id ? 'Réservation modifiée.' : 'Réservation créée.',
    );
  };
  return (
    <SettingsContext.Provider value={config}>
      <TasksProvider api={tasks} enabled={config.tasks.enabled} signature={status.tasksSignature}>
        <header>
          <Link to={paths.home} className="brand-home" aria-label="Accueil">
            {config.logo ? (
              <img className="brand-logo" src={config.logo} alt="" />
            ) : (
              <span style={{ fontSize: 34 }} aria-hidden="true">
                ♜
              </span>
            )}
          </Link>
          <div>
            <b>{config.appName}</b>
            <small>
              {config.propertyName} · V{productManifest.version}
            </small>
          </div>
          {status.user?.signOut && (
            <button
              type="button"
              className="sign-out"
              aria-label="Se déconnecter"
              title="Se déconnecter"
              onClick={() => {
                // Saisie en cours : une seule confirmation, rien n'est déconnecté en cas d'annulation.
                if (
                  (formDirty || settingsDirty) &&
                  !confirm(
                    'Des modifications ne sont pas enregistrées. Se déconnecter quand même ?',
                  )
                )
                  return;
                allowPageUnload();
                void signOut();
              }}
            >
              <LogOut size={18} aria-hidden="true" />
              <span>Se déconnecter</span>
            </button>
          )}
        </header>
        <MainNav
          section={section}
          tasksEnabled={config.tasks.enabled}
          onSelect={(p) => {
            // Entrée par le menu : liste « À réaliser », recherche vide, toutes les catégories.
            if (p === 'Tâches') resetTaskList();
            navigate(sectionPaths[p]);
          }}
        />
        <main>
          {DEMO_MODE && (
            <p className="notice" role="note">
              Mode démonstration : données fictives et horloge simulée, enregistrées séparément des
              données réelles.
            </p>
          )}
          <ServerBanners
            problem={status.problem}
            onRetry={() => void retry()}
            returnPath={pathname}
          />
          {legacyCount > 0 && (
            <div className="notice" role="note">
              <p>
                Des données d’une ancienne version sont encore présentes dans ce navigateur. Elles
                ne sont plus utilisées : téléchargez-les, importez-les sur le serveur ou
                supprimez-les.
              </p>
              <button type="button" onClick={() => navigate(paths.settings('backup'))}>
                Gérer ces données
              </button>
            </div>
          )}
          {stale && (
            <div className="notice" role="alert">
              <p>
                Les données ont été modifiées ailleurs (autre onglet ou autre session). Rechargez la
                page pour les afficher ; les modifications non enregistrées de cet onglet seront
                perdues.
              </p>
              <button onClick={reloadPage}>Recharger</button>
            </div>
          )}
          <Routes>
            <Route
              path={paths.home}
              element={
                <HomePage
                  all={all}
                  sorted={sorted}
                  now={now}
                  date={date}
                  time={time}
                  adjustClock={DEMO_MODE ? (c) => void adjustDemoClock(c) : undefined}
                  open={open}
                  checklists={checklists}
                  openPreparation={(r) => navigate(paths.reservationPreparation(r.id))}
                  tasks={{
                    open: (task) => navigate(paths.task(task.id), { state: { from: 'home' } }),
                    seeAll: () => {
                      resetTaskList();
                      navigate(paths.tasks);
                    },
                    create: () => navigate(paths.newTask, { state: { from: 'home' } }),
                  }}
                />
              }
            />
            <Route
              path={paths.calendar}
              element={
                <CalendarPage
                  all={all}
                  sorted={sorted}
                  now={now}
                  date={date}
                  month={month}
                  setMonth={setMonth}
                  platform={cf}
                  setPlatform={setCf}
                  open={open}
                  create={(k) => navigate(paths.newReservation(k))}
                />
              }
            />
            <Route
              path={paths.reservations}
              element={
                <ReservationsPage
                  sorted={sorted}
                  now={now}
                  filter={filter}
                  setFilter={setFilter}
                  query={query}
                  setQuery={setQuery}
                  platform={lf}
                  setPlatform={setLf}
                  open={open}
                  create={() => navigate(paths.newReservation())}
                />
              }
            />
            {['/revenue', '/revenue/:tab'].map((path) => (
              <Route
                key={path}
                path={path}
                element={
                  <RevenueRoute
                    bookings={all}
                    filters={revenueFilters}
                    setFilters={setRevenueFilters}
                    remote={revenueSource}
                  />
                }
              />
            ))}
            {['/reservations/new', '/reservations/:id/edit'].map((path) => (
              <Route
                key={path}
                path={path}
                element={
                  <ReservationFormPage
                    all={all}
                    defaultDate={date}
                    save={saveReservation}
                    onDirtyChange={setFormDirty}
                  />
                }
              />
            ))}
            <Route
              path="/reservations/:id/pricing"
              element={
                <ReservationPricingPage
                  all={all}
                  today={date}
                  save={saveReservation}
                  onDirtyChange={setFormDirty}
                />
              }
            />
            <Route
              path="/reservations/:id/preparation"
              element={<PreparationRoute all={all} now={now} api={checklists} />}
            />
            <Route
              path="/reservations/:id"
              element={
                <DetailRoute
                  all={all}
                  now={now}
                  checklists={checklists}
                  remove={(r) =>
                    setAll(
                      all.filter((x) => x.id !== r.id),
                      'Réservation supprimée.',
                    )
                  }
                />
              }
            />
            <Route
              path={paths.tasks}
              element={
                <TasksPage
                  view={taskList}
                  setView={setTaskList}
                  onCreate={() => navigate(paths.newTask)}
                  onOpen={(task: Task) => navigate(paths.task(task.id))}
                />
              }
            />
            <Route path={paths.newTask} element={<NewTaskRoute onCreated={resetTaskList} />} />
            <Route path="/tasks/:id" element={<TaskRoute />} />
            {['/settings', '/settings/:rubric'].map((path) => (
              <Route
                key={path}
                path={path}
                element={
                  <SettingsRoute
                    externalVersion={externalVersion}
                    data={{ settings: config, bookings: all }}
                    save={saveConfig}
                    onDirtyChange={setSettingsDirty}
                    server={{
                      api: backups,
                      // Restauration ou import : état du serveur (fin de maintenance), puis
                      // relecture complète des données (D6 de V0.4.5.0).
                      onRestored: async (message) => {
                        await checkServer.current?.();
                        refresh(message);
                      },
                      onLegacyChanged: () => setLegacyCount(legacyEntries().length),
                    }}
                  />
                }
              />
            ))}
            <Route path="*" element={<Navigate to={paths.home} replace />} />
          </Routes>
        </main>
        <footer>
          Données enregistrées sur le serveur
          {status.user ? ` · Connecté : ${status.user.name}` : ''}
        </footer>
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </TasksProvider>
    </SettingsContext.Provider>
  );
}

/**
 * Navigation principale : l'entrée « Tâches » (seulement si activée) porte le nombre de tâches à
 * réaliser (T17) : badge absent à zéro ou avant le premier chargement, « 99+ » au-delà de 99,
 * nombre réel pour les lecteurs d'écran ; même liste que la page Tâches et le tableau de bord.
 */
function MainNav({
  section,
  tasksEnabled,
  onSelect,
}: {
  section: Section | undefined;
  tasksEnabled: boolean;
  onSelect: (p: Section) => void;
}) {
  const store = useTasks();
  const open = store.status === 'ready' ? taskCounts(store.tasks).open : 0;
  const badge = badgeText(open);
  return (
    <nav aria-label="Navigation principale">
      {menu
        .filter(({ p }) => p !== 'Tâches' || tasksEnabled)
        .map(({ p, I }) => (
          <button
            key={p}
            className={section === p ? 'active' : ''}
            aria-current={section === p ? 'page' : undefined}
            onClick={() => onSelect(p)}
          >
            <I className="nav-icon" />
            <span>{p}</span>
            {p === 'Tâches' && badge && (
              <>
                <span className="nav-badge" aria-hidden="true">
                  {badge}
                </span>
                <span className="visually-hidden">, {openLabel(open)}</span>
              </>
            )}
          </button>
        ))}
    </nav>
  );
}

/** Création d'une tâche : retour à l'origine (liste, filtres réinitialisés, ou tableau de bord). */
function NewTaskRoute({ onCreated }: { onCreated: () => void }) {
  const location = useLocation();
  const fromHome = (location.state as { from?: string } | null)?.from === 'home';
  const back = useBack(fromHome ? paths.home : paths.tasks);
  return (
    <TaskFormPage
      onBack={back}
      onSaved={() => {
        if (!fromHome) onCreated();
        back();
      }}
    />
  );
}

/** Fiche d'une tâche : retour à l'origine, contexte de la liste conservé. */
function TaskRoute() {
  const { id = '' } = useParams();
  const back = useBack(paths.tasks);
  return <TaskFormPage key={id} id={id} onBack={back} onSaved={back} />;
}

/** Onglet des revenus d'après l'adresse ; onglet inconnu → synthèse. */
function RevenueRoute(props: Omit<Parameters<typeof RevenuePage>[0], 'tab'>) {
  const { tab } = useParams();
  const found = revenueTabs.find((t) => t.slug === tab);
  if (tab !== undefined && !found) return <Navigate to={paths.revenue()} replace />;
  return <RevenuePage tab={found?.tab ?? 'summary'} {...props} />;
}

function PreparationRoute({ all, now, api }: { all: Booking[]; now: string; api: ChecklistApi }) {
  const { id = '' } = useParams();
  const back = useBack(paths.reservation(id));
  return (
    <ReservationChecklistPage
      booking={all.find((r) => r.id === id)}
      now={now}
      api={api}
      onBack={back}
    />
  );
}

function DetailRoute({
  all,
  now,
  checklists,
  remove,
}: {
  all: Booking[];
  now: string;
  checklists: ChecklistApi;
  remove: (r: Booking) => Promise<boolean>;
}) {
  const navigate = useNavigate();
  const { id = '' } = useParams();
  const back = useBack(paths.reservations);
  return (
    <ReservationDetailPage
      booking={all.find((r) => r.id === id)}
      now={now}
      onEdit={(r) => navigate(paths.editReservation(r.id))}
      onEditPricing={(r) => navigate(paths.reservationPricing(r.id))}
      checklists={checklists}
      onPreparation={(r) => navigate(paths.reservationPreparation(r.id))}
      onBack={back}
      onDelete={(r) => {
        void remove(r).then((removed) => {
          if (removed) back();
        });
      }}
    />
  );
}

function SettingsRoute({
  externalVersion,
  ...props
}: Omit<Parameters<typeof SettingsPage>[0], 'rubric' | 'onSelect' | 'onBack'> & {
  externalVersion: number;
}) {
  const navigate = useNavigate();
  const { rubric } = useParams();
  if (rubric !== undefined && Object.hasOwn(legacyRubrics, rubric))
    return <Navigate to={paths.settings(legacyRubrics[rubric])} replace />;
  if (rubric !== undefined && !rubricSlugs.includes(rubric))
    return <Navigate to={paths.settings()} replace />;
  return (
    // Recréé à chaque rubrique et à chaque mise à jour venue d'un autre onglet.
    <SettingsPage
      key={`${externalVersion}-${rubric ?? ''}`}
      rubric={rubric}
      onSelect={(slug) => navigate(paths.settings(slug))}
      onBack={() => navigate(paths.settings())}
      {...props}
    />
  );
}
