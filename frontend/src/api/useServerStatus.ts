import { useCallback, useEffect, useRef, useState } from 'react';
import type { Versions } from '../repositories/dataSource';
import type { TasksSignature } from '@monptisejour/shared/tasks';
import type { ApiClient } from './client';
import {
  INITIAL_STATE,
  nextDelay,
  problemOf,
  remoteChange,
  type RemoteChange,
  type ServerProblem,
  type ServerState,
} from './status';

type Bootstrap = {
  version: number;
  planningVersion: number;
  user: { objectId: string; name: string; signOut: boolean };
  propertyClock: { date: string; time: string };
  maintenance: boolean;
  maintenanceReason: string | null;
  /** Empreinte des tâches (V0.9.3.0) ; null : gestion désactivée. */
  tasksSignature?: TasksSignature | null;
};

/**
 * Surveillance du serveur en mode `api` (V0.4.1.0) : contrôle de `/bootstrap` au démarrage, au
 * retour sur l'onglet et périodiquement (60 s, 30 s tant qu'un problème est affiché) ; session
 * expirée, accès refusé, maintenance et serveur injoignable signalés sans rien bloquer.
 * `onRemoteChange` reçoit la réaction à une configuration ou à un planning modifié ailleurs (D5),
 * par comparaison avec les versions connues de la source de données (`knownVersions`, V0.4.2.0 et
 * V0.4.3.0) : les enregistrements de cette page ne sont pas pris pour des modifications faites
 * ailleurs.
 */
export function useServerStatus({
  client,
  enabled,
  unsaved,
  onRemoteChange,
  knownVersions,
}: {
  client: ApiClient;
  enabled: boolean;
  unsaved: boolean;
  onRemoteChange?: (change: RemoteChange) => void;
  /** Versions des données affichées ; null : pas de comparaison (enregistrement en cours). */
  knownVersions?: () => Versions | null;
}) {
  const [state, setState] = useState<ServerState>(INITIAL_STATE);
  const latest = useRef({ state, unsaved, onRemoteChange, knownVersions });
  latest.current = { state, unsaved, onRemoteChange, knownVersions };

  /** Contrôle du serveur ; retourne le problème constaté (null : aucun). */
  const check = useCallback(async (): Promise<ServerProblem> => {
    try {
      const { data } = await client.get<Bootstrap>('/bootstrap');
      const {
        state: prev,
        unsaved: dirty,
        onRemoteChange: notify,
        knownVersions: known,
      } = latest.current;
      const versions = { config: data.version, planning: data.planningVersion };
      const change = remoteChange(known ? known() : prev.versions, versions, dirty);
      if (change !== 'none') notify?.(change);
      setState({
        user: data.user,
        problem: data.maintenance ? 'maintenance' : null,
        maintenanceReason: data.maintenance ? data.maintenanceReason : null,
        versions,
        propertyClock: { date: data.propertyClock.date, time: data.propertyClock.time },
        tasksSignature: data.tasksSignature ?? null,
      });
      return data.maintenance ? 'maintenance' : null;
    } catch (err) {
      const problem = problemOf(err);
      setState((s) => ({ ...s, problem }));
      return problem;
    }
  }, [client]);

  // Premier contrôle et retour sur l'onglet.
  useEffect(() => {
    if (!enabled) return;
    void check();
    const onFocus = () => void check();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, check]);

  // Contrôles périodiques, plus rapprochés tant qu'un problème est affiché.
  useEffect(() => {
    if (!enabled) return;
    const t = setTimeout(() => void check(), nextDelay(state));
    return () => clearTimeout(t);
  }, [enabled, check, state]);

  return { ...state, check };
}
