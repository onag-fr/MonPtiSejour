import { Trash2 } from 'lucide-react';
import {
  FINANCIAL_STATUS_LABELS,
  type Payment,
  type PaymentSummary,
} from '@monptisejour/shared/finance';
import { newId } from '@monptisejour/shared/ids';
import { LIMITS, MAX_PAYMENTS } from '@monptisejour/shared/limits';
import { formatEuros } from '@monptisejour/shared/money';
import { AmountInput } from './AmountInput';
import { DateField } from './DateField';
import { InfoPanel } from './InfoPanel';

/** Statut financier sous forme de badge (A10). */
export function FinancialStatusBadge({ status }: { status: PaymentSummary['status'] }) {
  return (
    <span className={'finance-status finance-' + status}>{FINANCIAL_STATUS_LABELS[status]}</span>
  );
}

/** Encaissé, restant à encaisser et écarts, communs à l'éditeur et au détail. */
export function PaymentTotals({ summary }: { summary: PaymentSummary }) {
  return (
    <>
      <p className="payment-totals">
        <FinancialStatusBadge status={summary.status} />
        <span>Encaissé (hors taxe) : {formatEuros(summary.receivedCents)}</span>
        <span>
          Restant à encaisser :{' '}
          {summary.remainingCents === null ? '—' : formatEuros(summary.remainingCents)}
        </span>
      </p>
      {summary.warnings.map((w) => (
        <p key={w} className="notice">
          {w.charAt(0).toUpperCase() + w.slice(1)}.
        </p>
      ))}
    </>
  );
}

/**
 * Saisie des versements d'une réservation (V0.2.9.2, B2) : date réelle, montant signé
 * (remboursement négatif avec motif), part de taxe incluse, libellé.
 */
export function PaymentsEditor({
  payments,
  onChange,
  summary,
  today,
}: {
  payments: Payment[];
  onChange: (payments: Payment[]) => void;
  summary: PaymentSummary;
  /** Date proposée pour un nouveau versement. */
  today: string;
}) {
  const update = (id: string, patch: Partial<Payment>) =>
    onChange(payments.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const shown = (v: number) => (Number.isNaN(v) ? null : v);
  return (
    <InfoPanel level={2} title="Versements" icon="payments">
      <p className="muted">
        Montants reçus à leur date réelle, taxe de séjour incluse le cas échéant. Un remboursement
        se saisit en négatif (par exemple « -50 ») avec son motif.
      </p>
      {!payments.length && <p className="muted">Aucun versement.</p>}
      {payments.map((x, i) => (
        <div key={x.id} className="payment-row" role="group" aria-label={`Versement n° ${i + 1}`}>
          <div className="payment-date">
            {/* Libellé visible « Date » ; le groupe « Versement n° … » précise le contexte. */}
            <DateField label="Date" value={x.date} onChange={(date) => update(x.id, { date })} />
          </div>
          <label className="field">
            Montant
            <AmountInput
              kind="euros"
              signed
              label={`Montant du versement n° ${i + 1} (€)`}
              value={shown(x.amountCents)}
              onChange={(v) => update(x.id, { amountCents: v ?? Number.NaN })}
            />
          </label>
          <label className="field">
            Dont taxe de séjour
            <AmountInput
              kind="euros"
              signed
              label={`Taxe de séjour incluse dans le versement n° ${i + 1} (€)`}
              value={shown(x.taxCents)}
              onChange={(v) => update(x.id, { taxCents: v ?? 0 })}
            />
          </label>
          <label className="field">
            {x.amountCents < 0 ? 'Motif du remboursement' : 'Libellé (facultatif)'}
            <input
              value={x.label}
              maxLength={LIMITS.paymentLabel}
              placeholder={x.amountCents < 0 ? 'Obligatoire' : 'Acompte, solde…'}
              onChange={(e) => update(x.id, { label: e.target.value })}
            />
          </label>
          <button
            type="button"
            className="settings-icon delete-platform payment-remove"
            aria-label={`Retirer le versement n° ${i + 1}`}
            title="Retirer le versement"
            onClick={() => onChange(payments.filter((y) => y.id !== x.id))}
          >
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      ))}
      {payments.length < MAX_PAYMENTS && (
        <button
          type="button"
          onClick={() =>
            onChange([
              ...payments,
              {
                id: newId(),
                date: today,
                // Montant proposé : le restant à encaisser, s'il est connu et positif.
                amountCents:
                  summary.remainingCents !== null && summary.remainingCents > 0
                    ? summary.remainingCents
                    : Number.NaN,
                taxCents: 0,
                label: '',
              },
            ])
          }
        >
          + Ajouter un versement
        </button>
      )}
      <PaymentTotals summary={summary} />
    </InfoPanel>
  );
}
