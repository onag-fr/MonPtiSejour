import { useNavigate } from 'react-router-dom';
import { useSettings } from '../app/SettingsContext';
import { paths } from '../app/paths';
import type { Booking } from '@monptisejour/shared/domain';
import { formatEuros, formatPercent } from '@monptisejour/shared/money';
import { platformColor, platformName } from '@monptisejour/shared/settings';
import {
  allTimeSummary,
  annualEvolution,
  incompleteCount,
  monthlyActivity,
  monthlyAverage,
  monthlyCollections,
  platformBreakdown,
  platformComparison,
  relativeChange,
  revenueYears,
  yearIndicators,
  total,
  type RevenueMode,
} from '@monptisejour/shared/revenue';
import {
  allTimeData,
  annualData,
  detailMonthlyData,
  MODE_LABELS,
  MONTHS,
  monthlyData,
  platformData,
  changeText,
  comparisonData,
  indicatorsData,
  percentText,
  pointsText,
  revenueContext,
  SHORT_MONTHS,
} from '../revenueExport';
import { SectionCard } from '../components/SectionCard';
import { PlatformBadge } from '../components/PlatformBadge';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { ColumnChart } from '../components/charts/ColumnChart';
import { PlatformSelect, useFilterPlatforms } from '../components/FilterSelects';
import { DonutChart } from '../components/charts/DonutChart';

export type RevenueTab = 'summary' | 'details' | 'platforms';
export const revenueTabs: { tab: RevenueTab; slug: string | undefined; title: string }[] = [
  { tab: 'summary', slug: undefined, title: 'Synthèse' },
  { tab: 'details', slug: 'details', title: 'Détail des revenus' },
  { tab: 'platforms', slug: 'platforms', title: 'Comparaison des plateformes' },
];
export type RevenueFilters = { year: number; platform: string | null; mode: RevenueMode };

/**
 * Évolution par rapport à l'année précédente (I2, I3) : flèche, signe et texte ; vert en hausse,
 * rouge en baisse ; « — » si l'année précédente est vide.
 */
