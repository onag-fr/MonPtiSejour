import { useState } from 'react';
import { centsToInput, parseEuros, parsePercent, rateToInput } from '@monptisejour/shared/money';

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
  signed = false,
}: {
  /** Centimes (euros) ou points de base (pourcentage) ; null : non renseigné. */
  value: number | null;
  onChange: (value: number | null) => void;
  kind: 'euros' | 'percent';
  label: string;
  /** Accepte les montants négatifs (remboursements, V0.2.9.2). */
  signed?: boolean;
}) {
  const toText = kind === 'euros' ? centsToInput : rateToInput;
  const parse = kind === 'euros' ? parseEuros : parsePercent;
  const [text, setText] = useState(() => toText(value));
  // Valeur modifiée hors saisie (retour aux paramètres, changement de plateforme) : le texte suit.
  const [shown, setShown] = useState(value);
  if (!Object.is(value, shown)) {
    setShown(value);
    const current = parse(text);
    if (!Number.isNaN(value) && current !== value) setText(toText(value));
  }
  const parsed = parse(text);
  const negative = (v: number | null | undefined) => !signed && v != null && v < 0;
  const invalid = parsed === undefined || negative(parsed);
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
        onChange(next === undefined || negative(next) ? Number.NaN : next);
      }}
    />
  );
}
