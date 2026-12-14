import { formatEuros } from '@monptisejour/shared/money';
import { shareCell } from '../../revenueExport';

export type Slice = { key: string; name: string; color: string; cents: number };

/**
 * Anneau de répartition (V3) : parts positives uniquement, plus de 5 plateformes regroupées dans
 * « Autres », séparation de 2 px, total au centre. Légende toujours présente avec montant et part
 * (l'identité ne repose jamais sur la couleur seule) ; montants négatifs ou nuls listés sans part.
 */
export function DonutChart({
  slices,
  centerLabel,
  description,
}: {
  slices: Slice[];
  centerLabel: string;
  description: string;
}) {
  const positive = slices.filter((s) => s.cents > 0);
  const others = slices.filter((s) => s.cents <= 0);
  const shown =
    positive.length > 5
      ? [
          ...positive.slice(0, 4),
          {
            key: 'autres',
            name: 'Autres',
            color: '#8a948e',
            cents: positive.slice(4).reduce((t, s) => t + s.cents, 0),
          },
        ]
      : positive;
  const sum = shown.reduce((t, s) => t + s.cents, 0);
  const net = slices.reduce((t, s) => t + s.cents, 0);
  const R = 70,
    w = 26,
    C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="donut-chart">
      <svg viewBox="0 0 180 180" role="img" aria-label={description}>
        <circle cx="90" cy="90" r={R} className="donut-track" strokeWidth={w} fill="none" />
        {shown.map((s) => {
          const len = (s.cents / sum) * C;
          const gap = shown.length > 1 ? Math.min(2, len / 2) : 0;
          const el = (
            <circle
              key={s.key}
              cx="90"
              cy="90"
              r={R}
              fill="none"
              stroke={s.color}
              strokeWidth={w}
              strokeDasharray={`${Math.max(len - gap, 0)} ${C}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 90 90)"
            />
          );
          offset += len;
          return el;
        })}
        <text x="90" y="86" textAnchor="middle" className="donut-total">
          {formatEuros(net)}
        </text>
        <text x="90" y="106" textAnchor="middle" className="donut-label">
          {centerLabel}
        </text>
      </svg>
      <ul className="donut-legend">
        {shown.map((s) => (
          <li key={s.key}>
            <span className="stat-dot" style={{ background: s.color }} aria-hidden="true" />
            <span className="donut-name">{s.name}</span>
            <span>{formatEuros(s.cents)}</span>
            <span className="muted">{shareCell(s.cents, sum)} %</span>
          </li>
        ))}
        {others.map((s) => (
          <li key={s.key}>
            <span className="stat-dot" style={{ background: s.color }} aria-hidden="true" />
            <span className="donut-name">{s.name}</span>
            <span>{formatEuros(s.cents)}</span>
            <span className="muted">—</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
