import { useNavigate } from 'react-router-dom';
import { useSettings } from '../app/SettingsContext';
import { paths } from '../app/paths';
import type { Booking } from '../domain';
import { formatEuros, formatPercent } from '../money';
import { platformColor, platformName } from '../settings';
import {
  allTimeSummary,
  annualEvolution,
  incompleteCount,
  monthlyActivity,
  monthlyAverage,
  monthlyCollections,
  platformBreakdown,
  revenueYears,
  total,
  type RevenueMode,
} from '../revenue';
import {
  allTimeData,
  annualData,
  detailMonthlyData,
  MODE_LABELS,
  MONTHS,
  monthlyData,
  platformData,
  revenueContext,
  SHORT_MONTHS,
  summaryData,
} from '../revenueExport';
import { SectionCard } from '../components/SectionCard';
import { StatCard } from '../components/StatCard';
import { ColumnChart } from '../components/charts/ColumnChart';
import { DonutChart } from '../components/charts/DonutChart';

export type RevenueTab = 'summary' | 'details' | 'platforms';
export const revenueTabs: { tab: RevenueTab; slug: string | undefined; title: string }[] = [
  { tab: 'summary', slug: undefined, title: 'Synthèse' },
  { tab: 'details', slug: 'details', title: 'Détail des revenus' },
  { tab: 'platforms', slug: 'platforms', title: 'Comparaison des plateformes' },
];
export type RevenueFilters = { year: number; platform: string | null; mode: RevenueMode };

const pct = (part: number, whole: number) =>
  whole > 0 ? formatPercent(Math.round((part * 10000) / whole)) : '—';

