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
import { CalendarDays, ChartColumn, House, List, Settings as SettingsIcon } from 'lucide-react';
import type { Data } from '../backup';
import type { DataSource } from '../repositories/dataSource';
import type { ApiClient } from '../api/client';
import { apiRevenueSource } from '../api/revenueSource';
import { backupApi } from '../api/backups';
import type { ServerProblem } from '../api/status';
import { useServerStatus } from '../api/useServerStatus';
import { ServerBanners } from '../components/ServerBanners';
import { type Booking, canSave, startOf } from '@monptisejour/shared/domain';
import { newId } from '@monptisejour/shared/ids';
import { SettingsContext } from './SettingsContext';
import { paths, sectionOf, sectionPaths, type Section } from './paths';
import { useAppData } from '../hooks/useAppData';
import { useClock } from '../hooks/useClock';
import { DEMO_CLOCK, DEMO_MODE } from './mode';
import { useBack } from '../hooks/useUnsavedChangesGuard';
import { HomePage } from '../pages/HomePage';
import { CalendarPage } from '../pages/CalendarPage';
import { ReservationsPage } from '../pages/ReservationsPage';
import { ReservationDetailPage } from '../pages/ReservationDetailPage';
import { ReservationFormPage } from '../pages/ReservationFormPage';
import { ReservationPricingPage } from '../pages/ReservationPricingPage';
import { RevenuePage, revenueTabs, type RevenueFilters } from '../pages/RevenuePage';
import { SettingsPage, rubricSlugs } from '../pages/settings/SettingsPage';

/** Client inactif du mode local (jamais appelé : surveillance désactivée). */
const NO_SERVER: ApiClient = {
  request: () => Promise.reject(Error('Aucun serveur en mode local')),
  get: () => Promise.reject(Error('Aucun serveur en mode local')),
};

const menu: { p: Section; I: typeof House }[] = [
  { p: 'Accueil', I: House },
  { p: 'Calendrier', I: CalendarDays },
  { p: 'Réservations', I: List },
  { p: 'Revenus', I: ChartColumn },
  { p: 'Paramètres', I: SettingsIcon },
];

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
  /** Client de l'API en mode `api` (V0.4.1.0) ; absent : mode local, sans serveur. */
  server?: ApiClient;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Horloge réelle de l'hébergement ; simulée et réglable en démonstration (AUD-04).
  const { date, time, adjust: adjustClock } = useClock(DEMO_MODE ? DEMO_CLOCK : undefined);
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
  const revenueSource = useMemo(() => (server ? apiRevenueSource(server) : undefined), [server]);
  // Sauvegardes du serveur en mode `api` (V0.4.5.0).
  const backups = useMemo(() => (server ? backupApi(server) : undefined), [server]);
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
    client: server ?? NO_SERVER,
    enabled: !!server,
    unsaved: formDirty || settingsDirty,
    knownVersions: source.versions ? () => source.versions?.() ?? null : undefined,
    onRemoteChange: (change) =>
      change === 'refresh' ? refresh('Données mises à jour par une autre session.') : markStale(),
  });
  checkServer.current = status.check;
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
    if (config.logo) icon.href = config.logo;
    else icon.remove();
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
      </header>
      <nav aria-label="Navigation principale">
        {menu.map(({ p, I }) => (
          <button
            key={p}
            className={section === p ? 'active' : ''}
            aria-current={section === p ? 'page' : undefined}
            onClick={() => navigate(sectionPaths[p])}
          >
            <I className="nav-icon" />
            <span>{p}</span>
          </button>
        ))}
      </nav>
      <main>
        {DEMO_MODE && (
          <p className="notice" role="note">
            Mode démonstration : données fictives et horloge simulée, enregistrées séparément des
            données réelles.
          </p>
        )}
        {server && (
          <ServerBanners
            problem={status.problem}
            onRetry={() => void retry()}
            returnPath={pathname}
          />
        )}
        {stale && (
          <div className="notice" role="alert">
            {server ? (
              <p>
                Les données ont été modifiées ailleurs (autre onglet ou autre session). Rechargez la
                page pour les afficher ; les modifications non enregistrées de cet onglet seront
                perdues.
              </p>
            ) : (
              <p>
                Les données ont été modifiées dans un autre onglet. Rechargez la page pour les
                afficher ; les modifications non enregistrées de cet onglet seront perdues.
              </p>
            )}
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
                adjustClock={adjustClock}
                open={open}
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
                  today={date}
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
            path="/reservations/:id"
            element={
              <DetailRoute
                all={all}
                now={now}
                remove={(r) =>
                  setAll(
                    all.filter((x) => x.id !== r.id),
                    'Réservation supprimée.',
                  )
                }
              />
            }
          />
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
                  server={
                    backups && {
                      api: backups,
                      // Restauration ou import : état du serveur (fin de maintenance), puis
                      // relecture complète des données (D6).
                      onRestored: async (message) => {
                        await checkServer.current?.();
                        refresh(message);
                      },
                    }
                  }
                />
              }
            />
          ))}
          <Route path="*" element={<Navigate to={paths.home} replace />} />
        </Routes>
      </main>
      <footer>
        {server
          ? 'Données enregistrées sur le serveur'
          : 'Stockage local · Données propres à ce navigateur'}
        {server && status.user ? ` · Connecté : ${status.user.name}` : ''}
      </footer>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </SettingsContext.Provider>
  );
}

/** Onglet des revenus d'après l'adresse ; onglet inconnu → synthèse. */
function RevenueRoute(props: Omit<Parameters<typeof RevenuePage>[0], 'tab'>) {
  const { tab } = useParams();
  const found = revenueTabs.find((t) => t.slug === tab);
  if (tab !== undefined && !found) return <Navigate to={paths.revenue()} replace />;
  return <RevenuePage tab={found?.tab ?? 'summary'} {...props} />;
}

function DetailRoute({
  all,
  now,
  remove,
}: {
  all: Booking[];
  now: string;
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
