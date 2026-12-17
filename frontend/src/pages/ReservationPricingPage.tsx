import { useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useSettings } from '../app/SettingsContext';
import { paths } from '../app/paths';
import { type Booking, fmt } from '@monptisejour/shared/domain';
import { paymentSummary } from '@monptisejour/shared/finance';
import { exemptError, paymentErrors, pricingErrors } from '@monptisejour/shared/validation';
import { BackButton } from '../components/BackButton';
import { PaymentsEditor } from '../components/PaymentsEditor';
import { PricingPanel } from '../components/PricingPanel';
import { useBack, useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';

type Props = {
  all: Booking[];
  /** Date du jour de l'hébergement. */
  today: string;
  /** Enregistre la réservation ; false si l'enregistrement a été refusé. */
  /** Enregistre la réservation ; false si refusée (la saisie reste sur la page). */
  save: (draft: Booking) => Promise<boolean>;
  onDirtyChange: (dirty: boolean) => void;
};

/** /reservations/:id/pricing : tarification et versements seuls (A12, V0.2.9.2). */
export function ReservationPricingPage(props: Props) {
  const { id = '' } = useParams();
  const existing = props.all.find((r) => r.id === id);
  if (!existing) return <Navigate to={paths.reservation(id)} replace />;
  return <Editor key={id} initial={existing} {...props} />;
}

function Editor({ initial, today, save, onDirtyChange }: Props & { initial: Booking }) {
  const settings = useSettings();
  const [draft, setDraft] = useState<Booking>({ ...initial });
  const [baseline] = useState(() => JSON.stringify(initial));
  const dirty = JSON.stringify(draft) !== baseline;
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  const guard = useUnsavedChangesGuard(
    dirty,
    'Des modifications ne sont pas enregistrées. Quitter la page ?',
  );
  const back = useBack(paths.reservation(initial.id));
  const saving = useRef(false);
  const payments = draft.payments ?? [];
  const summary = paymentSummary(draft, draft.pricing, payments);
  const errors = [
    ...(draft.pricing ? pricingErrors(draft.pricing) : []).map(() => 'montants de la tarification'),
    ...(exemptError(draft) ? [exemptError(draft)] : []),
    // Versements masqués (E1) : conservés tels quels, non contrôlés ici.
    ...(settings.trackPayments ? paymentErrors(payments) : []),
  ];
  const invalid = errors.length > 0;
  return (
    <>
      <h1>{settings.trackPayments ? 'Tarification et versements' : 'Tarification'}</h1>
      <p className="muted">
        {draft.name.trim() || 'Sans nom'} · du {fmt(draft.start, true)} au {fmt(draft.end, true)}
      </p>
      <form
        className="booking-form"
        onSubmit={async (e) => {
          e.preventDefault();
          // Un seul enregistrement à la fois (double envoi ignoré, V0.4.1.0).
          if (invalid || saving.current) return;
          saving.current = true;
          try {
            if (!(await save(draft))) return;
          } finally {
            saving.current = false;
          }
          guard.allowNavigation();
          back();
        }}
      >
        <PricingPanel r={draft} set={setDraft} settings={settings} today={today} review={[]} />
        {settings.trackPayments && (
          <PaymentsEditor
            payments={payments}
            summary={summary}
            today={today}
            onChange={(list) => setDraft({ ...draft, payments: list })}
          />
        )}
        {invalid && (
          <div role="alert" className="error">
            À corriger avant l’enregistrement : {[...new Set(errors)].join(' ; ')}.
          </div>
        )}
        <div className="bar">
          <button className="primary" disabled={invalid || !dirty}>
            Enregistrer
          </button>
          <BackButton onClick={back} />
        </div>
      </form>
    </>
  );
}
