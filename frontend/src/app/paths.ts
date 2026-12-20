import { validDate } from '@monptisejour/shared/domain';

/**
 * Adresses de l'application (AUD-11). Toute navigation passe par ces fonctions.
 * Note : une réservation dont l'identifiant serait « new » ne serait pas adressable
 * (`/reservations/new` est la création) ; aucun identifiant généré ne prend cette valeur.
 */
export const paths = {
  home: '/',
  calendar: '/calendar',
  reservations: '/reservations',
  /** Création, éventuellement à une date choisie dans le calendrier. */
  newReservation: (date?: string) =>
    '/reservations/new' + (date ? '?date=' + encodeURIComponent(date) : ''),
  reservation: (id: string) => `/reservations/${encodeURIComponent(id)}`,
  editReservation: (id: string) => `/reservations/${encodeURIComponent(id)}/edit`,
  /** Tarification et versements d'une réservation (A12, V0.2.9.2). */
  reservationPricing: (id: string) => `/reservations/${encodeURIComponent(id)}/pricing`,
  /** Checklist de préparation d'une réservation (V0.9.2.0). */
  reservationPreparation: (id: string) => `/reservations/${encodeURIComponent(id)}/preparation`,
  /** Revenus (V0.2.9.4) : synthèse, ou onglet « details » / « platforms ». */
  revenue: (tab?: string) => '/revenue' + (tab ? '/' + encodeURIComponent(tab) : ''),
  /** Tâches de l'hébergement (V0.9.3.0) : liste, création et fiche d'une tâche. */
  tasks: '/tasks',
  newTask: '/tasks/new',
  task: (id: string) => `/tasks/${encodeURIComponent(id)}`,
  settings: (rubric?: string) => '/settings' + (rubric ? '/' + encodeURIComponent(rubric) : ''),
};

/**
 * Rubriques renommées ou fusionnées : ancienne adresse → rubrique actuelle, pour que les liens et
 * favoris existants restent valides (V0.9.1.0, décision E5 : Identité visuelle dans Apparence).
 */
export const legacyRubrics: Readonly<Record<string, string>> = { branding: 'appearance' };

/** Date d'arrivée transmise à la création ; ignorée si absente ou invalide. */
export function dateParam(value: string | null): string | undefined {
  return value && validDate(value) ? value : undefined;
}

export type Section =
  | 'Accueil'
  | 'Calendrier'
  | 'Réservations'
  | 'Revenus'
  | 'Tâches'
  | 'Paramètres';
/** Entrée du menu principal correspondant à une adresse. */
export function sectionOf(pathname: string): Section | undefined {
  if (pathname === paths.home) return 'Accueil';
  const [, first] = pathname.split('/');
  return first === 'calendar'
    ? 'Calendrier'
    : first === 'reservations'
      ? 'Réservations'
      : first === 'revenue'
        ? 'Revenus'
        : first === 'tasks'
          ? 'Tâches'
          : first === 'settings'
            ? 'Paramètres'
            : undefined;
}
export const sectionPaths: Record<Section, string> = {
  Accueil: paths.home,
  Calendrier: paths.calendar,
  Réservations: paths.reservations,
  Revenus: paths.revenue(),
  Tâches: paths.tasks,
  Paramètres: paths.settings(),
};
