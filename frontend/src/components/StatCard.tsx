import { useSettings } from '../app/SettingsContext';
import { platformName, platformColor } from '@monptisejour/shared/settings';
import { useId, useState, type ReactNode } from 'react';
import {
  CalendarDays,
  Moon,
  CalendarCheck,
  ChartPie,
  Coins,
  Percent,
  Receipt,
  Wallet,
  TrendingUp,
  CalendarClock,
} from 'lucide-react';
const icons = {
  calendar: CalendarDays,
  moon: Moon,
  available: CalendarCheck,
  occupation: ChartPie,
  wallet: Wallet,
  receipt: Receipt,
  percent: Percent,
  coins: Coins,
  trend: TrendingUp,
  future: CalendarClock,
};
type Tooltip = {
  title: string;
  items: {
    p: string;
    n: number;
  }[];
  unit: string;
};
export function StatCard({
  value,
  label,
  icon,
  tooltip,
  detail,
}: {
  value: number | string;
  label: string;
  icon: keyof typeof icons;
  tooltip?: Tooltip;
  /** Complément sous le libellé (évolution, précision), V0.2.9.6. */
  detail?: ReactNode;
}) {
  const settings = useSettings();
  const Icon = icons[icon],
    id = useId(),
    [hover, setHover] = useState(false),
    [focus, setFocus] = useState(false),
    [touch, setTouch] = useState(false);
  const content = (
    <>
      <Icon size={20} aria-hidden="true" />
      <strong className="stat-card-value">{value}</strong>
      <span className="stat-card-label">{label}</span>
      {detail && <span className="stat-card-detail">{detail}</span>}
    </>
  );
  if (!tooltip) return <div className="stat-card">{content}</div>;
  const visible = hover || focus || touch;
  return (
    <div
      className="stat-wrap"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <button
        type="button"
        className="stat-card stat-trigger"
        aria-describedby={id}
        onFocus={() => setFocus(true)}
        onBlur={() => {
          setFocus(false);
          setTouch(false);
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') {
            e.preventDefault();
            setTouch((v) => !v);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setHover(false);
            setFocus(false);
            setTouch(false);
          }
        }}
      >
        {content}
      </button>
      <div id={id} role="tooltip" className="stat-tooltip" hidden={!visible}>
        <strong>{tooltip.title}</strong>
        {tooltip.items.map(({ p, n }) => (
          <div className="stat-tip-row" key={p}>
            <span className="stat-dot" style={{ background: platformColor(p, settings) }} />
            <span>{platformName(p, settings)}</span>
            <span>
              {n} {tooltip.unit}
              {n === 1 ? '' : 's'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
