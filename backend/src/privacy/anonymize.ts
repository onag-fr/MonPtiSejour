/**
 * Règles d'anonymisation (V0.3.6.0, AB13, ADR-064, décision D3 du 17 décembre 2026) : 24 mois
 * après la date de départ, le nom du voyageur est remplacé, la référence, les notes et les
 * libellés des versements effacés, le mode d'accueil remis à sa valeur initiale et le motif d'un
 * remboursement (obligatoire) remplacé. Dates, plateforme, composition, véhicules, options,
 * tarification, montants et dates des versements sont conservés (revenus et indicateurs).
 * Fonctions pures ; anonymiser deux fois ne change rien (idempotence).
 */
import type { Booking } from '@monptisejour/shared/domain';
import { isDeepStrictEqual } from 'node:util';

export const RETENTION_MONTHS = 24;
export const ANONYMIZED_NAME = 'Voyageur anonymisé';
export const ANONYMIZED_REFUND_REASON = 'Anonymisé';
/** Mode d'accueil initial d'une réservation (valeur par défaut de `shared`). */
export const DEFAULT_WELCOME = 'À définir';

/** Date (AAAA-MM-JJ) à laquelle une réservation devient anonymisable : départ + 24 mois. */
export function anonymizationDate(end: string, months = RETENTION_MONTHS): string {
  const [y, m, d] = end.split('-').map(Number);
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  // Jour absent du mois d'arrivée (29 février, 31) : dernier jour du mois.
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(Math.min(d, last))}`;
}

/** Vrai si le délai de conservation est écoulé à la date murale donnée. */
export const isDue = (b: Pick<Booking, 'end'>, today: string) => anonymizationDate(b.end) <= today;

/** Réservation anonymisée selon les règles validées. */
export function anonymizeBooking(b: Booking): Booking {
  const out: Booking = {
    ...b,
    name: ANONYMIZED_NAME,
    reference: '',
    notes: '',
    welcome: DEFAULT_WELCOME,
  };
  if (b.payments)
    out.payments = b.payments.map((p) => ({
      ...p,
      label: p.amountCents < 0 ? ANONYMIZED_REFUND_REASON : '',
    }));
  return out;
}

/** Vrai si la réservation contient encore des données à anonymiser. */
export const needsAnonymization = (b: Booking) => !isDeepStrictEqual(anonymizeBooking(b), b);
