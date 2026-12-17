import { useCallback, useEffect, useRef, useState } from 'react';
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
  user: { objectId: string; name: string };
  maintenance: boolean;
  maintenanceReason: string | null;
};

/**
 * Surveillance du serveur en mode `api` (V0.4.1.0) : contrôle de `/bootstrap` au démarrage, au
 * retour sur l'onglet et périodiquement (60 s, 30 s tant qu'un problème est affiché) ; session
 * expirée, accès refusé, maintenance et serveur injoignable signalés sans rien bloquer.
 * `onRemoteChange` reçoit la réaction à une configuration modifiée ailleurs (D5), par comparaison
 * avec la version connue de la source de données (`knownVersion`, V0.4.2.0) : les
 * enregistrements de cette page ne sont pas pris pour des modifications faites ailleurs.
 */
export function useServerStatus({
  client,
  enabled,
  unsaved,
  onRemoteChange,
  knownVersion,
}: {
  client: ApiClient;
  enabled: boolean;
  unsaved: boolean;
  onRemoteChange?: (change: RemoteChange) => void;
  /** Version de la configuration affichée ; null : pas de comparaison (enregistrement en cours). */
  knownVersion?: () => number | null;
}) {
  const [state, setState] = useState<ServerState>(INITIAL_STATE);
  const latest = useRef({ state, unsaved, onRemoteChange, knownVersion });
  latest.current = { state, unsaved, onRemoteChange, knownVersion };

  /** Contrôle du serveur ; retourne le problème constaté (null : aucun). */
  const check = useCallback(async (): Promise<ServerProblem> => {
    try {
      const { data } = await client.get<Bootstrap>('/bootstrap');
      const {
        state: prev,
        unsaved: dirty,
        onRemoteChange: notify,
        knownVersion: known,
      } = latest.current;
      const change = remoteChange(known ? known() : prev.configVersion, data.version, dirty);
      if (change !== 'none') notify?.(change);
      setState({
        user: data.user,
        problem: data.maintenance ? 'maintenance' : null,
        maintenanceReason: data.maintenance ? data.maintenanceReason : null,
        configVersion: data.version,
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
