import { useState, useEffect, useRef } from 'react';
import { CalendarDays } from 'lucide-react';
import { iso, fmt, nightLabel } from '@monptisejour/shared/domain';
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
    [month, setMonth] = useState(new Date((min && value < min ? min : value) + 'T12:00')),
    // Jour actif de la grille (navigation au clavier, une seule tabulation : AUD-22).
    [focusDate, setFocusDate] = useState(value);
  const ref = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    moveFocus = useRef(false);
  const blocked = (d: string) => (!!min && d < min) || availability?.(d).allowed === false;
  /** Ferme le sélecteur ; le focus revient au bouton après un choix ou Échap. */
  const close = (restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  };
  useEffect(() => {
    if (!open || !moveFocus.current) return;
    moveFocus.current = false;
    ref.current?.querySelector<HTMLButtonElement>(`[data-date="${focusDate}"]`)?.focus();
  }, [open, focusDate, month]);
  /** Déplace le jour actif de `days` jours en sautant les jours non sélectionnables. */
  const step = (from: string, days: number) => {
    let d = from;
    for (let i = 0; i < 400; i++) {
      const x = new Date(d + 'T12:00');
      x.setDate(x.getDate() + days);
      d = iso(x);
      if (!blocked(d)) return d;
      days = Math.sign(days);
    }
    return from;
  };
  const go = (d: string) => {
    if (d === focusDate) return;
    moveFocus.current = true;
    setFocusDate(d);
    if (d.slice(0, 7) !== iso(month).slice(0, 7)) setMonth(new Date(d + 'T12:00'));
  };
  const onGridKey = (e: React.KeyboardEvent) => {
    const weekday = (new Date(focusDate + 'T12:00').getDay() + 6) % 7;
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekday,
      End: 6 - weekday,
    };
    if (e.key in moves && moves[e.key]) go(step(focusDate, moves[e.key]));
    else if (e.key === 'PageUp' || e.key === 'PageDown') {
      const x = new Date(focusDate + 'T12:00');
      x.setMonth(x.getMonth() + (e.key === 'PageUp' ? -1 : 1));
      const d = iso(x);
      go(blocked(d) ? step(d, 1) : d);
    } else return;
    e.preventDefault();
  };
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ref.current?.querySelector('.date-popup')) close(true);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
    };
  });
  const y = month.getFullYear(),
    m = month.getMonth(),
    offset = (new Date(y, m, 1).getDay() + 6) % 7;
  return (
    <div className="field date-field">
      <span>{label}</span>
      <div className="date-wrap" ref={ref}>
        <button
          ref={trigger}
          type="button"
          className="date-trigger"
          aria-expanded={open}
          aria-label={`${label} : ${fmt(value, true)}`}
          onClick={() => {
            const start = min && value < min ? min : value;
            setMonth(new Date(start + 'T12:00'));
            // À l'ouverture, le focus va sur la date choisie (ou la première date possible).
            setFocusDate(blocked(start) ? step(start, 1) : start);
            moveFocus.current = !open;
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
            <div className="date-days" onKeyDown={onGridKey}>
              {['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map((x) => (
                <small key={x}>{x}</small>
              ))}
              {Array.from({ length: offset }, (_, i) => (
                <span key={'e' + i} />
              ))}
              {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
                const d = iso(new Date(y, m, i + 1));
                const a = availability?.(d);
                const isBlocked = blocked(d);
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
                    data-date={d}
                    tabIndex={d === focusDate ? 0 : -1}
                    className={[d === value && !isBlocked ? 'selected' : '', occupancy].join(' ')}
                    aria-label={`${fmt(d, true)}${a ? `, ${description}${isBlocked ? ', non sélectionnable' : ''}` : ''}`}
                    title={a ? description : undefined}
                    aria-pressed={d === value}
                    disabled={isBlocked}
                    onClick={() => {
                      onChange(d);
                      close(true);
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
