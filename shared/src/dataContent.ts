import type { Booking } from './domain';
import type { Settings } from './settings';
import type { ReservationChecklist } from './checklist';
import type { Task } from './tasks';
import { migrate } from './migrations';
import { validateData } from './validation';
import { LIMITS } from './limits';

export type Data = {
  settings: Settings;
  bookings: Booking[];
  /** Checklists de préparation des réservations (format 8, V0.9.2.0) ; absentes : aucune. */
  checklists?: ReservationChecklist[];
  /** Tâches de l'hébergement (format 9, V0.9.3.0) ; absentes : aucune. */
  tasks?: Task[];
};

/** Erreur de lecture détaillée : sauvegarde refusée ou données locales illisibles. */
export class DataError extends Error {
  constructor(
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

/** Données au format courant respectant tous les invariants techniques. */
export function validData(d: Data) {
  return validateData(d).errors.length === 0;
}

/**
 * Analyse un contenu JSON brut (sauvegarde ou données locales) : taille, JSON, migration puis
 * validation. Lève une DataError détaillée si le contenu est inutilisable.
 */
export function analyzeContent(
  raw: string,
  requireVersion: boolean,
  what: 'Sauvegarde' | 'Données locales',
) {
  const s = what === 'Sauvegarde' ? '' : 's';
  if (raw.length > LIMITS.fileBytes)
    throw new DataError(`${what} trop volumineuse${s} (10 Mo maximum).`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new DataError(`${what} illisible${s} : contenu JSON invalide.`);
  }
  const m = migrate(parsed, { requireVersion });
  if (!m.ok) throw new DataError(`${what} incompatible${s} : ${m.error}`);
  const report = validateData(m.value);
  if (!report.data) throw new DataError(`${what} invalide${s}.`, report.errors);
  return { data: report.data as Data, warnings: report.warnings, from: m.from };
}
