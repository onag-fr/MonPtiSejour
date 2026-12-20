import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type ChecklistOperation,
  type ChecklistProgress,
  checklistProgress,
  type ChecklistTemplate,
  type ReservationChecklist,
} from '@monptisejour/shared/checklist';
import { ApiError } from '../api/client';
import { type ChecklistApi, failureAction, optimistic } from '../api/checklistSync';
import { useUnsavedChangesGuard } from './useUnsavedChangesGuard';

/** Relecture de la checklist ouverte (modifications faites sur un autre appareil). */
export const CHECKLIST_REFRESH_MS = 30_000;
/** Nouvel essai automatique d'un envoi resté en attente (réseau faible). */
export const CHECKLIST_RETRY_MS = 15_000;

export type ChecklistStatus = 'loading' | 'ready' | 'absent' | 'error';

/** Relance `run` au retour sur l'onglet (focus, page de nouveau visible). */
function useOnReturn(run: () => void) {
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    window.addEventListener('focus', run);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', run);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [run]);
}

/**
 * Checklist d'une réservation sur la page dédiée (V0.9.2.0) : initialisée à l'ouverture si
 * `initialize` (P2), enregistrement automatique de chaque action, affichage optimiste. Les envois
 * se font un par un, dans l'ordre ; en cas d'échec réseau, ils restent en attente (bandeau,
 * nouvel essai automatique, alerte avant de quitter la page) ; un refus définitif annule
 * l'opération et relit l'état du serveur. Relecture au retour sur l'onglet et toutes les 30 s.
 */
export function useChecklist(api: ChecklistApi, reservationId: string, initialize: boolean) {
  const [server, setServer] = useState<ReservationChecklist | null>(null);
  const [status, setStatus] = useState<ChecklistStatus>('loading');
  const [pending, setPending] = useState<readonly ChecklistOperation[]>([]);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const queue = useRef<ChecklistOperation[]>([]);
  const sending = useRef(false);

  const reload = useCallback(async () => {
    if (queue.current.length) return;
    try {
      const view = await api.get(reservationId);
      if (queue.current.length) return;
      if (view.initialized) {
        setServer(view.checklist);
        setStatus('ready');
      } else setStatus((s) => (s === 'ready' ? 'absent' : s));
    } catch {
      // Relecture silencieuse : l'état affiché est conservé.
    }
  }, [api, reservationId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const view = await api.get(reservationId);
        let checklist = view.initialized ? view.checklist : null;
        if (!checklist && initialize) checklist = await api.initialize(reservationId);
        if (cancelled) return;
        setServer(checklist);
        setStatus(checklist ? 'ready' : 'absent');
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 409) {
          setStatus('absent');
          setMessage(failureAction(err).message);
        } else setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api, reservationId, initialize]);

  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    setBlocked(null);
    while (queue.current.length) {
      const op = queue.current[0];
      try {
        const checklist = await api.send(reservationId, op);
        queue.current.shift();
        setServer(checklist);
      } catch (err) {
        const f = failureAction(err);
        if (f.action === 'retry') {
          setBlocked(f.message);
          break;
        }
        queue.current.shift();
        setMessage(f.message);
        if (!queue.current.length) {
          sending.current = false;
          setPending([]);
          await reload();
          return;
        }
      }
      setPending([...queue.current]);
    }
    sending.current = false;
    setPending([...queue.current]);
  }, [api, reservationId, reload]);

  /** Applique tout de suite une action et l'enregistre (sans bouton « Enregistrer »). */
  const apply = useCallback(
    (op: ChecklistOperation) => {
      setMessage('');
      queue.current.push(op);
      setPending([...queue.current]);
      void flush();
    },
    [flush],
  );

  const onReturn = useCallback(() => {
    if (queue.current.length) void flush();
    else void reload();
  }, [flush, reload]);
  useOnReturn(onReturn);
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (queue.current.length) void flush();
      else void reload();
    }, CHECKLIST_REFRESH_MS);
    return () => clearInterval(t);
  }, [flush, reload]);
  useEffect(() => {
    if (!blocked) return;
    const retry = () => void flush();
    const t = setInterval(retry, CHECKLIST_RETRY_MS);
    window.addEventListener('online', retry);
    return () => {
      clearInterval(t);
      window.removeEventListener('online', retry);
    };
  }, [blocked, flush]);
  useUnsavedChangesGuard(
    pending.length > 0,
    'Des modifications de la checklist ne sont pas encore enregistrées. Quitter quand même ?',
  );

  const checklist = server ? optimistic(server, pending, new Date().toISOString()) : null;
  return {
    status,
    checklist,
    pending: pending.length,
    blocked,
    message,
    apply,
    retry: () => void flush(),
  };
}

/**
 * Résumé de la checklist d'une réservation (fiche, tableau de bord) : lecture seule, jamais
 * d'initialisation au simple affichage ; avant initialisation, nombre de tâches du modèle.
 * Relu au retour sur l'onglet. `undefined` pendant le premier chargement.
 */
export function useChecklistSummary(
  api: ChecklistApi,
  reservationId: string | undefined,
  template: ChecklistTemplate,
): ChecklistSummary | undefined {
  const [view, setView] = useState<{ id: string; checklist: ReservationChecklist | null }>();
  const load = useCallback(() => {
    if (!reservationId || !template.enabled) return;
    api.get(reservationId).then(
      (v) => setView({ id: reservationId, checklist: v.initialized ? v.checklist : null }),
      () => undefined,
    );
  }, [api, reservationId, template.enabled]);
  useEffect(load, [load]);
  useOnReturn(load);
  if (!reservationId || !template.enabled || view?.id !== reservationId) return undefined;
  return { ...checklistProgress(view.checklist, template), initialized: !!view.checklist };
}

/** Résumé : progression et checklist déjà créée ou non. */
export type ChecklistSummary = ChecklistProgress & { initialized: boolean };