/** Menu Revenus (V0.2.9.4, R1 à R10, V1 à V7) : filtres, onglets et sections exportables. */
export function RevenuePage({
  tab,
  bookings,
  today,
  filters,
  setFilters,
}: {
  tab: RevenueTab;
  bookings: Booking[];
  /** Date du jour de l'hébergement (AAAA-MM-JJ). */
  today: string;
  filters: RevenueFilters;
  setFilters: (f: RevenueFilters) => void;
}) {
  const settings = useSettings();
  const navigate = useNavigate();
  const { year, platform, mode } = filters;
  const years = revenueYears(bookings, Number(today.slice(0, 4)));
  // Plateformes actives et plateformes ayant un historique (y compris désactivées).
  const used = new Set(bookings.map((b) => b.platform));
  const platforms = settings.platforms.filter((p) => p.active || used.has(p.id));
  const platformLabel =
    platform === null ? 'Toutes les plateformes' : platformName(platform, settings);
  const period = `Année ${year}`;
  const activity = monthlyActivity(bookings, year, platform);
  const collections = monthlyCollections(bookings, year, platform);
  const values = mode === 'activity' ? activity.map((m) => m.netCents) : collections;
  const yearTotal = total(values);
  const net = total(activity.map((m) => m.netCents));
  const gross = total(activity.map((m) => m.grossCents));
  const commissions = total(activity.map((m) => m.commissionCents));
  const received = total(collections);
  const allTime = allTimeSummary(bookings, today, platform);
  const incomplete = incompleteCount(bookings, year, platform);
  const set = (patch: Partial<RevenueFilters>) => setFilters({ ...filters, ...patch });
  const description = (label: string, rows: { label: string; cents: number }[]) =>
    `${label} : ` + rows.map((r) => `${r.label} ${formatEuros(r.cents)}`).join(' ; ');
  return (
    <>
      <h1>Revenus</h1>
      <p className="muted">
        Suivi des revenus, des commissions et des encaissements de l’hébergement. Il ne s’agit ni
        d’une comptabilité ni d’un bénéfice : les charges et impôts ne sont pas déduits.
      </p>
      <div className="revenue-filters">
        <label className="field">
          Année
          <select value={year} onChange={(e) => set({ year: Number(e.target.value) })}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Plateforme
          <select
            value={platform ?? ''}
            onChange={(e) => set({ platform: e.target.value || null })}
          >
            <option value="">Toutes les plateformes</option>
            {platforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name + (p.active ? '' : ' (inactive)')}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span id="revenue-mode">Mode</span>
          <div className="reservation-filters" role="group" aria-labelledby="revenue-mode">
            {(['activity', 'collections'] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={mode === m ? 'active' : ''}
                aria-pressed={mode === m}
                onClick={() => set({ mode: m })}
              >
                {m === 'activity' ? 'Activité' : 'Encaissements'}
              </button>
            ))}
          </div>
        </div>
      </div>
      {/* Pas de balise nav : son style mobile est celui de la barre de navigation principale. */}
      <div
        role="navigation"
        className="revenue-tabs reservation-filters"
        aria-label="Rubriques des revenus"
      >
        {revenueTabs.map((t) => (
          <button
            key={t.tab}
            type="button"
            className={tab === t.tab ? 'active' : ''}
            aria-current={tab === t.tab ? 'page' : undefined}
            onClick={() => navigate(paths.revenue(t.slug))}
          >
            {t.title}
          </button>
        ))}
      </div>
      {tab === 'summary' && (
        <>
          <SectionCard
            title={`Synthèse ${year}`}
            data={summaryData(`Synthèse ${year}`, revenueContext(period, platformLabel), [
              { label: `Revenu net ${year}`, cents: net },
              { label: `CA brut ${year}`, cents: gross },
              { label: `Commissions TTC ${year}`, cents: commissions },
              { label: `Encaissé hors taxe ${year}`, cents: received },
              { label: 'Restant à encaisser (toutes années)', cents: allTime.remainingCents },
            ])}
          >
            <div className="month-stats revenue-stats">
              <StatCard value={formatEuros(net)} label={`Revenu net ${year}`} icon="wallet" />
              <StatCard
                value={formatEuros(gross)}
                label={`Chiffre d’affaires brut ${year}`}
                icon="receipt"
              />
              <StatCard
                value={formatEuros(commissions)}
                label={`Commissions (TTC), soit ${pct(commissions, gross)} du CA brut`}
                icon="percent"
              />
              <StatCard
                value={formatEuros(received)}
                label={`Encaissé ${year} (hors taxe) · restant à encaisser : ${formatEuros(allTime.remainingCents)} (toutes années)`}
                icon="coins"
              />
            </div>
            {incomplete > 0 && (
              <p className="notice">
                {incomplete} réservation{incomplete > 1 ? 's' : ''} de {year} sans tarification
                complète, non comptée{incomplete > 1 ? 's' : ''} dans les revenus d’activité.
              </p>
            )}
          </SectionCard>
          <SectionCard
            title={`Revenus mensuels — ${MODE_LABELS[mode].toLowerCase()} ${year}`}
            data={monthlyData(
              `Revenus mensuels ${year}`,
              revenueContext(period, platformLabel, mode),
              year,
              values,
            )}
          >
            <p className="revenue-totals">
              <span>
                Total {year} : <b>{formatEuros(yearTotal)}</b>
              </span>
              <span>
                Moyenne mensuelle (total annuel ÷ 12) :{' '}
                <b>{formatEuros(monthlyAverage(yearTotal))}</b>
              </span>
            </p>
            <ColumnChart
              columns={values.map((v, i) => ({
                label: `${MONTHS[i]} ${year}`,
                short: SHORT_MONTHS[i],
                tiny: MONTHS[i].charAt(0).toUpperCase(),
                cents: v,
              }))}
              description={description(
                `${MODE_LABELS[mode]} ${year}, ${platformLabel}`,
                values.map((v, i) => ({ label: MONTHS[i], cents: v })),
              )}
            />
            <details className="chart-data">
              <summary>Voir les données</summary>
              <table className="pricing-summary">
                <tbody>
                  {values.map((v, i) => (
                    <tr key={i}>
                      <th scope="row">{MONTHS[i]}</th>
                      <td>{formatEuros(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </SectionCard>
          {(() => {
            const rows = platformBreakdown(bookings, year, mode).map((x) => ({
              key: x.platform,
              name: platformName(x.platform, settings),
              color: platformColor(x.platform, settings),
              cents: x.cents,
            }));
            const title = `Répartition par plateforme — ${MODE_LABELS[mode].toLowerCase()} ${year}`;
            return (
              <SectionCard
                title={title}
                data={platformData(
                  title,
                  revenueContext(period, 'Toutes les plateformes', mode),
                  rows,
                )}
              >
                {rows.length ? (
                  <DonutChart
                    slices={rows}
                    centerLabel={mode === 'activity' ? 'Revenus nets' : 'Encaissé'}
                    description={description(
                      title,
                      rows.map((r) => ({ label: r.name, cents: r.cents })),
                    )}
                  />
                ) : (
                  <p className="muted">Aucun montant pour {year}.</p>
                )}
              </SectionCard>
            );
          })()}
        </>
      )}
      {tab === 'details' && (
        <>
          {(() => {
            const d = detailMonthlyData(
              `Détail mensuel ${year}`,
              revenueContext(period, platformLabel),
              year,
              activity,
              collections,
            );
            return (
              <SectionCard title={`Détail mensuel ${year}`} data={d}>
                <div
                  className="table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label="Détail mensuel, tableau défilant"
                >
                  <table className="revenue-table">
                    <thead>
                      <tr>
                        {d.headers.map((h) => (
                          <th key={h} scope="col">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ...activity.map((m, i) => ({
                          label: `${MONTHS[i]} ${year}`,
                          cells: [
                            m.grossCents,
                            m.commissionCents,
                            m.otherFeesCents,
                            m.netCents,
                            collections[i],
                          ],
                        })),
                        {
                          label: 'Total',
                          cells: [
                            gross,
                            commissions,
                            total(activity.map((m) => m.otherFeesCents)),
                            net,
                            received,
                          ],
                        },
                      ].map((r, i) => (
                        <tr key={r.label} className={i === 12 ? 'pricing-total' : undefined}>
                          <th scope="row">{r.label}</th>
                          {r.cells.map((c, j) => (
                            <td key={j}>{formatEuros(c)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            );
          })()}
          <SectionCard
            title="Total des revenus — toutes années"
            data={allTimeData(
              'Total des revenus — toutes années',
              revenueContext('Toutes années', platformLabel),
              allTime,
            )}
          >
            <div
              className="table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Total des revenus, tableau défilant"
            >
              <table className="revenue-table">
                <thead>
                  <tr>
                    <th scope="col">Montant</th>
                    <th scope="col">Réalisé</th>
                    <th scope="col">Futur (prévision)</th>
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ['CA brut', 'grossCents'],
                      ['Commissions TTC', 'commissionCents'],
                      ['Autres frais', 'otherFeesCents'],
                      ['Revenu net', 'netCents'],
                    ] as const
                  ).map(([label, k]) => (
                    <tr key={k} className={k === 'netCents' ? 'pricing-total' : undefined}>
                      <th scope="row">{label}</th>
                      <td>{formatEuros(allTime.realized[k])}</td>
                      <td>{formatEuros(allTime.future[k])}</td>
                      <td>{formatEuros(allTime.realized[k] + allTime.future[k])}</td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">Encaissé hors taxe</th>
                    <td colSpan={2} />
                    <td>{formatEuros(allTime.receivedCents)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Restant à encaisser</th>
                    <td colSpan={2} />
                    <td>{formatEuros(allTime.remainingCents)}</td>
                  </tr>
                  {allTime.overpaidCents > 0 && (
                    <tr>
                      <th scope="row">Trop-perçus</th>
                      <td colSpan={2} />
                      <td>{formatEuros(allTime.overpaidCents)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="muted">
              Réalisé : nuits passées ; futur : nuits à venir. Les revenus futurs sont des
              prévisions, pas des versements. Le restant à encaisser ne compte que les réservations
              dont le revenu attendu est connu ; la taxe de séjour n’est jamais comptée.
            </p>
          </SectionCard>
          {(() => {
            const rows = annualEvolution(bookings, today, platform, mode);
            const title = `Évolution annuelle — ${MODE_LABELS[mode].toLowerCase()}`;
            return (
              <SectionCard
                title={title}
                data={annualData(title, revenueContext('Toutes années', platformLabel, mode), rows)}
              >
                {rows.length ? (
                  <ColumnChart
                    columns={rows.map((r) => ({
                      label: String(r.year),
                      short: String(r.year),
                      cents: r.realizedCents,
                      futureCents: r.futureCents,
                    }))}
                    description={description(
                      title,
                      rows.map((r) => ({
                        label: `${r.year} (dont prévision ${formatEuros(r.futureCents)})`,
                        cents: r.realizedCents + r.futureCents,
                      })),
                    )}
                  />
                ) : (
                  <p className="muted">Aucun montant.</p>
                )}
              </SectionCard>
            );
          })()}
        </>
      )}
      {tab === 'platforms' && (
        <SectionCard title="Comparaison des plateformes">
          <p className="muted">
            Le tableau comparatif des plateformes (réservations, nuits, chiffre d’affaires,
            commissions, revenus nets) et les indicateurs de performance arrivent avec la version
            0.2.9.5. La répartition des revenus par plateforme figure dans la Synthèse.
          </p>
        </SectionCard>
      )}
    </>
  );
}
