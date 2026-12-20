import { describe, expect, it } from 'vitest';
import manifest from '../../version.json';
import { buildOpenApiDocument } from './openapi';

describe('description OpenAPI (ADR-040)', () => {
  const doc = buildOpenApiDocument();

  it('OpenAPI 3.1, version du produit, routes du lot', () => {
    expect(doc.openapi).toBe('3.1.0');
    expect(doc.info.version).toBe(manifest.version);
    expect(Object.keys(doc.paths)).toEqual([
      '/health',
      '/me',
      '/demo/clock',
      '/bootstrap',
      '/settings',
      '/settings/pricing',
      '/settings/preparation',
      '/settings/tasks',
      '/platforms',
      '/platforms/{id}',
      '/options',
      '/options/{id}',
      '/reservations',
      '/reservations/{id}',
      '/reservations/{id}/checklist',
      '/reservations/{id}/checklist/tasks',
      '/reservations/{id}/checklist/tasks/{taskId}',
      '/reservations/{id}/anonymize',
      '/tasks',
      '/tasks/{id}',
      '/tasks/{id}/complete',
      '/tasks/{id}/reopen',
      '/revenues/summary',
      '/revenues/monthly',
      '/revenues/details',
      '/revenues/platforms',
      '/assets/logo',
      '/backups',
      '/backups/status',
      '/backups/validate',
      '/backups/import',
      '/backups/{id}/validate',
      '/backups/{id}/restore',
      '/backups/{id}/download',
    ]);
    expect(doc.paths['/health'].get.security).toEqual([]);
    expect(Object.keys(doc.components.schemas)).toEqual([
      'Problem',
      'Health',
      'Me',
      'Bootstrap',
      'GeneralSettings',
      'SettingsResponse',
      'PricingUpdate',
      'PricingResponse',
      'ChecklistTemplate',
      'PreparationResponse',
      'ChecklistView',
      'ChecklistResponse',
      'ChecklistTaskCreate',
      'ChecklistTaskUpdate',
      'TaskSettings',
      'TaskSettingsResponse',
      'TaskResponse',
      'TasksResponse',
      'TaskCreate',
      'TaskUpdate',
      'PlatformCreate',
      'PlatformUpdate',
      'PlatformResponse',
      'OptionCreate',
      'OptionUpdate',
      'OptionResponse',
      'ReservationCreate',
      'ReservationFields',
      'ReservationResponse',
      'ReservationList',
      'RevenueSummary',
      'RevenueMonthly',
      'RevenueDetails',
      'RevenuePlatforms',
      'LogoResponse',
      'BackupInfo',
      'BackupList',
      'BackupStatus',
      'BackupValidation',
      'RestoreConfirmation',
      'RestoreResult',
      'DemoClock',
      'DemoClockResponse',
    ]);
    // Toute modification exige If-Match (ADR-039) ; en sont dispensées la création d'une
    // réservation (identifiant fourni par le client, création rejouée refusée) et les opérations
    // de sauvegarde, sans version (V0.3.6.0).
    const unversioned = new Set([
      'post /reservations',
      'post /backups',
      'post /backups/validate',
      'post /backups/import',
      'post /backups/{id}/validate',
      'post /backups/{id}/restore',
      // Heure de démonstration (V0.4.6.1) : ni stockée ni versionnée, absente hors démonstration.
      'put /demo/clock',
      // Checklists de préparation (V0.9.2.0, ADR-070) : initialisation idempotente et opérations
      // ciblées par tâche, fusionnées par le serveur (un If-Match ferait échouer la case cochée
      // par l'autre propriétaire).
      'post /reservations/{id}/checklist',
      'post /reservations/{id}/checklist/tasks',
      'patch /reservations/{id}/checklist/tasks/{taskId}',
      'delete /reservations/{id}/checklist/tasks/{taskId}',
      // Tâches de l'hébergement (V0.9.3.0, ADR-071) : création avec l'identifiant du client
      // (idempotente), coche et réouverture idempotentes, appliquées à l'état le plus récent.
      'post /tasks',
      'post /tasks/{id}/complete',
      'post /tasks/{id}/reopen',
    ]);
    for (const [path, item] of Object.entries(doc.paths))
      for (const [method, op] of Object.entries(
        item as Record<string, { parameters?: { name: string }[] }>,
      ))
        if (method !== 'get' && !unversioned.has(`${method} ${path}`))
          expect(
            op.parameters?.some((p) => p.name === 'If-Match'),
            `${method} ${path}`,
          ).toBe(true);
  });

  it('fichier versionné à jour (mise à jour : npm run openapi)', async () => {
    await expect(JSON.stringify(doc, null, 2) + '\n').toMatchFileSnapshot(
      '../openapi/openapi.json',
    );
  });
});
