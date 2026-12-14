import { seed } from '@monptisejour/shared/domain';
import { defaults } from '@monptisejour/shared/settings';
import type { Data } from '@monptisejour/shared/dataContent';
import { STORAGE_KEY } from '../repositories/localStorageRepository';

/**
 * Mode démonstration (AUD-04, AUD-05), choisi au lancement : `npm run dev:demo` ou
 * `vite build --mode demo`. Une installation normale ne peut pas basculer en démonstration.
 * La démonstration utilise des données fictives, une horloge simulée réglable et un stockage
 * distinct des données réelles.
 */
export const DEMO_MODE = import.meta.env.MODE === 'demo';
export const DEMO_STORAGE_KEY = `${STORAGE_KEY}:demonstration`;
/** Date et heure simulées de la démonstration, cohérentes avec les réservations fictives. */
export const DEMO_CLOCK = { date: '2026-12-03', time: '18:30' };
export const demoData = (): Data => ({
  settings: structuredClone(defaults),
  bookings: structuredClone(seed),
});
