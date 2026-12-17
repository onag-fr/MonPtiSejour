import { useEffect, useMemo, useState } from 'react';
import type { Booking } from '@monptisejour/shared/domain';
import type { Settings } from '@monptisejour/shared/settings';
import {
  type ApiRevenueSource,
  localReports,
  reportsFor,
  revenueFailure,
  type RevenueReports,
  type RevenueRequest,
} from '../api/revenueSource';

type Tab = 'summary' | 'details' | 'platforms';

/**
 * Réponses des revenus de l'onglet (V0.4.4.0). Mode local : calculées pendant le rendu, comme
 * avant. Mode `api` (D5, D6) : lues sur le serveur ; pendant une nouvelle lecture, les chiffres
 * précédents restent affichés ; en cas d'échec, message et `retry`. Les réponses gardées sont
 * oubliées dès que les réservations ou les paramètres affichés changent.
 */
export function useRevenueReports({
  remote,
  tab,
  request,
  bookings,
  settings,
  today,
}: {
  remote?: ApiRevenueSource;
  tab: Tab;
  request: RevenueRequest;
  bookings: Booking[];
  settings: Settings;
  today: string;
}): { data?: RevenueReports; loading: boolean; error?: string; retry: () => void } {
  const key = JSON.stringify([tab, request.year, request.platform, request.mode]);
  // Nouvelle génération à chaque changement des données affichées (enregistrement ou mise à
  // jour venue d'ailleurs) : les réponses gardées sont alors relues.
  const generation = useMemo(() => ({ bookings, settings }), [bookings, settings]);
  const [state, setState] = useState<{ key: string; data?: RevenueReports; error?: string }>({
    key: '',
  });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!remote) return;
    let live = true;
    const [t, year, platform, mode] = JSON.parse(key) as [
      Tab,
      number,
      string | null,
      RevenueRequest['mode'],
    ];
    remote.load(reportsFor(t), { year, platform, mode }, generation).then(
      (data) => {
        if (live) setState({ key, data });
      },
      (err: unknown) => {
        if (live) setState((s) => ({ key, data: s.data, error: revenueFailure(err) }));
      },
    );
    return () => {
      live = false;
    };
  }, [remote, key, generation, attempt]);
  const retry = () => setAttempt((a) => a + 1);
  if (!remote)
    return {
      data: localReports(reportsFor(tab), request, bookings, settings, today),
      loading: false,
      retry,
    };
  const current = state.key === key;
  return {
    data: current && state.error ? undefined : state.data,
    loading: !current,
    error: current ? state.error : undefined,
    retry,
  };
}
