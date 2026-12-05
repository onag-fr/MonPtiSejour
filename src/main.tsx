import { BackButton } from './components/BackButton';
import { defaults, platformName } from './settings';
import { SettingsContext } from './app/SettingsContext';
import type { Data } from './backup';
import type { DataRepository } from './repositories/dataRepository';
import { createLocalStorageRepository } from './repositories/localStorageRepository';
import { RecoveryScreen } from './components/RecoveryScreen';
import { SCHEMA_VERSION } from './migrations';
import { newId } from './ids';
import { SettingsPage } from './components/SettingsPage';
import { Settings as SettingsIcon } from 'lucide-react';
import { bookingData } from './sectionExport';
import { ReservationMetrics } from './components/ReservationMetrics';
import { StatCard } from './components/StatCard';
import { InfoPanel } from './components/InfoPanel';
import { SectionCard } from './components/SectionCard';
import { CalendarGrid } from './components/CalendarGrid';
import { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { House, CalendarDays, List, Plus, Handshake, StickyNote, CheckCircle } from 'lucide-react';
import {
  Booking,
  Platform,
  iso,
  fmt,
  blank,
  startOf,
  status,
  labels,
  canSave,
  monthMetrics,
  staySituation,
  formatPreparationDuration,
} from './domain';
import './styles.css';
import { Tag, ReservationRow, Filters } from './components/Reservation';
import { UpcomingEvents } from './components/UpcomingEvents';
import { BookingForm } from './components/BookingForm';
function App({ initial, repository }: { initial: Data; repository: DataRepository }) {
  const [config, setConfig] = useState(initial.settings),
    [all, updateAll] = useState(initial.bookings),
    [page, setPage] = useState('Accueil'),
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
    // AUD-02 : données modifiées dans un autre onglet alors que celui-ci a des saisies en cours.
    [stale, setStale] = useState(false),
    [settingsDirty, setSettingsDirty] = useState(false),
    [settingsKey, setSettingsKey] = useState(0);
  const allowUnload = useRef(false);
  const setAll = (bookings: Booking[]) => {
    const saved = repository.save({ settings: config, bookings });
    if (!saved.ok) {
      if (saved.conflict) setStale(true);
      alert(
        saved.conflict
          ? 'Enregistrement refusé. ' +
              saved.message +
              ' Rechargez la page pour afficher les données à jour.'
          : 'Enregistrement impossible. ' + saved.message,
      );
      return false;
    }
    updateAll(bookings);
    return true;
  };
  const saveConfig = (d: Data) => {
    const saved = repository.save(d);
    if (!saved.ok) {
      if (saved.conflict) setStale(true);
      throw Error(saved.message);
    }
    setConfig(d.settings);
    updateAll(d.bookings);
    setCf(d.settings.platforms.map((p) => p.id));
    setLf(d.settings.platforms.map((p) => p.id));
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
  const now = date + 'T' + time,
    sorted = [...all].sort((a, b) => startOf(a).localeCompare(startOf(b))),
    selected = all.find((r) => r.id === id),
    dirty = page === 'Formulaire' && JSON.stringify(draft) !== baseline,
    unsaved = dirty || settingsDirty;
  // Modification faite dans un autre onglet : mise à jour immédiate sans saisie en cours,
  // sinon bandeau ; l'enregistrement sera de toute façon refusé tant que l'onglet n'est pas rechargé.
  const onExternalChange = useRef(() => {});
  useEffect(() => {
    onExternalChange.current = () => {
      if (unsaved) return setStale(true);
      const loaded = repository.load();
      if (!loaded.ok) return setStale(true);
      const d = loaded.data;
      if (JSON.stringify(d.settings.platforms) !== JSON.stringify(config.platforms)) {
        setCf(d.settings.platforms.map((p) => p.id));
        setLf(d.settings.platforms.map((p) => p.id));
      }
      setConfig(d.settings);
      updateAll(d.bookings);
      setSettingsKey((k) => k + 1);
      setToast('Données mises à jour depuis un autre onglet.');
    };
  });
  useEffect(() => repository.subscribe(() => onExternalChange.current()), [repository]);
  const reloadPage = () => {
    if (
      unsaved &&
      !confirm('Recharger la page ? Les modifications non enregistrées seront perdues.')
    )
      return;
    allowUnload.current = true;
    location.reload();
  };
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => {
      if (dirty && !allowUnload.current) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [dirty]);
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
  const row = (r: Booking) => <ReservationRow key={r.id} r={r} now={now} open={() => open(r)} />;
  const { current, next, turn, remainingMinutes } = staySituation(all, now),
    situationStay = current ?? turn?.s ?? next;
  const y = month.getFullYear(),
    m = month.getMonth(),
    offset = (new Date(y, m, 1).getDay() + 6) % 7,
    days = new Date(y, m + 1, 0).getDate(),
    first = iso(new Date(y, m, 1)),
    last = iso(new Date(y, m + 1, 1)),
    { monthly, counts, used, reservationCounts } = monthMetrics(all, y, m, config);
  const future = sorted.filter((r) => status(r, now) === 'future'),
    list = sorted.filter(
      (r) =>
        (filter === 'all' || status(r, now) === filter) &&
        lf.includes(r.platform as Platform) &&
        (r.name + ' ' + r.reference + ' ' + platformName(r.platform, config))
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    );
  const situationLabel = current ? 'Occupé' : turn ? 'En préparation' : 'Disponible';
  const situationData = bookingData(
    'Le gîte est actuellement',
    situationStay ? [situationStay] : [],
    now,
    `${situationLabel} · ${date} ${time}${turn && remainingMinutes !== null ? ' · Encore ' + formatPreparationDuration(remainingMinutes) + ' pour préparer le gîte' : ''}`,
    false,
    config,
  );
  situationData.headers.unshift('État du gîte', 'Temps de préparation restant');
  situationData.rows = situationData.rows.length
    ? situationData.rows.map((r) => [
        situationLabel,
        turn && remainingMinutes !== null ? formatPreparationDuration(remainingMinutes) : '',
        ...r,
      ])
    : [[situationLabel, '', ...Array(situationData.headers.length - 2).fill('')]];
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
          <>
            <h1>Tableau de bord</h1>
            <div className="muted demo-clock">
              Date et heure de démonstration :{' '}
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
              />
              <input
                type="time"
                value={time}
                onChange={(e) => e.target.value && setTime(e.target.value)}
              />
              <button
                onClick={() => {
                  setDate('2026-12-03');
                  setTime('18:30');
                }}
              >
                Réinitialiser
              </button>
            </div>
            <SectionCard
              title="Le gîte est actuellement"
              className="situation"
              data={situationData}
            >
              <div
                className="state-title"
                style={{ color: current ? '#245ba6' : turn ? '#946018' : '#247650' }}
              >
                {current ? '● Occupé' : turn ? '● En préparation' : '● Disponible'}
              </div>
              {situationStay ? (
                <InfoPanel title={current ? 'Séjour en cours' : 'Prochain séjour'} icon="calendar">
                  {!current && turn && remainingMinutes !== null && (
                    <p className="guest-info rotation-remaining">
                      Encore <strong>{formatPreparationDuration(remainingMinutes)}</strong> pour
                      préparer le gîte
                    </p>
                  )}
                  <ReservationRow
                    r={situationStay}
                    now={now}
                    open={() => open(situationStay)}
                    summary
                  />
                </InfoPanel>
              ) : (
                <p>Aucune réservation à venir.</p>
              )}
            </SectionCard>
            <UpcomingEvents all={all} now={now} open={open} />
            <SectionCard
              title="Prochaines réservations"
              className="upcoming"
              data={bookingData('Prochaines réservations', future, now, undefined, false, config)}
            >
              {sorted.filter((r) => status(r, now) === 'future').map(row)}
              {!sorted.some((r) => status(r, now) === 'future') && (
                <p>Aucune réservation à venir.</p>
              )}
            </SectionCard>
          </>
        )}
        {page === 'Calendrier' && (
          <>
            <h1>Calendrier</h1>
            <SectionCard title="Occupation mensuelle" className="occupation-card">
              <div className="bar spread">
                <button aria-label="Mois précédent" onClick={() => setMonth(new Date(y, m - 1, 1))}>
                  ‹
                </button>
                <strong className="month-label">
                  {month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
                </strong>
                <button aria-label="Mois suivant" onClick={() => setMonth(new Date(y, m + 1, 1))}>
                  ›
                </button>
              </div>
              <section className="month-summary">
                <div className="month-stats">
                  <StatCard
                    value={monthly.length}
                    label="Réservations"
                    icon="calendar"
                    tooltip={{
                      title: 'Répartition des réservations',
                      items: reservationCounts,
                      unit: 'réservation',
                    }}
                  />
                  <StatCard
                    value={used}
                    label="Nuits réservées"
                    icon="moon"
                    tooltip={{ title: 'Répartition des nuitées', items: counts, unit: 'nuit' }}
                  />
                  <StatCard value={days - used} label="Nuits libres" icon="available" />
                  <StatCard
                    value={Math.round((used / days) * 100) + ' %'}
                    label="Occupation"
                    icon="occupation"
                  />
                </div>
              </section>
            </SectionCard>
            <SectionCard
              title="Calendrier des réservations"
              className="calendar-card"
              data={bookingData(
                'Calendrier des réservations',
                sorted.filter(
                  (r) => r.start < last && r.end >= first && cf.includes(r.platform as Platform),
                ),
                now,
                month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
                false,
                config,
              )}
              action={
                <button onClick={() => setMonth(new Date(date.slice(0, 7) + '-01T12:00'))}>
                  Aujourd’hui (démo)
                </button>
              }
            >
              <div className="calendar-filters">
                <Filters value={cf} set={setCf} />
              </div>
              <CalendarGrid
                firstDay={iso(new Date(y, m, 1 - offset))}
                month={m}
                today={date}
                all={sorted}
                filters={cf}
                open={open}
                add={(k) => form(blank(k, config))}
              />
              <p className="muted">
                Arrivée : moitié droite · Départ : moitié gauche · Séjour : journée entière.
              </p>
            </SectionCard>
          </>
        )}
        {page === 'Réservations' && (
          <>
            <h1>Réservations</h1>
            <SectionCard title="Nouvelle réservation">
              <p>Enregistrer un nouveau séjour dans le calendrier des réservations.</p>
              <button className="primary" onClick={() => form(blank(date, config))}>
                <Plus size={16} /> Créer une réservation
              </button>
            </SectionCard>
            <SectionCard
              title="Liste des réservations"
              data={bookingData('Liste des réservations', list, now, undefined, false, config)}
            >
              <div className="list-filter-bar">
                <div className="reservation-filters">
                  {[
                    ['all', 'Toutes'],
                    ['future', 'À venir'],
                    ['current', 'En cours'],
                    ['past', 'Terminées'],
                  ].map(([v, t]) => (
                    <button
                      key={v}
                      className={filter === v ? 'active' : ''}
                      aria-pressed={filter === v}
                      onClick={() => setFilter(v)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <Filters value={lf} set={setLf} />
              </div>
              <label className="field">
                Rechercher
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Nom, référence ou plateforme"
                />
              </label>
              {(() => {
                const rs = sorted.filter(
                  (r) =>
                    (filter === 'all' || status(r, now) === filter) &&
                    lf.includes(r.platform as Platform) &&
                    (r.name + ' ' + r.reference + ' ' + platformName(r.platform, config))
                      .toLowerCase()
                      .includes(query.trim().toLowerCase()),
                );
                return (
                  <>
                    <p className="muted">{rs.length} réservation(s)</p>
                    {rs.map(row)}
                    {!rs.length && <p>Aucune réservation correspondant aux filtres.</p>}
                  </>
                );
              })()}
            </SectionCard>
          </>
        )}
        {page === 'Paramètres' && (
          <SettingsPage
            key={settingsKey}
            data={{ settings: config, bookings: all }}
            save={saveConfig}
            onDirtyChange={setSettingsDirty}
          />
        )}
        {page === 'Formulaire' && (
          <BookingForm r={draft} set={setDraft} all={all} save={save} back={() => go(formOrigin)} />
        )}
        {page === 'Détail' && !selected && (
          <>
            <h1>Réservation</h1>
            <p>Cette réservation n’existe plus : elle a été supprimée dans un autre onglet.</p>
            <BackButton onClick={() => go(origin)} />
          </>
        )}
        {page === 'Détail' && selected && (
          <>
            <h1>Réservation</h1>
            <SectionCard
              title="Détail de la réservation"
              data={bookingData(
                'Détail de la réservation',
                [selected],
                now,
                undefined,
                true,
                config,
              )}
            >
              <InfoPanel title="Informations générales" icon="info">
                <div className="bar spread">
                  <strong className="guest-name">{selected.name}</strong>
                  <Tag r={selected} link />
                </div>
                <span className={'stay-state ' + status(selected, now)}>
                  {labels[status(selected, now)]}
                </span>
                <dl className="detail-grid">
                  <div>
                    <dt>Référence</dt>
                    <dd>{selected.reference || 'Non renseignée'}</dd>
                  </div>
                  <div>
                    <dt>Durée</dt>
                    <dd>
                      <ReservationMetrics r={selected} metrics={['nights']} />
                    </dd>
                  </div>
                </dl>
              </InfoPanel>
              <InfoPanel title="Séjour" icon="calendar">
                <dl className="detail-grid">
                  <div>
                    <dt>Arrivée</dt>
                    <dd>
                      {fmt(selected.start, true)} à {selected.arrival}
                    </dd>
                  </div>
                  <div>
                    <dt>Départ</dt>
                    <dd>
                      {fmt(selected.end, true)} à {selected.departure}
                    </dd>
                  </div>
                </dl>
              </InfoPanel>
              <InfoPanel title="Voyageurs et véhicules" icon="users">
                <ReservationMetrics r={selected} metrics={['guests', 'vehicles']} />
              </InfoPanel>
              <InfoPanel title="Options de l’hébergement" icon="options">
                {config.options
                  .filter((o) => selected.optionIds?.includes(o.id))
                  .map((o) => (
                    <div key={o.id} className="detail-extra">
                      <CheckCircle size={16} aria-hidden="true" />
                      <span>{o.name}</span>
                    </div>
                  ))}
                {!selected.optionIds?.length && (
                  <p className="muted">Aucune option sélectionnée.</p>
                )}
              </InfoPanel>
              <InfoPanel title="Informations complémentaires" icon="notes">
                <div className="detail-extra">
                  <Handshake size={16} aria-hidden="true" />
                  <span>
                    <b>Accueil :</b> {selected.welcome}
                  </span>
                </div>
                <div className="detail-extra">
                  <StickyNote size={16} aria-hidden="true" />
                  <span className="detail-notes">
                    <b>Note :</b> {selected.notes?.trim() ? selected.notes : 'Aucune'}
                  </span>
                </div>
              </InfoPanel>
              <div className="bar">
                <button className="primary" onClick={() => form(selected)}>
                  Modifier
                </button>
                <BackButton onClick={() => go(origin)} />
                <button
                  className="delete-reservation"
                  onClick={() => {
                    if (confirm('Supprimer définitivement cette réservation ?')) {
                      if (!setAll(all.filter((r) => r.id !== selected.id))) return;
                      setPage(origin);
                      setToast('Réservation supprimée.');
                    }
                  }}
                >
                  Supprimer
                </button>
              </div>
            </SectionCard>
          </>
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
const root = createRoot(document.getElementById('root')!);
const repository = createLocalStorageRepository();
const start = repository.load();
if (start.ok) {
  const { data, raw, from } = start;
  // Copie de sécurité des données au format précédent avant leur première réécriture.
  if (raw && from < SCHEMA_VERSION) repository.preserveBeforeMigration(raw, from);
  root.render(<App initial={data} repository={repository} />);
} else {
  // Données illisibles : aucune écriture, accès à l'export, à la restauration et à la réinitialisation.
  root.render(
    <SettingsContext.Provider value={defaults}>
      <RecoveryScreen failure={start} repository={repository} />
    </SettingsContext.Provider>,
  );
}
