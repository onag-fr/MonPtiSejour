import { useEffect, useState } from 'react';
import { CalendarDays, House, List, Settings as SettingsIcon } from 'lucide-react';
import type { Data } from '../backup';
import type { DataRepository } from '../repositories/dataRepository';
import { type Booking, type Platform, blank, canSave, startOf } from '../domain';
import { newId } from '../ids';
import { SettingsContext } from './SettingsContext';
import { useAppData } from '../hooks/useAppData';
import { BookingForm } from '../components/BookingForm';
import { HomePage } from '../pages/HomePage';
import { CalendarPage } from '../pages/CalendarPage';
import { ReservationsPage } from '../pages/ReservationsPage';
import { ReservationDetailPage } from '../pages/ReservationDetailPage';
import { SettingsPage } from '../pages/settings/SettingsPage';

/** Coque de l'application : navigation, état d'interface et assemblage des pages (AUD-08). */
export function App({ initial, repository }: { initial: Data; repository: DataRepository }) {
  const [page, setPage] = useState('Accueil'),
    [date, setDate] = useState('2026-12-03'),
    [time, setTime] = useState('18:30'),
    [month, setMonth] = useState(new Date(2026, 11, 1)),
    [cf, setCf] = useState<Platform[]>(initial.settings.platforms.map((p) => p.id)),
    [lf, setLf] = useState<Platform[]>(initial.settings.platforms.map((p) => p.id)),
    [filter, setFilter] = useState('future'),
    [query, setQuery] = useState(''),
    [id, setId] = useState(''),
    [origin, setOrigin] = useState('Réservations'),
    [formOrigin, setFormOrigin] = useState('Réservations'),
    [draft, setDraft] = useState(blank(date, initial.settings)),
    [baseline, setBaseline] = useState(''),
    [toast, setToast] = useState(''),
    [settingsDirty, setSettingsDirty] = useState(false);
  const dirty = page === 'Formulaire' && JSON.stringify(draft) !== baseline;
  const {
    config,
    bookings: all,
    saveBookings: setAll,
    saveData: saveConfig,
    stale,
    externalVersion,
    reloadPage,
    unloadAllowed,
  } = useAppData({
    initial,
    repository,
    unsaved: dirty || settingsDirty,
    onPlatformsReset: (s) => {
      setCf(s.platforms.map((p) => p.id));
      setLf(s.platforms.map((p) => p.id));
    },
    notify: setToast,
  });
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
  const now = date + 'T' + time,
    sorted = [...all].sort((a, b) => startOf(a).localeCompare(startOf(b))),
    selected = all.find((r) => r.id === id);
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => {
      if (dirty && !unloadAllowed()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [dirty, unloadAllowed]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  const allowed = () =>
    !dirty || window.confirm('Des modifications ne sont pas enregistrées. Quitter le formulaire ?');
  const go = (p: string) => {
    if (allowed()) {
      setPage(p);
      window.scrollTo(0, 0);
    }
  };
  const open = (r: Booking) => {
    setId(r.id);
    setOrigin(page);
    go('Détail');
  };
  const form = (r: Booking) => {
    if (!allowed()) return;
    setFormOrigin(page === 'Formulaire' ? formOrigin : page === 'Détail' && !r.id ? origin : page);
    setDraft({ ...r });
    setBaseline(JSON.stringify(r));
    setPage('Formulaire');
    window.scrollTo(0, 0);
  };
  const save = () => {
    if (!canSave(draft, all, config)) return;
    if (draft.id && !all.some((x) => x.id === draft.id))
      return alert('Enregistrement impossible : cette réservation a été supprimée entre-temps.');
    const r = { ...draft, id: draft.id || newId() };
    if (!setAll([...all.filter((x) => x.id !== r.id), r])) return;
    setPage(formOrigin);
    window.scrollTo(0, 0);
    setToast(draft.id ? 'Réservation modifiée.' : 'Réservation créée.');
  };
  const remove = (r: Booking) => {
    if (!setAll(all.filter((x) => x.id !== r.id))) return;
    setPage(origin);
    setToast('Réservation supprimée.');
  };
  return (
    <SettingsContext.Provider value={config}>
      <header>
        {config.logo ? (
          <img className="brand-logo" src={config.logo} alt="" />
        ) : (
          <span style={{ fontSize: 34 }}>♜</span>
        )}
        <div>
          <b>{config.appName}</b>
          <small>{config.propertyName} · V0.2.8.1</small>
        </div>
      </header>
      <nav aria-label="Navigation principale">
        {[
          { p: 'Accueil', I: House },
          { p: 'Calendrier', I: CalendarDays },
          { p: 'Réservations', I: List },
          { p: 'Paramètres', I: SettingsIcon },
        ].map(({ p, I }) => (
          <button
            key={p}
            className={
              page === p ||
              (p === 'Réservations' && ['Détail', 'Detail', 'Formulaire'].includes(page))
                ? 'active'
                : ''
            }
            aria-current={
              page === p ||
              (p === 'Réservations' && ['Détail', 'Detail', 'Formulaire'].includes(page))
                ? 'page'
                : undefined
            }
            onClick={() => go(p)}
          >
            <I className="nav-icon" />
            <span>{p}</span>
          </button>
        ))}
      </nav>
      <main>
        {stale && (
          <div className="notice" role="alert">
            <p>
              Les données ont été modifiées dans un autre onglet. Rechargez la page pour les
              afficher ; les modifications non enregistrées de cet onglet seront perdues.
            </p>
            <button onClick={reloadPage}>Recharger</button>
          </div>
        )}
        {page === 'Accueil' && (
          <HomePage
            all={all}
            sorted={sorted}
            now={now}
            date={date}
            time={time}
            setDate={setDate}
            setTime={setTime}
            open={open}
          />
        )}
        {page === 'Calendrier' && (
          <CalendarPage
            all={all}
            sorted={sorted}
            now={now}
            date={date}
            month={month}
            setMonth={setMonth}
            filters={cf}
            setFilters={setCf}
            open={open}
            create={(k) => form(blank(k, config))}
          />
        )}
        {page === 'Réservations' && (
          <ReservationsPage
            sorted={sorted}
            now={now}
            filter={filter}
            setFilter={setFilter}
            query={query}
            setQuery={setQuery}
            platforms={lf}
            setPlatforms={setLf}
            open={open}
            create={() => form(blank(date, config))}
          />
        )}
        {page === 'Paramètres' && (
          <SettingsPage
            key={externalVersion}
            data={{ settings: config, bookings: all }}
            save={saveConfig}
            onDirtyChange={setSettingsDirty}
          />
        )}
        {page === 'Formulaire' && (
          <BookingForm r={draft} set={setDraft} all={all} save={save} back={() => go(formOrigin)} />
        )}
        {page === 'Détail' && (
          <ReservationDetailPage
            booking={selected}
            now={now}
            onEdit={form}
            onBack={() => go(origin)}
            onDelete={remove}
          />
        )}
      </main>
      <footer>Stockage local · Données propres à ce navigateur</footer>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </SettingsContext.Provider>
  );
}
