import { useId, type ReactNode } from 'react';
import {
  Info,
  CalendarDays,
  Users,
  ClipboardList,
  ClipboardCheck,
  ListChecks,
  Euro,
  Wallet,
} from 'lucide-react';
const icons = {
  info: Info,
  calendar: CalendarDays,
  users: Users,
  notes: ClipboardList,
  options: ListChecks,
  pricing: Euro,
  payments: Wallet,
  /** Préparation de l'hébergement (V0.9.2.0). */
  preparation: ClipboardCheck,
};
export function InfoPanel({
  title,
  icon,
  children,
  level = 3,
}: {
  title: string;
  icon: keyof typeof icons;
  children: ReactNode;
  /** Niveau du titre : 2 directement sous le titre de page (formulaire), sinon 3. */
  level?: 2 | 3;
}) {
  const Heading = level === 2 ? 'h2' : 'h3';
  const id = useId(),
    Icon = icons[icon];
  return (
    <section className="info-panel" aria-labelledby={id}>
      <Heading id={id} className="info-panel-header">
        <Icon size={18} aria-hidden="true" />
        {title}
      </Heading>
      <div className="info-panel-body">{children}</div>
    </section>
  );
}
