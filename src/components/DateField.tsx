import { useState, useEffect, useRef } from 'react';
import { CalendarDays } from 'lucide-react';
import { iso, fmt, nightLabel } from '../domain';
import { useSettings } from '../app/SettingsContext';
export function DateField({
  label,
  value,
  onChange,
  min,
  availability,
}: {
  label: string;
  value: string;
  min?: string;
  availability?: (d: string) => {
    am: boolean;
    pm: boolean;
    allowed: boolean;
  };
  onChange: (v: string) => void;
}) {
  const settings = useSettings();
  const [open, setOpen] = useState(false),
    [month, setMonth] = useState(new Date((min && value < min ? min : value) + 'T12:00'));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', key);
    };
  }, []);
  const y = month.getFullYear(),
    m = month.getMonth(),
    offset = (new Date(y, m, 1).getDay() + 6) % 7;
  return (
    <div className="field date-field">
      <span>{label}</span>
      <div className="date-wrap" ref={ref}>
        <button
          type="button"
          className="date-trigger"
          aria-expanded={open}
          aria-label={`${label} : ${fmt(value, true)}`}
          onClick={() => {
            setMonth(new Date((min && value < min ? min : value) + 'T12:00'));
            setOpen(!open);
          }}
        >
          <span>{fmt(value, true)}</span>
          <CalendarDays size={16} />
        </button>
        {open && (
          <div className="date-popup">
            <div className="date-head">
              <button
                type="button"
                aria-label="Mois précédent"
                disabled={!!min && iso(new Date(y, m, 1)) <= min.slice(0, 7) + '-01'}
                onClick={() => setMonth(new Date(y, m - 1, 1))}
              >
                ‹
              </button>
              <b>{month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</b>
              <button
                type="button"
                aria-label="Mois suivant"
                onClick={() => setMonth(new Date(y, m + 1, 1))}
              >
                ›
              </button>
            </div>
            <div className="date-days">
              {['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map((x) => (
                <small key={x}>{x}</small>
              ))}
              {Array.from({ length: offset }, (_, i) => (
                <span key={'e' + i} />
              ))}
              {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
                const d = iso(new Date(y, m, i + 1));
                const a = availability?.(d);
                const blocked = (!!min && d < min) || a?.allowed === false;
                const occupancy =
                  a?.am && a.pm
                    ? 'occupied-full'
                    : a?.am
                      ? 'occupied-am'
                      : a?.pm
                        ? 'occupied-pm'
                        : '';
                const description =
                  a?.am && a.pm
                    ? 'journée réservée'
                    : a?.am
                      ? 'matin réservé'
                      : a?.pm
                        ? 'après-midi réservé'
                        : 'journée libre';
                return (
                  <button
                    type="button"
                    key={d}
                    className={[d === value && !blocked ? 'selected' : '', occupancy].join(' ')}
                    aria-label={`${fmt(d, true)}${a ? `, ${description}${blocked ? ', non sélectionnable' : ''}` : ''}`}
                    title={a ? description : undefined}
                    aria-pressed={d === value}
                    disabled={blocked}
                    onClick={() => {
                      onChange(d);
                      setOpen(false);
                    }}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            {availability && (
              <div className="date-legend">
                <span>
                  <i className="occupied-full" /> Réservé
                </span>
                <span>
                  <i className="occupied-am" /> Matin réservé
                </span>
                <span>
                  <i className="occupied-pm" /> Après-midi réservé
                </span>
                <small>
                  Les dates non sélectionnables tiennent compte des horaires et de la durée minimale
                  du séjour ({nightLabel(settings.minNights)}).
                </small>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
