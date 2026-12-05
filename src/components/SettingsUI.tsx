import { ChevronRight, Save, type LucideIcon } from 'lucide-react';
import { type ReactNode } from 'react';
import { BackButton } from './BackButton';
export function SettingsHeader({ back }: { back: () => void }) {
  return <BackButton onClick={back} />;
}
export function SettingsActions({
  children,
  save,
  disabled,
}: {
  children?: ReactNode;
  save: () => void;
  disabled: boolean;
}) {
  return (
    <div className="settings-actions">
      {children}
      <button className="primary" disabled={disabled} onClick={save}>
        <Save size={16} /> Enregistrer
      </button>
    </div>
  );
}
export function SettingsMenuItem({
  title,
  description,
  Icon,
  onClick,
}: {
  title: string;
  description: string;
  Icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button className="settings-menu-item" onClick={onClick}>
      <span className="settings-menu-icon">
        <Icon size={22} />
      </span>
      <span className="settings-menu-text">
        <b>{title}</b>
        <small>{description}</small>
      </span>
      <ChevronRight size={18} />
    </button>
  );
}
export function ThemeCard({
  name,
  primary,
  nav,
  selected,
  onClick,
}: {
  name: string;
  primary: string;
  nav: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={'theme-card' + (selected ? ' selected' : '')}
      aria-pressed={selected}
      onClick={onClick}
    >
      <span className="theme-swatches">
        <i style={{ background: nav }} />
        <i style={{ background: primary }} />
        <i style={{ background: '#f0f3ef' }} />
      </span>
      {name}
    </button>
  );
}
