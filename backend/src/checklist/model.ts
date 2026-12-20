/**
 * Checklist de préparation d'une réservation côté serveur (V0.9.2.0, ANALYSE_0.9.2.0.md, P1) : une
 * entité CHECKLIST_<id de la réservation> dans la partition PLANNING, à côté de la réservation
 * (suppression atomique), avec son propre ETag : elle ne touche ni à la révision de la réservation
 * ni au marqueur SCHEDULE_VERSION. Catégories et tâches sérialisées en JSON ; contenu contrôlé par
 * `shared` à la lecture (une entité illisible n'est jamais ignorée).
 */
import {
  checklistErrors,
  pickChecklist,
  type ReservationChecklist,
} from '@monptisejour/shared/checklist';
import { STORAGE_SCHEMA_VERSION } from '../configuration/model';
import type { EntityProperties, EntityValue } from '../storage/partitionStore';

export const CHECKLIST_PREFIX = 'CHECKLIST_';

/** Checklist lue avec l'ETag interne de son entité (jamais exposé au client). */
export type StoredChecklist = { checklist: ReservationChecklist; etag: string };

export class CorruptChecklistError extends Error {
  constructor(rowKey: string, field: string) {
    super(`Entité ${rowKey} illisible : ${field}`);
  }
}

export function checklistToEntity(c: ReservationChecklist): EntityProperties {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    initializedAt: c.initializedAt,
    updatedAt: c.updatedAt,
    revision: c.revision,
    categoriesJson: JSON.stringify(c.categories),
    tasksJson: JSON.stringify(c.tasks),
  };
}

export function checklistFromEntity(
  rowKey: string,
  p: Record<string, EntityValue>,
  etag: string,
): StoredChecklist {
  let checklist: ReservationChecklist;
  try {
    checklist = {
      reservationId: rowKey.slice(CHECKLIST_PREFIX.length),
      initializedAt: p.initializedAt as string,
      updatedAt: p.updatedAt as string,
      revision: p.revision as number,
      categories: JSON.parse(String(p.categoriesJson)) as ReservationChecklist['categories'],
      tasks: JSON.parse(String(p.tasksJson)) as ReservationChecklist['tasks'],
    };
  } catch {
    throw new CorruptChecklistError(rowKey, 'categoriesJson/tasksJson');
  }
  const errors = checklistErrors(checklist);
  if (errors.length) throw new CorruptChecklistError(rowKey, errors[0]);
  return { checklist: pickChecklist(checklist), etag };
}
