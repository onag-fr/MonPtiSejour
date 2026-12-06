import { useSettings } from '../app/SettingsContext';
import { type ReactNode, useRef } from 'react';
import { SectionActions } from './SectionActions';
import { type SectionData } from '../sectionExport';
export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="section-title">{children}</h2>;
}
export function SectionCard({
  title,
  children,
  className = '',
  action,
  data,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
  data?: SectionData;
}) {
  const settings = useSettings();
  const ref = useRef<HTMLElement>(null);
  /** Imprime la section ; les éléments [data-private] sont masqués sauf inclusion (AUD-17). */
  const printSection = (includePrivate: boolean) => {
    const el = ref.current;
    if (!el) return;
    el.classList.add('print-target');
    document.body.classList.add('printing-section');
    document.body.classList.toggle('print-hide-private', !includePrivate);
    const style = document.createElement('style');
    style.textContent = `@page {size:A4 ${className.includes('calendar-card') ? 'landscape' : 'portrait'};margin:12mm}`;
    document.head.append(style);
    try {
      window.print();
    } finally {
      el.classList.remove('print-target');
      document.body.classList.remove('printing-section', 'print-hide-private');
      style.remove();
    }
  };
  return (
    <section ref={ref} className={`panel section-card ${className}`}>
      <div className="print-heading">
        {settings.logo && <img src={settings.logo} width={48} alt="" />}
        {settings.propertyName} · {new Date().toLocaleString('fr-FR')}
      </div>
      {action || data ? (
        <div className="section-header">
          <SectionTitle>{title}</SectionTitle>
          <div className="section-header-actions">
            {action}
            {data && <SectionActions data={data} printSection={printSection} />}
          </div>
        </div>
      ) : (
        <SectionTitle>{title}</SectionTitle>
      )}
      {data?.context && <div className="print-heading">{data.context}</div>}
      {children}
    </section>
  );
}
