import { useEffect, useState } from 'react';
import { wallClock, type WallClock } from '@monptisejour/shared/clock';

/**
 * Date et heure courantes de l'hébergement (AUD-04). Horloge réelle rafraîchie toutes les
 * 30 secondes ; horloge simulée et réglable uniquement si une heure de démonstration est fournie.
 */
export function useClock(simulated?: WallClock) {
  const [clock, setClock] = useState<WallClock>(() => simulated ?? wallClock());
  useEffect(() => {
    if (simulated) return;
    const timer = setInterval(() => setClock(wallClock()), 30_000);
    return () => clearInterval(timer);
  }, [simulated]);
  return {
    ...clock,
    /** Réglage de l'horloge ; absent avec l'horloge réelle. */
    adjust: simulated
      ? (next: Partial<WallClock>) => setClock((c) => ({ ...c, ...next }))
      : undefined,
  };
}
