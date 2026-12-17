import { useEffect, useRef, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { useSettings } from '../app/SettingsContext';
import { dateParam, paths } from '../app/paths';
import { type Booking, blank } from '@monptisejour/shared/domain';
import { BookingForm } from '../components/BookingForm';
import { defaultBookingPricing } from '@monptisejour/shared/pricingForm';
import { useBack, useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';

type Props = {
  all: Booking[];
  /** Date d'arrivée par défaut d'une création (date du jour de l'hébergement). */
  defaultDate: string;
  /** Enregistre la réservation ; false si l'enregistrement a été refusé. */
  /** Enregistre la réservation ; false si refusée (la saisie reste dans le formulaire). */
  save: (draft: Booking) => Promise<boolean>;
  onDirtyChange: (dirty: boolean) => void;
};

/** /reservations/new[?date=AAAA-MM-JJ] et /reservations/:id/edit. */
export function ReservationFormPage({ all, defaultDate, save, onDirtyChange }: Props) {
  const config = useSettings();
  const { id } = useParams();
  const [search] = useSearchParams();
  if (id === undefined) {
    const date = dateParam(search.get('date')) ?? defaultDate;
    return (
      <Editor
        today={defaultDate}
        key={'new-' + date}
        // Nouvelle réservation : tarification pré-remplie depuis les paramètres (V0.2.9.1).
        initial={{ ...blank(date, config), pricing: defaultBookingPricing(config, '') }}
        all={all}
        save={save}
        fallback={paths.reservations}
        onDirtyChange={onDirtyChange}
      />
    );
  }
  const existing = all.find((r) => r.id === id);
  // Réservation inconnue ou supprimée entre-temps : le détail l'indique.
  if (!existing) return <Navigate to={paths.reservation(id)} replace />;
  return (
    <Editor
      today={defaultDate}
      key={id}
      initial={existing}
      all={all}
      save={save}
      fallback={paths.reservation(id)}
      onDirtyChange={onDirtyChange}
    />
  );
}

function Editor({
  initial,
  all,
  save,
  fallback,
  onDirtyChange,
  today,
}: Omit<Props, 'defaultDate'> & { initial: Booking; fallback: string; today: string }) {
  const [draft, setDraft] = useState({ ...initial });
  const [baseline] = useState(() => JSON.stringify(initial));
  const dirty = JSON.stringify(draft) !== baseline;
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  const guard = useUnsavedChangesGuard(
    dirty,
    'Des modifications ne sont pas enregistrées. Quitter le formulaire ?',
  );
  const back = useBack(fallback);
  const saving = useRef(false);
  return (
    <BookingForm
      r={draft}
      set={setDraft}
      all={all}
      save={async () => {
        // Un seul enregistrement à la fois (double envoi ignoré, V0.4.1.0).
        if (saving.current) return;
        saving.current = true;
        try {
          if (!(await save(draft))) return;
        } finally {
          saving.current = false;
        }
        guard.allowNavigation();
        back();
      }}
      back={back}
      today={today}
    />
  );
}
