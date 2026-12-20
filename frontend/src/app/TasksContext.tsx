import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Task, TasksSignature } from '@monptisejour/shared/tasks';
import { applyTask, needsReload, removeTask, type TasksApi } from '../api/tasksSync';

/**
 * État unique des tâches de l'application (V0.9.3.0, arbitrage T17-b) : la liste confirmée par le
 * serveur, lue par le badge du menu, le tableau de bord, la page Tâches, la fiche et les paramètres.
 * Les compteurs en sont calculés à l'affichage, jamais stockés ; mémoire de l'onglet seulement.
 *
 * Synchronisation (T17-c, ANALYSE_0.9.3.0.md sections 25.4 et 25.7) : une lecture au démarrage (ou
 * à l'activation), puis la réponse de chaque écriture confirmée ; relecture seulement lorsque
 * l'empreinte du contrôle existant de /bootstrap diffère de celle de la liste. Une lecture lancée
 * avant une écriture confirmée est ignorée et relancée (numéro de génération) ; un échec conserve
 * le dernier état confirmé.
 */
export type TasksStatus = 'unknown' | 'ready' | 'error';
export type TasksStore = {
  enabled: boolean;
  /** `unknown` avant le premier chargement réussi : badge absent, jamais « 0 ». */
  status: TasksStatus;
  tasks: Task[];
  api: TasksApi;
  /** Tâche confirmée par le serveur (réponse d'une écriture). */
  confirm(task: Task): void;
  /** Tâche supprimée (confirmé par le serveur). */
  forget(id: string): void;
  reload(): Promise<void>;
};

export const TasksContext = createContext<TasksStore | null>(null);

export function useTasks(): TasksStore {
  const store = useContext(TasksContext);
  if (!store) throw new Error('TasksContext absent');
  return store;
}

export function TasksProvider({
  api,
  enabled,
  signature,
  children,
}: {
  api: TasksApi;
  enabled: boolean;
  /** Empreinte lue au dernier contrôle de /bootstrap ; null : inconnue ou désactivée. */
  signature: TasksSignature | null;
  children: ReactNode;
}) {
  const [state, setState] = useState<{ status: TasksStatus; tasks: Task[] }>({
    status: 'unknown',
    tasks: [],
  });
  const generation = useRef(0);
  const loading = useRef(false);
  const latest = useRef(state);
  latest.current = state;

  const reload = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const start = generation.current;
        const tasks = await api.list();
        // Écriture confirmée pendant la lecture : la réponse est peut-être plus ancienne.
        if (generation.current !== start) continue;
        setState({ status: 'ready', tasks });
        return;
      }
    } catch {
      setState((s) => (s.status === 'ready' ? s : { status: 'error', tasks: s.tasks }));
    } finally {
      loading.current = false;
    }
  }, [api]);

  // Activation : premier chargement ; désactivation : état oublié (entrée et badge absents).
  useEffect(() => {
    if (enabled) void reload();
    else {
      generation.current++;
      setState({ status: 'unknown', tasks: [] });
    }
  }, [enabled, reload]);

  // Modification faite ailleurs : relecture seulement si l'empreinte diffère (ou après un échec).
  useEffect(() => {
    if (!enabled || !signature) return;
    const s = latest.current;
    if (s.status !== 'ready' || needsReload(s.tasks, signature)) void reload();
  }, [enabled, signature, reload]);

  // Liste pas encore chargée : une écriture ne la rend pas complète, relecture à la place.
  const confirm = useCallback(
    (task: Task) => {
      generation.current++;
      if (latest.current.status !== 'ready') return void reload();
      setState((s) => ({ ...s, tasks: applyTask(s.tasks, task) }));
    },
    [reload],
  );
  const forget = useCallback(
    (id: string) => {
      generation.current++;
      if (latest.current.status !== 'ready') return void reload();
      setState((s) => ({ ...s, tasks: removeTask(s.tasks, id) }));
    },
    [reload],
  );

  const store = useMemo<TasksStore>(
    () => ({ enabled, status: state.status, tasks: state.tasks, api, confirm, forget, reload }),
    [enabled, state, api, confirm, forget, reload],
  );
  return <TasksContext.Provider value={store}>{children}</TasksContext.Provider>;
}
