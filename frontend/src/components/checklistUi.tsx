import {
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { type ArrowUp, Check, ChevronDown, X } from 'lucide-react';
import { LIMITS } from '@monptisejour/shared/limits';

/**
 * Briques d'affichage communes aux listes à cocher (V0.9.3.0, arbitrage T13) : extraites de la
 * préparation de l'hébergement (V0.9.2.0) sans changement de comportement, réutilisées par la
 * gestion des tâches. Aucune donnée ni règle métier : chaque fonctionnalité garde les siennes.
 * Classes CSS `prep-*` de 27-preparation.css (vocabulaire commun des listes à cocher).
 */

/** Carte repliable d'une catégorie : en-tête entièrement cliquable, compteur et chevron. */
export function CategoryCard({
  bodyId,
  name,
  count,
  countLabel,
  done = false,
  open,
  onToggle,
  children,
}: {
  bodyId: string;
  name: string;
  count: ReactNode;
  countLabel: string;
  done?: boolean;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className={'prep-cat' + (done ? ' done' : '')}>
      <button
        type="button"
        className="prep-cat-head"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={onToggle}
      >
        <span className="prep-cat-name">{name}</span>
        <span className="prep-cat-count" aria-label={countLabel}>
          {count}
        </span>
        <ChevronDown size={18} className="prep-chevron" aria-hidden="true" />
      </button>
      <div className="prep-cat-body" id={bodyId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}

/** Modification d'un libellé sur place : Entrée valide, Échap annule. */
export function InlineEdit({
  value,
  label,
  onSave,
  onCancel,
  maxLength = LIMITS.checklistLabel,
}: {
  value: string;
  label: string;
  onSave: (v: string) => void;
  onCancel: () => void;
  maxLength?: number;
}) {
  const [text, setText] = useState(value);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) onSave(text.trim());
  };
  return (
    <form className="prep-inline-edit" onSubmit={submit}>
      <input
        autoFocus
        value={text}
        maxLength={maxLength}
        aria-label={label}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      />
      <button className="prep-icon-btn" aria-label="Valider" disabled={!text.trim()}>
        <Check size={18} aria-hidden="true" />
      </button>
      <button type="button" className="prep-icon-btn" aria-label="Annuler" onClick={onCancel}>
        <X size={18} aria-hidden="true" />
      </button>
    </form>
  );
}

/** Saisie rapide : Entrée ajoute et garde le champ ouvert pour la suivante ; Échap ferme. */
export function AddInline({
  onAdd,
  onClose,
  placeholder = 'Nouvelle tâche',
  maxLength = LIMITS.checklistLabel,
}: {
  onAdd: (text: string) => void;
  onClose: () => void;
  placeholder?: string;
  maxLength?: number;
}) {
  const [text, setText] = useState('');
  return (
    <form
      className="prep-inline-edit prep-tpl-add"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onAdd(text.trim());
        setText('');
      }}
    >
      <input
        autoFocus
        autoComplete="off"
        value={text}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      />
      <button className="prep-icon-btn" aria-label="Ajouter" disabled={!text.trim()}>
        <Check size={18} aria-hidden="true" />
      </button>
      <button type="button" className="prep-icon-btn" aria-label="Fermer" onClick={onClose}>
        <X size={18} aria-hidden="true" />
      </button>
    </form>
  );
}

/** Menu de la poignée : alternative accessible au glisser-déposer (clavier, lecteurs d'écran). */
export function MoveMenu({
  items,
  onClose,
}: {
  items: { label: string; Icon: typeof ArrowUp; run: () => void }[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLUListElement>(null);
  useEffect(() => {
    ref.current?.querySelector('button')?.focus();
    const close = (e: Event) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape'
          : !ref.current?.parentElement?.contains(e.target as Node)
      )
        onClose();
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [onClose]);
  return (
    <ul ref={ref} className="prep-menu" role="menu" aria-label="Déplacer">
      {items.map(({ label, Icon, run }) => (
        <li key={label} role="none">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              run();
              onClose();
            }}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Appui long avant de déplacer au toucher (le défilement reste possible ailleurs). */
export const LONG_PRESS_MS = 300;

/**
 * Poignée ⠿ de réorganisation : simple clic (ou Entrée, Espace) → `onTap` (menu) ; glisser à la
 * souris, ou appui long au toucher → `onStart`, `onMove` puis `onDrop` aux coordonnées du
 * pointeur ; `onCancel` si le geste est interrompu. Au toucher, un mouvement avant l'appui long
 * est un défilement : aucun déplacement.
 */
export function usePointerHandle<D>(handlers: {
  onTap: (d: D) => void;
  onStart: (d: D) => void;
  onMove: (x: number, y: number, d: D) => void;
  onDrop: (x: number, y: number, d: D) => void;
  onCancel: () => void;
}) {
  const latest = useRef(handlers);
  latest.current = handlers;
  const press = useRef<
    { timer?: number; x: number; y: number; started: boolean; drag: D } | undefined
  >(undefined);
  return (d: D) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = {
        x: e.clientX,
        y: e.clientY,
        started: false,
        drag: d,
        timer: undefined as number | undefined,
      };
      if (e.pointerType !== 'mouse')
        p.timer = window.setTimeout(() => {
          p.started = true;
          latest.current.onStart(d);
        }, LONG_PRESS_MS);
      press.current = p;
    },
    onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => {
      const p = press.current;
      if (!p) return;
      if (!p.started) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
        if (e.pointerType !== 'mouse') {
          clearTimeout(p.timer);
          press.current = undefined;
          return;
        }
        p.started = true;
        latest.current.onStart(p.drag);
      }
      latest.current.onMove(e.clientX, e.clientY, p.drag);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      const p = press.current;
      press.current = undefined;
      if (!p) return;
      clearTimeout(p.timer);
      if (!p.started) latest.current.onTap(p.drag);
      else latest.current.onDrop(e.clientX, e.clientY, p.drag);
    },
    onPointerCancel: () => {
      clearTimeout(press.current?.timer);
      press.current = undefined;
      latest.current.onCancel();
    },
    onKeyDown: (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        latest.current.onTap(d);
      }
    },
  });
}
