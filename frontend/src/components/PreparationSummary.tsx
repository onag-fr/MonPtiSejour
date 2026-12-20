import { ChevronRight, CircleCheck, CircleDashed, ClipboardCheck, Clock } from 'lucide-react';
import {
  type ChecklistProgress,
  type ChecklistState,
  STATE_LABELS,
} from '@monptisejour/shared/checklist';
import type { ChecklistSummary } from '../hooks/useChecklist';
import { InfoPanel } from './InfoPanel';

/** Couleur sémantique d'un état (texte complété par le libellé, jamais la seule couleur). */
const TONE: Record<ChecklistState, 'neutral' | 'amber' | 'green'> = {
  todo: 'neutral',
  progress: 'amber',
  ready: 'green',
  unset: 'neutral',
  none: 'neutral',
};
const ICONS = {
  todo: ClipboardCheck,
  progress: Clock,
  ready: CircleCheck,
  unset: CircleDashed,
  none: CircleDashed,
};
export const toneOf = (state: ChecklistState) => TONE[state];

/** État de préparation : icône et libellé colorés. */
export function PreparationState({ state, label }: { state: ChecklistState; label?: string }) {
  const Icon = ICONS[state];
  return (
    <p className={`prep-state ${TONE[state]}`}>
      <Icon size={18} aria-hidden="true" />
      {label ?? STATE_LABELS[state]}
    </p>
  );
}

/** Barre de progression fine, couleur de l'état, valeur annoncée aux lecteurs d'écran. */
export function ProgressBar({
  progress,
}: {
  progress: Pick<ChecklistProgress, 'percent' | 'state'>;
}) {
  return (
    <div
      className={`prep-bar ${TONE[progress.state]}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress.percent}
      aria-label="Progression de la préparation"
    >
      <span style={{ width: `${progress.percent}%` }} />
    </div>
  );
}

export const tasksDone = (done: number, total: number) =>
  `${done} ${done > 1 ? 'tâches réalisées' : 'tâche réalisée'} sur ${total}`;

/**
 * Section compacte de la fiche de réservation (cahier des charges, section 5) : état, compteur,
 * pourcentage, barre et accès à la page dédiée ; jamais la checklist complète.
 */
export function PreparationPanel({
  summary,
  ended,
  onOpen,
}: {
  /** Absent pendant le premier chargement. */
  summary: ChecklistSummary | undefined;
  /** Séjour terminé : consultation seule (P6). */
  ended: boolean;
  onOpen: () => void;
}) {
  let body;
  if (!summary) body = <p className="muted">Chargement de la préparation…</p>;
  else if (ended && !summary.initialized)
    body = <p className="muted">Aucune checklist n’a été créée pour ce séjour.</p>;
  else
    body = (
      <>
        <PreparationState state={summary.state} />
        {summary.total ? (
          <>
            <div className="prep-summary-line">
              <span className="prep-count">{tasksDone(summary.done, summary.total)}</span>
              <b>{summary.percent} %</b>
            </div>
            <ProgressBar progress={summary} />
          </>
        ) : (
          <p className="muted">
            {summary.initialized
              ? 'Aucune tâche n’est prévue pour ce séjour. Vous pouvez en ajouter depuis la checklist.'
              : 'La checklist par défaut est vide. Ajoutez des tâches dans les paramètres, ou directement dans la checklist de ce séjour.'}
          </p>
        )}
        {ended && (
          <p className="muted">Séjour terminé : checklist conservée, en consultation seule.</p>
        )}
        <button type="button" className="prep-outline prep-open" onClick={onOpen}>
          {ended ? 'Consulter la checklist' : 'Accéder à la checklist'}
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </>
    );
  // Jamais imprimée : les impressions existantes restent inchangées (cahier des charges, 13).
  return (
    <div className="prep-no-print">
      <InfoPanel title="Préparation de l’hébergement" icon="preparation">
        <div className="prep-summary">{body}</div>
      </InfoPanel>
    </div>
  );
}

/**
 * Bloc de la carte « Prochain séjour » du tableau de bord (section 9) : état et compteur, barre
 * et action ; une fois prêt, ligne de réussite compacte et cliquable.
 */
export function PreparationHomeBlock({
  summary,
  onOpen,
}: {
  summary: ChecklistSummary | undefined;
  onOpen: () => void;
}) {
  if (!summary) return null;
  let content;
  if (summary.state === 'ready')
    content = (
      <button
        type="button"
        className="prep-home-ready"
        onClick={onOpen}
        aria-label={`Hébergement prêt : ${tasksDone(summary.done, summary.total)}. Consulter la checklist`}
      >
        <span className="prep-state green">
          <CircleCheck size={20} aria-hidden="true" />
        </span>
        <span>
          <span className="prep-state green">Hébergement prêt</span>
          <small>{tasksDone(summary.done, summary.total)}</small>
        </span>
        <ChevronRight size={20} className="prep-chevron" aria-hidden="true" />
      </button>
    );
  else if (!summary.total)
    content = (
      <>
        <div className="prep-summary-line">
          <PreparationState state={summary.state} />
        </div>
        <button type="button" className="prep-link-btn" onClick={onOpen}>
          Compléter la checklist
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </>
    );
  else
    content = (
      <>
        <div className="prep-summary-line">
          <PreparationState state={summary.state} />
          <b className="prep-count" aria-label={tasksDone(summary.done, summary.total)}>
            {summary.done}/{summary.total}
          </b>
        </div>
        <ProgressBar progress={summary} />
        <button type="button" className="prep-outline prep-open prep-home-action" onClick={onOpen}>
          {summary.done ? 'Continuer la préparation' : 'Commencer la préparation'}
        </button>
      </>
    );
  return (
    <div className="prep-home prep-no-print">
      <hr className="prep-home-divider" />
      {content}
    </div>
  );
}
