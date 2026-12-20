/**
 * Bornes techniques des données (AUD-16), appliquées à l'import, au stockage local et aux
 * champs de saisie. Elles protègent l'application et ne remplacent pas les règles métier
 * configurables dans les paramètres.
 */
export const LIMITS = {
  /** Taille maximale d'un fichier de sauvegarde, logo compris. */
  fileBytes: 10 * 1024 * 1024,
  bookings: 5000,
  platforms: 50,
  options: 100,
  /** Nom du voyageur, de l'application, de l'hébergement, d'une plateforme ou d'une option. */
  name: 200,
  reference: 100,
  welcome: 200,
  notes: 5000,
  url: 2000,
  id: 64,
  /** Adultes, enfants, bébés et véhicules d'une réservation. */
  count: 1000,
  /** Montant maximal d'un champ financier, en centimes (1 000 000 €). */
  amountCents: 100_000_000,
  /** Taux maximal en points de base (100 %). */
  rateBp: 10_000,
  /**
   * Versements d'une réservation (V0.2.9.2) et longueur de leur libellé. Depuis V0.4.6.0
   * (décision D9, AB21), une seule limite de 50, à la saisie, à l'import et sur le serveur.
   */
  payments: 50,
  paymentLabel: 200,
  /** Règles annuelles de taxe de séjour (V0.2.9.3). */
  taxRules: 50,
  /**
   * Préparation de l'hébergement (V0.9.2.0) : catégories et tâches du modèle et de chaque
   * checklist, longueur d'un libellé. Une checklist au maximum tient dans une propriété du service
   * de tables (environ 27 000 caractères sur 32 000).
   */
  checklistCategories: 30,
  checklistTasks: 100,
  checklistLabel: 150,
  /**
   * Gestion des tâches (V0.9.3.0, arbitrage T14) : tâches (à réaliser et terminées), catégories,
   * intitulé (et nom de catégorie), description. Une tâche par entité du service de tables.
   */
  tasks: 1000,
  taskCategories: 30,
  taskTitle: 150,
  taskDescription: 5000,
} as const;

/** Versements au plus par réservation (AB21, ADR-062) : saisie, import et serveur (V0.4.6.0). */
export const MAX_PAYMENTS = LIMITS.payments;
