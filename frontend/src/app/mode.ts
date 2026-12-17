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
/**
 * Source des données (V0.4.1.0, décision D3) : `local` par défaut (stockage du navigateur,
 * démonstration, tests actuels) ; `api` si le build est fait avec VITE_DATA_SOURCE=api
 * (`npm run dev:full`, paquet) : surveillance du serveur, puis données sur le serveur à partir de
 * 0.4.2. La démonstration reste locale jusqu'en 0.4.6.
 */
export const DATA_SOURCE: 'local' | 'api' =
  !DEMO_MODE && import.meta.env.VITE_DATA_SOURCE === 'api' ? 'api' : 'local';
export const DEMO_STORAGE_KEY = `${STORAGE_KEY}:demonstration`;
/**
 * Réservations du mode `api` en V0.4.2.0 (décision D2), stockées à part de celles du mode local.
 * Depuis V0.4.3.0, ni lues ni écrites (décision D2 du lot) : laissées intactes jusqu'à la purge
 * des données locales (0.4.6.0, CONFIDENTIALITE.md).
 */
export const SERVER_STORAGE_KEY = `${STORAGE_KEY}:serveur`;
/** Date et heure simulées de la démonstration, cohérentes avec les réservations fictives. */
export const DEMO_CLOCK = { date: '2026-12-03', time: '18:30' };
export const demoData = (): Data => ({
  settings: structuredClone(defaults),
  bookings: structuredClone(seed),
});
