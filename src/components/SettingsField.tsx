import { type ReactNode } from 'react';
import { type LucideIcon } from 'lucide-react';
export function SettingsField({
  label,
  Icon,
  description,
  children,
}: {
  label: string;
  Icon: LucideIcon;
  description?: string;
  children: ReactNode;
}) {
  return (
    <label className="settings-field">
      <Icon size={20} aria-hidden="true" />
      <span className="settings-field-text">
        <strong>{label}</strong>
        {description && <small>{description}</small>}
      </span>
      <span className="settings-field-control">{children}</span>
    </label>
  );
}
