import { useState } from 'react';
import { centsToInput, parseEuros, parsePercent } from '../money';

/**
 * Saisie d'un montant en euros ou d'un taux en pourcentage, au format français (« 129,50 »,
 * « 15,5 »). Champ vide : non renseigné (null), distinct de 0. Saisie invalide : NaN transmis au
 * parent, ce qui rend les paramètres invalides et bloque l'enregistrement.
 */
export function AmountInput({
  value,
  onChange,
  kind,
  label,
}: {
  /** Centimes (euros) ou points de base (pourcentage) ; null : non renseigné. */
  value: number | null;
  onChange: (value: number | null) => void;
  kind: 'euros' | 'percent';
  label: string;
}) {
  const [text, setText] = useState(() => centsToInput(value));
  const parse = kind === 'euros' ? parseEuros : parsePercent;
  const parsed = parse(text);
  const invalid = parsed === undefined || (parsed !== null && parsed < 0);
  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={label}
      aria-invalid={invalid}
      placeholder="Non renseigné"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const next = parse(e.target.value);
        onChange(next === undefined || (next !== null && next < 0) ? Number.NaN : next);
      }}
    />
  );
}
