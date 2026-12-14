import { useEffect, useId, useRef, useState } from 'react';
import { formatEuros } from '@monptisejour/shared/money';

/** Graduations « rondes » de l'axe (1, 2, 2,5 ou 5 × 10^n euros), zéro inclus. */
export function niceTicks(minCents: number, maxCents: number): number[] {
  const lo = Math.min(0, minCents);
  const hi = Math.max(0, maxCents);
  if (lo === hi) return [0, 10000];
  const raw = (hi - lo) / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  const ticks: number[] = [];
  for (let t = Math.floor(lo / step) * step; t <= hi + step / 2; t += step)
    ticks.push(Math.round(t));
  if (ticks.at(-1)! < hi) ticks.push(ticks.at(-1)! + step);
  return ticks;
}

const axisLabel = (cents: number) =>
  new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
    .format(cents / 100)
    .replace(/\u202f/g, '\u00a0') + '\u00a0€';

export type Column = {
  /** Libellé complet (infobulle, description) et libellé court (axe). */
  label: string;
  short: string;
  /** Libellé minimal si la place manque (initiale du mois). */
  tiny?: string;
  /** Montant principal (réalisé) et part prévisionnelle facultative, empilée au-dessus. */
  cents: number;
  futureCents?: number;
};

/**
 * Histogramme SVG sans dépendance (V0.2.9.4, R3, V5) : barres fines à extrémité arrondie posées
 * sur la ligne zéro (valeurs négatives sous l'axe), grille discrète, infobulle au survol ou au
 * toucher. Description complète pour les lecteurs d'écran ; tableau de données fourni à côté.
 * Couleur : celle du thème ; prévision en teinte claire hachurée (impression, daltonisme).
 */
export function ColumnChart({
  columns,
  description,
  futureLabel = 'Prévision',
}: {
  columns: Column[];
  description: string;
  futureLabel?: string;
}) {
  const id = useId().replace(/:/g, '');
  const [active, setActive] = useState<number | null>(null);
  // Dessin à la largeur réelle : texte lisible sur smartphone, sans mise à l'échelle.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([e]) =>
      setW(Math.max(280, Math.round(e.contentRect.width))),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const H = 240,
    left = 64,
    right = 8,
    top = 12,
    bottom = 28;
  const tops = columns.map((c) => c.cents + Math.max(c.futureCents ?? 0, 0));
  const ticks = niceTicks(Math.min(...columns.map((c) => c.cents), 0), Math.max(...tops, 0));
  const lo = ticks[0],
    hi = ticks.at(-1)!;
  const y = (v: number) => top + ((hi - v) / (hi - lo)) * (H - top - bottom);
  const slot = (W - left - right) / columns.length;
  const barW = Math.min(36, slot * 0.6);
  const r = 4;
  /** Barre arrondie du côté opposé à la ligne zéro. */
  const bar = (x: number, from: number, to: number) => {
    const y0 = y(from),
      y1 = y(to);
    const h = Math.abs(y1 - y0);
    if (h < 0.5) return '';
    const rr = Math.min(r, h, barW / 2);
    if (y1 < y0)
      return `M${x},${y0}V${y1 + rr}Q${x},${y1} ${x + rr},${y1}H${x + barW - rr}Q${x + barW},${y1} ${x + barW},${y1 + rr}V${y0}Z`;
    return `M${x},${y0}V${y1 - rr}Q${x},${y1} ${x + rr},${y1}H${x + barW - rr}Q${x + barW},${y1} ${x + barW},${y1 - rr}V${y0}Z`;
  };
  const hasFuture = columns.some((c) => c.futureCents);
  const tip = active === null ? null : columns[active];
  return (
    <div className="column-chart" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={description}>
        <defs>
          <pattern
            id={`hatch-${id}`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="6" height="6" className="chart-future-fill" />
            <line x1="0" y1="0" x2="0" y2="6" className="chart-future-hatch" />
          </pattern>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={left}
              x2={W - right}
              y1={y(t)}
              y2={y(t)}
              className={t === 0 ? 'chart-zero' : 'chart-grid'}
            />
            <text x={left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="chart-axis">
              {axisLabel(t)}
            </text>
          </g>
        ))}
        {columns.map((c, i) => {
          const x = left + slot * i + (slot - barW) / 2;
          const future = Math.max(c.futureCents ?? 0, 0);
          const base = Math.max(c.cents, 0);
          return (
            <g key={c.label} className={active === i ? 'chart-active' : undefined}>
              {c.cents !== 0 && <path d={bar(x, 0, c.cents)} className="chart-bar" />}
              {future > 0 && (
                <path
                  d={bar(
                    x,
                    base + (base ? 2 * ((hi - lo) / (H - top - bottom)) : 0),
                    base + future,
                  )}
                  fill={`url(#hatch-${id})`}
                  className="chart-bar-future"
                />
              )}
              <text x={x + barW / 2} y={H - 8} textAnchor="middle" className="chart-axis">
                {slot < 40 && c.tiny ? c.tiny : c.short}
              </text>
              <rect
                x={left + slot * i}
                y={top}
                width={slot}
                height={H - top - bottom}
                className="chart-hit"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onPointerDown={(e) => {
                  if (e.pointerType === 'touch') setActive((v) => (v === i ? null : i));
                }}
              />
            </g>
          );
        })}
      </svg>
      {tip && active !== null && (
        <div
          className="chart-tooltip"
          aria-hidden="true"
          style={{ left: `${((left + slot * (active + 0.5)) / W) * 100}%` }}
        >
          <strong>{tip.label}</strong>
          <span>{formatEuros(tip.cents)}</span>
          {!!tip.futureCents && (
            <span>
              {futureLabel} : {formatEuros(tip.futureCents)}
            </span>
          )}
        </div>
      )}
      {hasFuture && (
        <p className="chart-legend">
          <span className="chart-key chart-key-done" aria-hidden="true" /> Réalisé{' '}
          <span className="chart-key chart-key-future" aria-hidden="true" /> {futureLabel}
        </p>
      )}
    </div>
  );
}
