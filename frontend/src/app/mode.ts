/**
 * Mode démonstration (AUD-04, AUD-05), choisi au lancement : `npm run dev:demo` ou
 * `vite build --mode demo`. Une installation normale ne peut pas basculer en démonstration.
 * Depuis V0.4.6.0 (décision D3), la démonstration est servie par le serveur (tables Azurite
 * dédiées, données fictives importées, heure simulée du serveur) ; l'horloge de l'interface est
 * fixe, alignée sur cette heure.
 */
export const DEMO_MODE = import.meta.env.MODE === 'demo';
/** Date et heure simulées de la démonstration, cohérentes avec les réservations fictives. */
export const DEMO_CLOCK = { date: '2026-12-03', time: '18:30' };
