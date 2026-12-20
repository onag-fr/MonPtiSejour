import { describe, expect, it } from 'vitest';
import { checklistProgress, validTemplate } from '@monptisejour/shared/checklist';
import { taskCounts, validTaskSettings } from '@monptisejour/shared/tasks';
import { seed } from '@monptisejour/shared/domain';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import { defaults } from '@monptisejour/shared/settings';
import { parseBackup } from './backup';
import demonstration from '../scripts/fixtures/demonstration.json?raw';

/**
 * Sauvegarde de la démonstration (V0.4.6.0, décision D3), importée par `npm run dev:demo` dans les
 * tables Azurite dédiées : données fictives et paramètres initiaux, sans écart avec la
 * démonstration d'origine (AUD-05). Depuis V0.9.2.0, préparation de l'hébergement activée avec une
 * checklist par défaut d'exemple (données illustratives du cahier des charges, jamais en
 * production) et une checklist en cours pour le prochain séjour. Depuis V0.9.3.0 (format 9),
 * gestion des tâches activée avec les catégories et tâches fictives des maquettes.
 */
describe('sauvegarde de la démonstration', () => {
  it('format courant, paramètres initiaux et réservations fictives, restaurable', () => {
    const file = JSON.parse(demonstration) as {
      schemaVersion: number;
      settings: typeof defaults;
      bookings: unknown;
    };
    expect(file.schemaVersion).toBe(SCHEMA_VERSION);
    expect({
      ...file.settings,
      preparation: defaults.preparation,
      tasks: defaults.tasks,
    }).toEqual(defaults);
    expect(file.bookings).toEqual(seed);
    expect(validTemplate(file.settings.preparation)).toBe(true);
    expect(file.settings.preparation.enabled).toBe(true);
    const data = parseBackup(demonstration);
    expect(data.bookings).toEqual(seed);
    expect(data.checklists).toHaveLength(1);
    expect(checklistProgress(data.checklists?.[0], defaults.preparation).state).toBe('progress');
    expect(validTaskSettings(file.settings.tasks)).toBe(true);
    expect(file.settings.tasks.enabled).toBe(true);
    expect(taskCounts(data.tasks ?? [])).toEqual({ open: 6, done: 2 });
  });
});
