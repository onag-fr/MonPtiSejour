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
   * Versements d'une réservation (V0.2.9.2) et longueur de leur libellé. Borne de lecture des
   * données du navigateur et des sauvegardes, conservée jusqu'en 0.4.6 ; la saisie est limitée à
   * MAX_PAYMENTS (V0.4.3.0, décision D7).
   */
  payments: 100,
  paymentLabel: 200,
  /** Règles annuelles de taxe de séjour (V0.2.9.3). */
  taxRules: 50,
} as const;

/**
 * Versements au plus par réservation à la saisie (V0.4.3.0, D7) et côté serveur (AB21, ADR-062).
 * LIMITS.payments reste la borne de lecture, pour ne rendre aucune donnée existante illisible.
 */
export const MAX_PAYMENTS = 50;