function Delta({
  change,
  points,
  year,
}: {
  change: number | null;
  points?: boolean;
  year: number;
}) {
  if (change === null) return <span className="delta">— vs {year - 1}</span>;
  const dir = Math.round(change * 1000) === 0 ? 'flat' : change > 0 ? 'up' : 'down';
  const Icon = dir === 'up' ? TrendingUp : dir === 'down' ? TrendingDown : Minus;
  return (
    <span className={'delta delta-' + dir}>
      <Icon size={14} aria-hidden="true" />
      {points ? pointsText(change) : changeText(change)} vs {year - 1}
    </span>
  );
}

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
  const { year, platform } = filters;
  // Suivi des versements désactivé (E1) : activité seule, encaissements masqués.
  const track = settings.trackPayments;
  const mode: RevenueMode = track ? filters.mode : 'activity';
  const years = revenueYears(bookings, Number(today.slice(0, 4)));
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
  // Indicateurs de l'année et de l'année précédente, années complètes (I2).
  const ind = yearIndicators(bookings, year, platform, today);
  const prev = yearIndicators(bookings, year - 1, platform, today);
  const occupancyChange = prev.bookedNights ? ind.occupancy - prev.occupancy : null;
  const money = (cents: number | null) => (cents === null ? '—' : formatEuros(cents));
  const comparePlatforms = useFilterPlatforms(bookings).map((p) => p.id);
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
      <div className="select-filters">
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
        <PlatformSelect
          value={platform}
          onChange={(v) => set({ platform: v })}
          bookings={bookings}
        />
        {track && (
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
        )}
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
            data={indicatorsData(`Synthèse ${year}`, revenueContext(period, platformLabel), year, [
              {
                label: 'Revenu net (€)',
                kind: 'cents',
                current: net,
                previous: prev.netCents,
                change: relativeChange(net, prev.netCents),
              },
              {
                label: 'CA brut (€)',
                kind: 'cents',
                current: gross,
                previous: prev.grossCents,
                change: relativeChange(gross, prev.grossCents),
              },
              {
                label: 'Commissions TTC (€)',
                kind: 'cents',
                current: commissions,
                previous: prev.commissionCents,
              },
              {
                label: 'Taux d’occupation (%)',
                kind: 'rate',
                current: ind.occupancy,
                previous: prev.occupancy,
                change: occupancyChange,
              },
              {
                label: 'Nuits réservées',
                kind: 'count',
                current: ind.bookedNights,
                previous: prev.bookedNights,
              },
            ])}
          >
            <div className="month-stats revenue-stats">
              <StatCard
                value={formatEuros(net)}
                label={`Revenu net ${year}`}
                icon="wallet"
                detail={<Delta change={relativeChange(net, prev.netCents)} year={year} />}
              />
              <StatCard
                value={formatEuros(gross)}
                label={`Chiffre d’affaires brut ${year}`}
                icon="receipt"
                detail={<Delta change={relativeChange(gross, prev.grossCents)} year={year} />}
              />
              <StatCard
                value={formatEuros(commissions)}
                label={`Commissions (TTC), soit ${pct(commissions, gross)} du CA brut`}
                icon="percent"
              />
              <StatCard
                value={percentText(ind.occupancy)}
                label={`Taux d’occupation : ${ind.bookedNights} nuits / ${ind.availableNights}`}
                icon="occupation"
                detail={<Delta change={occupancyChange} points year={year} />}
              />
            </div>
          </SectionCard>
          <SectionCard
            title={`Indicateurs de performance ${year}`}
            data={indicatorsData(
              `Indicateurs de performance ${year}`,
              revenueContext(period, platformLabel),
              year,
              [
                {
                  label: 'Prix moyen par nuit (€)',
                  kind: 'cents',
                  current: ind.adrCents,
                  previous: prev.adrCents,
                  change: relativeChange(ind.adrCents, prev.adrCents),
                },
                {
                  label: 'Revenu net par séjour (€)',
                  kind: 'cents',
                  current: ind.netPerStayCents,
                  previous: prev.netPerStayCents,
                  change: relativeChange(ind.netPerStayCents, prev.netPerStayCents),
                },
                {
                  label: 'RevPAR (€)',
                  kind: 'cents',
                  current: ind.revparCents,
                  previous: prev.revparCents,
                  change: relativeChange(ind.revparCents, prev.revparCents),
                },
                ...(track
                  ? ([
                      {
                        label: 'Encaissé hors taxe (€)',
                        kind: 'cents',
                        current: ind.receivedCents,
                      },
                      {
                        label: 'Restant à encaisser, toutes années (€)',
                        kind: 'cents',
                        current: allTime.remainingCents,
                      },
                    ] as const)
                  : []),
                { label: 'Revenus futurs (€)', kind: 'cents', current: ind.futureNetCents },
                { label: 'Séjours à venir', kind: 'count', current: ind.futureStays },
              ],
            )}
          >
            <div className={'month-stats revenue-stats' + (track ? ' revenue-stats-5' : '')}>
              <StatCard
                value={money(ind.adrCents)}
                label="Prix moyen par nuit"
                icon="moon"
                detail={<Delta change={relativeChange(ind.adrCents, prev.adrCents)} year={year} />}
              />
              <StatCard
                value={money(ind.netPerStayCents)}
                label="Revenu net par séjour"
                icon="wallet"
                detail={
                  <Delta
                    change={relativeChange(ind.netPerStayCents, prev.netPerStayCents)}
                    year={year}
                  />
                }
              />
              <StatCard
                value={money(ind.revparCents)}
                label="RevPAR (revenu par nuit disponible)"
                icon="trend"
                detail={
                  <Delta change={relativeChange(ind.revparCents, prev.revparCents)} year={year} />
                }
              />
              {track && (
                <StatCard
                  value={formatEuros(ind.receivedCents)}
                  label={`Encaissé ${year} (hors taxe)`}
                  icon="coins"
                  detail={`Restant à encaisser : ${formatEuros(allTime.remainingCents)} (toutes années)`}
                />
              )}
              <StatCard
                value={formatEuros(ind.futureNetCents)}
                label={`Revenus futurs ${year}`}
                icon="future"
                detail={`${ind.futureStays} séjour${ind.futureStays > 1 ? 's' : ''} à venir`}
              />
            </div>
            {incomplete > 0 && (
              <p className="notice">
                {incomplete} réservation{incomplete > 1 ? 's' : ''} de {year} sans tarification
                complète : non comptée{incomplete > 1 ? 's' : ''} dans les montants et les prix
                moyens ; {incomplete > 1 ? 'leurs' : 'ses'} nuits comptent dans l’occupation.
              </p>
            )}
            <details className="chart-data">
              <summary>Définitions des indicateurs</summary>
              <dl className="revenue-definitions">
                <dt>Taux d’occupation</dt>
                <dd>
                  Nuits réservées de l’année (toutes réservations, nuits à venir comprises) ÷ nuits
                  du calendrier (365 ou 366), sans gestion des indisponibilités.
                </dd>
                <dt>Prix moyen par nuit</dt>
                <dd>
                  Nuitées après remise des nuits de l’année ÷ nombre de ces nuits ; ménage exclu ;
                  réservations tarifées.
                </dd>
                <dt>Revenu net par séjour</dt>
                <dd>Revenu net des séjours arrivés dans l’année ÷ nombre de ces séjours.</dd>
                <dt>RevPAR</dt>
                <dd>Nuitées après remise de l’année ÷ nuits du calendrier (nuits disponibles).</dd>
                <dt>Revenus futurs</dt>
                <dd>
                  Revenu net des nuits de l’année encore à venir : une prévision, pas un versement.
                </dd>
                <dt>Évolution</dt>
                <dd>
                  Comparaison avec l’année précédente complète, prévisions comprises ; « — » si elle
                  est vide. Taux d’occupation en points.
                </dd>
              </dl>
            </details>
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
              track ? collections : undefined,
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
                            ...(track ? [collections[i]] : []),
                          ],
                        })),
                        {
                          label: 'Total',
                          cells: [
                            gross,
                            commissions,
                            total(activity.map((m) => m.otherFeesCents)),
                            net,
                            ...(track ? [received] : []),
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
              track,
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
                  {track && (
                    <tr>
                      <th scope="row">Encaissé hors taxe</th>
                      <td colSpan={2} />
                      <td>{formatEuros(allTime.receivedCents)}</td>
                    </tr>
                  )}
                  {track && (
                    <tr>
                      <th scope="row">Restant à encaisser</th>
                      <td colSpan={2} />
                      <td>{formatEuros(allTime.remainingCents)}</td>
                    </tr>
                  )}
                  {track && allTime.overpaidCents > 0 && (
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
              prévisions, pas des versements.
              {track &&
                ' Le restant à encaisser ne compte que les réservations dont le revenu attendu est connu.'}{' '}
              La taxe de séjour n’est jamais comptée.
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
      {tab === 'platforms' &&
        (() => {
          const { rows, total: sum } = platformComparison(bookings, year, comparePlatforms);
          const title = `Performance des plateformes ${year}`;
          const cells = (r: typeof sum) => [
            String(r.stays),
            String(r.nights),
            formatEuros(r.grossCents),
            formatEuros(r.commissionCents),
            formatEuros(r.netCents),
            money(r.netPerStayCents),
            money(r.netPerNightCents),
          ];
          return (
            <SectionCard
              title={title}
              data={comparisonData(
                title,
                revenueContext(period, 'Toutes les plateformes', 'activity'),
                rows.map((r) => ({ ...r, name: platformName(r.platform, settings) })),
                sum,
              )}
            >
              <div
                className="table-scroll"
                tabIndex={0}
                role="region"
                aria-label="Performance des plateformes, tableau défilant"
              >
                <table className="revenue-table">
                  <thead>
                    <tr>
                      {[
                        'Plateforme',
                        'Réservations',
                        'Nuits',
                        'CA brut',
                        'Commissions TTC',
                        'Revenu net',
                        'Net par séjour',
                        'Net par nuit',
                      ].map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.platform}>
                        <th scope="row">
                          <PlatformBadge id={r.platform} link={false} />
                          {!settings.platforms.find((x) => x.id === r.platform)?.active &&
                            ' (inactive)'}
                        </th>
                        {cells(r).map((c, i) => (
                          <td key={i}>{c}</td>
                        ))}
                      </tr>
                    ))}
                    <tr className="pricing-total">
                      <th scope="row">Total</th>
                      {cells(sum).map((c, i) => (
                        <td key={i}>{c}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="muted">
                Nuits et montants à la date de chaque nuit ; réservations et revenu net par séjour à
                la date d’arrivée. Montants, revenu net par séjour et par nuit calculés sur les
                réservations tarifées ; commissions TTC. Le filtre de plateforme ne s’applique pas à
                cette comparaison.
              </p>
              {incompleteCount(bookings, year, null) > 0 && (
                <p className="notice">
                  {incompleteCount(bookings, year, null)} réservation(s) de {year} sans tarification
                  complète : comptées dans les réservations et les nuits, pas dans les montants.
                </p>
              )}
            </SectionCard>
          );
        })()}
    </>
  );
}
