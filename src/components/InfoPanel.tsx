import { useId, type ReactNode } from 'react';
import { Info, CalendarDays, Users, ClipboardList, ListChecks } from 'lucide-react';
const icons = {
  info: Info,
  calendar: CalendarDays,
  users: Users,
  notes: ClipboardList,
  options: ListChecks,
};
export function InfoPanel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: keyof typeof icons;
  children: ReactNode;
}) {
  const id = useId(),
    Icon = icons[icon];
  return (
    <section className="info-panel" aria-labelledby={id}>
      <h3 id={id} className="info-panel-header">
        <Icon size={18} aria-hidden="true" />
        {title}
      </h3>
      <div className="info-panel-body">{children}</div>
    </section>
  );
}
