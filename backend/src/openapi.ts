/**
 * Description OpenAPI 3.1 de l'API (ADR-040), produite à partir des contrats Zod (AB06), sans
 * dépendance supplémentaire. Enrichie à chaque lot ; versionnée dans backend/openapi/openapi.json
 * (test de cohérence : openapi.test.ts, mise à jour par `npm run openapi`). Jamais publiée.
 */
import { z } from 'zod';
import manifest from '../../version.json';
import {
  BackupInfoSchema,
  BackupValidationSchema,
  RestoreConfirmationSchema,
  DemoClockSchema,
  DemoClockResponseSchema,
  RestoreResultSchema,
  BackupListSchema,
  BackupStatusSchema,
  BootstrapSchema,
  GeneralSettingsSchema,
  HealthSchema,
  MeSchema,
  OptionCreateSchema,
  OptionResponseSchema,
  OptionUpdateSchema,
  PlatformCreateSchema,
  PlatformResponseSchema,
  PlatformUpdateSchema,
  PricingResponseSchema,
  PricingUpdateSchema,
  ChecklistTemplateSchema,
  PreparationResponseSchema,
  ChecklistViewSchema,
  ChecklistResponseSchema,
  ChecklistTaskCreateSchema,
  ChecklistTaskUpdateSchema,
  TaskCreateSchema,
  TaskResponseSchema,
  TaskSettingsResponseSchema,
  TaskSettingsSchema,
  TasksResponseSchema,
  TaskUpdateSchema,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  LogoResponseSchema,
  ProblemSchema,
  ReservationCreateSchema,
  ReservationFieldsSchema,
  ReservationListSchema,
  ReservationResponseSchema,
  RevenueDetailsSchema,
  RevenueMonthlySchema,
  RevenuePlatformsSchema,
  RevenueSummarySchema,
  SettingsResponseSchema,
} from './contracts';
import { CLIENT_HEADER } from './security';

const schema = (s: z.ZodType) => z.toJSONSchema(s, { target: 'draft-2020-12' });
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const problem = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ref('Problem') } },
});
const json = (description: string, name: string) => ({
  description,
  content: { 'application/json': { schema: ref(name) } },
});
const authErrors = {
  '401': problem('Session absente ou expirée (UNAUTHENTICATED)'),
  '403': problem('Utilisateur non autorisé (FORBIDDEN)'),
};
const unavailable = {
  '503': problem('Stockage non initialisé (SERVICE_UNAVAILABLE) ou maintenance (MAINTENANCE)'),
};
const etag = {
  ETag: { description: 'Version de la configuration, "<n>"', schema: { type: 'string' } },
};
const versioned = (description: string, name: string) => ({
  ...json(description, name),
  headers: etag,
});
const body = (name: string) => ({
  required: true,
  content: { 'application/json': { schema: ref(name) } },
});
const ifMatch = {
  name: 'If-Match',
  in: 'header',
  required: true,
  description: 'Version de la configuration lue, "<n>" (pas de joker)',
  schema: { type: 'string' },
};
const idPath = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
/** Fichier de sauvegarde brut (V0.3.6.0). */
const rawBackup = {
  required: true,
  content: { 'application/json': { schema: { type: 'object' } } },
};
/** Réponses d'une restauration ou d'un import (V0.3.6.0). */
const restoreResponses = {
  '200': {
    ...json('Restauration terminée, maintenance levée', 'RestoreResult'),
    headers: etag,
  },
  '400': problem('Sauvegarde invalide (INVALID_BACKUP, avec `issues`) ou corps invalide'),
  ...authErrors,
  '409': problem('Empreinte différente ou avertissements non acceptés (CONFIRMATION_REQUIRED)'),
  '413': problem('Fichier trop volumineux (PAYLOAD_TOO_LARGE)'),
  '503': problem(
    'Maintenance déjà active (MAINTENANCE), restauration interrompue et reprise automatiquement (RESTORE_FAILED), stockage indisponible',
  ),
};
/** Erreurs communes des écritures de configuration (V0.3.3.0, ADR-039). */
const writeErrors = {
  '400': problem(
    'Corps invalide (VALIDATION_ERROR), règle métier (INVALID_SETTINGS), If-Match mal formé (INVALID_IF_MATCH)',
  ),
  ...authErrors,
  '412': problem('Version périmée (PRECONDITION_FAILED)'),
  '428': problem('If-Match absent (PRECONDITION_REQUIRED)'),
  ...unavailable,
};

/** Réservations (V0.3.4.0) : révision exposée dans l'ETag (décision 2), If-Match pour modifier. */
const revisionTag = {
  ETag: { description: 'Révision de la réservation, "<n>"', schema: { type: 'string' } },
};
const revisionIfMatch = {
  ...ifMatch,
  description: 'Révision de la réservation lue, "<n>" (pas de joker)',
};
const reservationWriteErrors = {
  '400': problem(
    'Corps invalide (VALIDATION_ERROR), invariant ou règle métier (INVALID_RESERVATION, motifs dans issues : structure, dates, guests, name, platform, options, vehicles), réservation trop volumineuse (RESERVATION_TOO_LARGE)',
  ),
  ...authErrors,
  '409': problem(
    'Chevauchement (OVERLAP, réservations concernées dans conflicts, sans nom) ou modifications concurrentes répétées (CONCURRENT_MODIFICATION)',
  ),
  ...unavailable,
};
/** Checklists de préparation (V0.9.2.0) : opérations ciblées sans If-Match (ADR-070). */
const checklistWriteErrors = {
  '400': problem('Corps invalide (VALIDATION_ERROR) ou tâche invalide (INVALID_TASK)'),
  ...authErrors,
  '404': problem('Réservation (NOT_FOUND) ou tâche (TASK_NOT_FOUND) inconnue'),
  '409': problem(
    'Préparation désactivée (CHECKLIST_DISABLED), séjour terminé (STAY_ENDED), checklist non initialisée (CHECKLIST_NOT_INITIALIZED), limite (LIMIT_REACHED) ou modifications concurrentes répétées (CONCURRENT_MODIFICATION)',
  ),
  ...unavailable,
};
/** Tâches de l'hébergement (V0.9.3.0, ADR-071). */
const taskWriteErrors = {
  '400': problem('Corps invalide (VALIDATION_ERROR) ou saisie invalide (INVALID_TASK)'),
  ...authErrors,
  '409': problem(
    'Gestion des tâches désactivée (TASKS_DISABLED), catégorie supprimée entre-temps (UNKNOWN_CATEGORY), limite (LIMIT_REACHED), identifiant déjà utilisé pour un autre contenu (ID_CONFLICT) ou modifications concurrentes répétées (CONCURRENT_MODIFICATION)',
  ),
  ...unavailable,
};
const taskRevisionIfMatch = {
  ...ifMatch,
  description: 'Révision de la tâche lue, "<n>" (pas de joker)',
};
const taskEtag = (description: string) => ({
  ...json(description, 'TaskResponse'),
  headers: { ETag: { description: 'Révision de la tâche, "<n>"', schema: { type: 'string' } } },
});
const query = (name: string, description: string, schema: object) => ({
  name,
  in: 'query',
  required: false,
  description,
  schema,
});

/** Revenus (V0.3.5.0, AB07) : filtres communs. */
const revenueFilters = (withPlatform: boolean) => [
  query('year', 'Année civile (par défaut : année en cours à l’heure de l’hébergement)', {
    type: 'integer',
    minimum: 2000,
    maximum: 2100,
  }),
  ...(withPlatform ? [query('platformId', 'Plateforme', { type: 'string' })] : []),
  query('mode', 'Activité ou encaissements (refusé si le suivi des versements est désactivé)', {
    type: 'string',
    enum: ['activity', 'collections'],
  }),
];
const revenueResponses = (description: string, name: string) => ({
  '200': json(description, name),
  '400': problem('Filtre invalide (INVALID_QUERY)'),
  ...authErrors,
  '409': problem(
    'Mode Encaissements avec le suivi des versements désactivé (PAYMENT_TRACKING_DISABLED)',
  ),
  ...unavailable,
});
const logoContent = Object.fromEntries(
  LOGO_TYPES.map((t) => [t, { schema: { type: 'string', format: 'binary' } }]),
);

export function buildOpenApiDocument() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'MonPtiSéjour API',
      version: manifest.version,
      description:
        "API privée de MonPtiSéjour, même origine que l'interface. Écritures : en-têtes Origin " +
        `autorisé et ${CLIENT_HEADER}: 1 obligatoires (sinon 403 CSRF_REJECTED). Erreurs au ` +
        'format RFC 9457. Aucune réponse mise en cache.',
    },
    servers: [{ url: '/api/v1' }],
    paths: {
      '/health': {
        get: {
          summary: 'Santé publique minimale (sans authentification)',
          security: [],
          responses: {
            '200': json('Service disponible', 'Health'),
            '503': json('Stockage pas encore initialisé (status: unavailable)', 'Health'),
          },
        },
      },
      '/me': {
        get: {
          summary: 'Utilisateur courant',
          responses: { '200': json('Utilisateur authentifié et autorisé', 'Me'), ...authErrors },
        },
      },
      '/demo/clock': {
        put: {
          summary:
            'Heure de démonstration (V0.4.6.1) : déplace l’heure simulée du serveur ; présent seulement si le serveur a démarré avec une heure simulée (jamais en production)',
          requestBody: body('DemoClock'),
          responses: {
            '200': json('Heure de l’hébergement après déplacement', 'DemoClockResponse'),
            '400': problem('Date ou heure invalide (VALIDATION_ERROR)'),
            ...authErrors,
            '404': problem('Heure réelle : point d’accès absent (NOT_FOUND)'),
          },
        },
      },
      '/bootstrap': {
        get: {
          summary: 'Démarrage du frontend : configuration sans réservations (ADR-041)',
          responses: {
            '200': versioned('Configuration, utilisateur, version, horloge', 'Bootstrap'),
            ...authErrors,
            ...unavailable,
          },
        },
      },
      '/settings': {
        get: {
          summary: 'Paramètres de l’hébergement (entité SETTINGS)',
          responses: {
            '200': versioned('Paramètres et version', 'SettingsResponse'),
            ...authErrors,
            ...unavailable,
          },
        },
        put: {
          summary: 'Paramètres généraux (rubriques hors Tarification)',
          parameters: [ifMatch],
          requestBody: body('GeneralSettings'),
          responses: {
            '200': versioned('Paramètres enregistrés', 'SettingsResponse'),
            ...writeErrors,
          },
        },
      },
      '/settings/pricing': {
        put: {
          summary: 'Rubrique Tarification en une transaction (tarifs, taxe, suivi, taux)',
          parameters: [ifMatch],
          requestBody: body('PricingUpdate'),
          responses: {
            '200': versioned('Tarification enregistrée', 'PricingResponse'),
            '404': problem('Plateforme inconnue ou supprimée (NOT_FOUND)'),
            ...writeErrors,
          },
        },
      },
      '/settings/preparation': {
        put: {
          summary:
            'Préparation de l’hébergement : checklist par défaut et activation en une transaction ; sans effet sur les checklists déjà créées',
          parameters: [ifMatch],
          requestBody: body('ChecklistTemplate'),
          responses: {
            '200': versioned('Checklist par défaut enregistrée', 'PreparationResponse'),
            ...writeErrors,
          },
        },
      },
      '/settings/tasks': {
        put: {
          summary:
            'Gestion des tâches (V0.9.3.0) : activation et catégories en une transaction ; une catégorie supprimée vaut « Sans catégorie » pour ses tâches',
          parameters: [ifMatch],
          requestBody: body('TaskSettings'),
          responses: {
            '200': versioned('Gestion des tâches enregistrée', 'TaskSettingsResponse'),
            ...writeErrors,
          },
        },
      },
      '/platforms': {
        post: {
          summary: 'Création d’une plateforme (identifiant fourni par le client)',
          parameters: [ifMatch],
          requestBody: body('PlatformCreate'),
          responses: {
            '201': versioned('Plateforme créée', 'PlatformResponse'),
            '409': problem('Identifiant existant (ALREADY_EXISTS) ou limite (LIMIT_REACHED)'),
            ...writeErrors,
          },
        },
      },
      '/platforms/{id}': {
        put: {
          summary: 'Modification d’une plateforme (hors taux : rubrique Tarification)',
          parameters: [idPath, ifMatch],
          requestBody: body('PlatformUpdate'),
          responses: {
            '200': versioned('Plateforme enregistrée', 'PlatformResponse'),
            '404': problem('Plateforme inconnue ou supprimée (NOT_FOUND)'),
            ...writeErrors,
          },
        },
        delete: {
          summary: 'Suppression logique (ADR-067) ; refusée si la plateforme est utilisée',
          parameters: [idPath, ifMatch],
          responses: {
            '204': { description: 'Plateforme supprimée', headers: etag },
            '404': problem('Plateforme inconnue ou supprimée (NOT_FOUND)'),
            '409': problem('Plateforme utilisée par une réservation (IN_USE)'),
            ...writeErrors,
          },
        },
      },
      '/options': {
        post: {
          summary: 'Création d’une option de l’hébergement',
          parameters: [ifMatch],
          requestBody: body('OptionCreate'),
          responses: {
            '201': versioned('Option créée', 'OptionResponse'),
            '409': problem('Identifiant existant (ALREADY_EXISTS) ou limite (LIMIT_REACHED)'),
            ...writeErrors,
          },
        },
      },
      '/options/{id}': {
        put: {
          summary: 'Modification d’une option',
          parameters: [idPath, ifMatch],
          requestBody: body('OptionUpdate'),
          responses: {
            '200': versioned('Option enregistrée', 'OptionResponse'),
            '404': problem('Option inconnue ou supprimée (NOT_FOUND)'),
            ...writeErrors,
          },
        },
        delete: {
          summary: 'Suppression logique (ADR-067) ; refusée si l’option est utilisée',
          parameters: [idPath, ifMatch],
          responses: {
            '204': { description: 'Option supprimée', headers: etag },
            '404': problem('Option inconnue ou supprimée (NOT_FOUND)'),
            '409': problem('Option utilisée par une réservation (IN_USE)'),
            ...writeErrors,
          },
        },
      },
      '/reservations': {
        get: {
          summary: 'Réservations, par date et heure d’arrivée',
          parameters: [
            query('status', 'Statut calculé à l’heure de l’hébergement', {
              type: 'string',
              enum: ['upcoming', 'current', 'past'],
            }),
            query('from', 'Début de période (séjour touchant au moins un jour, départ compris)', {
              type: 'string',
              format: 'date',
            }),
            query('to', 'Fin de période', { type: 'string', format: 'date' }),
            query('platformId', 'Plateforme', { type: 'string' }),
          ],
          responses: {
            '200': json('Réservations et leurs révisions', 'ReservationList'),
            '400': problem('Filtre invalide (INVALID_QUERY)'),
            ...authErrors,
            ...unavailable,
          },
        },
        post: {
          summary:
            'Création (identifiant UUID fourni par le client ; création rejouée : 409 ALREADY_EXISTS)',
          requestBody: body('ReservationCreate'),
          responses: {
            '201': {
              ...json('Réservation créée, avec les avertissements', 'ReservationResponse'),
              headers: revisionTag,
            },
            ...reservationWriteErrors,
            '409': problem(
              'Identifiant existant (ALREADY_EXISTS), chevauchement (OVERLAP) ou modifications concurrentes répétées (CONCURRENT_MODIFICATION)',
            ),
          },
        },
      },
      '/reservations/{id}': {
        get: {
          summary: 'Réservation',
          parameters: [idPath],
          responses: {
            '200': {
              ...json('Réservation et sa révision', 'ReservationResponse'),
              headers: revisionTag,
            },
            '404': problem('Réservation inconnue (NOT_FOUND)'),
            ...authErrors,
            ...unavailable,
          },
        },
        put: {
          summary: 'Modification (tarification et versements compris)',
          parameters: [idPath, revisionIfMatch],
          requestBody: body('ReservationFields'),
          responses: {
            '200': {
              ...json('Réservation enregistrée, avec les avertissements', 'ReservationResponse'),
              headers: revisionTag,
            },
            '404': problem('Réservation inconnue (NOT_FOUND)'),
            '412': problem('Révision périmée (PRECONDITION_FAILED)'),
            '428': problem('If-Match absent (PRECONDITION_REQUIRED)'),
            ...reservationWriteErrors,
          },
        },
        delete: {
          summary: 'Suppression définitive, versements compris (AB02)',
          parameters: [idPath, revisionIfMatch],
          responses: {
            '204': { description: 'Réservation supprimée' },
            '400': problem('If-Match mal formé (INVALID_IF_MATCH)'),
            ...authErrors,
            '404': problem('Réservation inconnue (NOT_FOUND)'),
            '412': problem('Révision périmée (PRECONDITION_FAILED)'),
            '428': problem('If-Match absent (PRECONDITION_REQUIRED)'),
            ...unavailable,
          },
        },
      },
      '/reservations/{id}/checklist': {
        get: {
          summary:
            'Checklist de préparation (V0.9.2.0), en lecture seule : ne crée jamais de checklist',
          parameters: [idPath],
          responses: {
            '200': json('Checklist initialisée, ou initialized: false', 'ChecklistView'),
            '404': problem('Réservation inconnue (NOT_FOUND)'),
            ...authErrors,
            ...unavailable,
          },
        },
        post: {
          summary:
            'Initialisation idempotente : copie de la checklist par défaut (201) ou checklist existante (200)',
          parameters: [idPath],
          responses: {
            '200': json('Checklist déjà initialisée', 'ChecklistResponse'),
            '201': json('Checklist créée', 'ChecklistResponse'),
            ...checklistWriteErrors,
          },
        },
      },
      '/reservations/{id}/checklist/tasks': {
        post: {
          summary:
            'Ajout d’une tâche spécifique (identifiant fourni par le client : un nouvel essai ne crée pas de doublon)',
          parameters: [idPath],
          requestBody: body('ChecklistTaskCreate'),
          responses: {
            '200': json('Checklist à jour', 'ChecklistResponse'),
            ...checklistWriteErrors,
          },
        },
      },
      '/reservations/{id}/checklist/tasks/{taskId}': {
        patch: {
          summary:
            'Modification partielle d’une tâche (réalisée, libellé, regroupement, position), sans If-Match : fusionnée par le serveur (ADR-070)',
          parameters: [
            idPath,
            { name: 'taskId', in: 'path', required: true, schema: { type: 'string' } },
          ],
          requestBody: body('ChecklistTaskUpdate'),
          responses: {
            '200': json('Checklist à jour', 'ChecklistResponse'),
            ...checklistWriteErrors,
          },
        },
        delete: {
          summary: 'Suppression d’une tâche (sans effet si elle est déjà supprimée)',
          parameters: [
            idPath,
            { name: 'taskId', in: 'path', required: true, schema: { type: 'string' } },
          ],
          responses: {
            '200': json('Checklist à jour', 'ChecklistResponse'),
            ...checklistWriteErrors,
          },
        },
      },
      '/reservations/{id}/anonymize': {
        post: {
          summary:
            'Anonymisation anticipée (droit des personnes, AB13) : nom remplacé, référence, notes et libellés effacés, mode d’accueil réinitialisé ; dates et montants conservés',
          parameters: [idPath, revisionIfMatch],
          responses: {
            '200': {
              ...json(
                'Réservation anonymisée (inchangée si elle l’était déjà)',
                'ReservationResponse',
              ),
              headers: revisionTag,
            },
            '400': problem('If-Match mal formé (INVALID_IF_MATCH)'),
            ...authErrors,
            '404': problem('Réservation inconnue (NOT_FOUND)'),
            '409': problem('Modification concurrente (CONCURRENT_MODIFICATION)'),
            '412': problem('Révision périmée (PRECONDITION_FAILED)'),
            '428': problem('If-Match absent (PRECONDITION_REQUIRED)'),
            ...unavailable,
          },
        },
      },
      '/tasks': {
        get: {
          summary:
            'Tâches de l’hébergement (V0.9.3.0), à réaliser et terminées ; lecture permise même désactivée',
          responses: {
            '200': json('Toutes les tâches', 'TasksResponse'),
            ...authErrors,
            ...unavailable,
          },
        },
        post: {
          summary:
            'Création (identifiant fourni par le client) : renvoyée avec le même contenu, la tâche existante est rendue (200, aucun doublon)',
          requestBody: body('TaskCreate'),
          responses: {
            '201': taskEtag('Tâche créée'),
            '200': taskEtag('Tâche déjà créée (nouvelle tentative)'),
            ...taskWriteErrors,
          },
        },
      },
      '/tasks/{id}': {
        get: {
          summary: 'Une tâche, avec sa révision dans l’ETag',
          parameters: [idPath],
          responses: {
            '200': taskEtag('Tâche'),
            '404': problem('Tâche inconnue (NOT_FOUND)'),
            ...authErrors,
            ...unavailable,
          },
        },
        patch: {
          summary:
            'Modification de la fiche : intitulé, description, catégorie et état ; champs absents inchangés',
          parameters: [idPath, taskRevisionIfMatch],
          requestBody: body('TaskUpdate'),
          responses: {
            '200': taskEtag('Tâche modifiée'),
            '404': problem('Tâche inconnue (NOT_FOUND)'),
            '412': problem('Révision périmée (PRECONDITION_FAILED)'),
            '428': problem('If-Match absent (PRECONDITION_REQUIRED)'),
            ...taskWriteErrors,
          },
        },
        delete: {
          summary: 'Suppression définitive confirmée, y compris d’une tâche terminée',
          parameters: [idPath, taskRevisionIfMatch],
          responses: {
            '204': { description: 'Tâche supprimée' },
            '404': problem('Tâche inconnue (NOT_FOUND)'),
            '412': problem('Révision périmée (PRECONDITION_FAILED)'),
            '428': problem('If-Match absent (PRECONDITION_REQUIRED)'),
            ...taskWriteErrors,
          },
        },
      },
      '/tasks/{id}/complete': {
        post: {
          summary:
            'Réalisation, sans If-Match et idempotente (déjà terminée : inchangée, date de réalisation d’origine conservée)',
          parameters: [idPath],
          responses: {
            '200': taskEtag('Tâche terminée'),
            '404': problem('Tâche inconnue (NOT_FOUND)'),
            ...taskWriteErrors,
          },
        },
      },
      '/tasks/{id}/reopen': {
        post: {
          summary: 'Réouverture, sans If-Match et idempotente (date de réalisation effacée)',
          parameters: [idPath],
          responses: {
            '200': taskEtag('Tâche à réaliser'),
            '404': problem('Tâche inconnue (NOT_FOUND)'),
            ...taskWriteErrors,
          },
        },
      },
      '/revenues/summary': {
        get: {
          summary:
            'Synthèse : cartes, indicateurs (année et année précédente), répartition, années',
          parameters: revenueFilters(true),
          responses: revenueResponses('Synthèse des revenus', 'RevenueSummary'),
        },
      },
      '/revenues/monthly': {
        get: {
          summary: 'Douze mois : activité, encaissements, total et moyenne mensuelle',
          parameters: revenueFilters(true),
          responses: revenueResponses('Revenus mensuels', 'RevenueMonthly'),
        },
      },
      '/revenues/details': {
        get: {
          summary: 'Total toutes années (année ignorée) et évolution annuelle',
          parameters: revenueFilters(true),
          responses: revenueResponses('Détail des revenus', 'RevenueDetails'),
        },
      },
      '/revenues/platforms': {
        get: {
          summary: 'Comparaison des plateformes de l’année (filtre de plateforme ignoré)',
          parameters: revenueFilters(false),
          responses: revenueResponses('Comparaison des plateformes', 'RevenuePlatforms'),
        },
      },
      '/assets/logo': {
        get: {
          summary: 'Logo de l’hébergement (image binaire)',
          responses: {
            '200': { description: 'Logo', content: logoContent },
            '404': problem('Aucun logo (NOT_FOUND)'),
            ...authErrors,
            ...unavailable,
          },
        },
        put: {
          summary: `Nouveau logo : PNG, JPEG ou WebP de ${LOGO_MAX_BYTES} octets au plus, format vérifié sur le contenu`,
          parameters: [ifMatch],
          requestBody: { required: true, content: logoContent },
          responses: {
            '200': versioned(
              'Logo enregistré, nouvelle version de la configuration',
              'LogoResponse',
            ),
            '400': problem(
              'Image invalide ou type non pris en charge (INVALID_IMAGE), If-Match mal formé (INVALID_IF_MATCH)',
            ),
            ...authErrors,
            '412': problem('Version périmée (PRECONDITION_FAILED)'),
            '413': problem('Image trop volumineuse (PAYLOAD_TOO_LARGE)'),
            '428': problem('If-Match absent (PRECONDITION_REQUIRED)'),
            ...unavailable,
          },
        },
        delete: {
          summary: 'Suppression du logo',
          parameters: [ifMatch],
          responses: {
            '200': versioned('Logo supprimé, nouvelle version de la configuration', 'LogoResponse'),
            '404': problem('Aucun logo (NOT_FOUND)'),
            ...writeErrors,
          },
        },
      },
      '/backups': {
        get: {
          summary: 'Sauvegardes du serveur, les plus récentes d’abord (manifestes)',
          responses: {
            '200': json('Sauvegardes', 'BackupList'),
            ...authErrors,
            '503': problem(
              'Stockage non initialisé (SERVICE_UNAVAILABLE) ou stockage de sauvegarde indisponible (BACKUP_UNAVAILABLE)',
            ),
          },
        },
        post: {
          summary: 'Sauvegarde manuelle de l’état courant (lecture cohérente des deux tables)',
          responses: {
            '201': json('Sauvegarde créée et vérifiée', 'BackupInfo'),
            ...authErrors,
            '503': problem(
              'Maintenance (MAINTENANCE), stockage non initialisé (SERVICE_UNAVAILABLE) ou de sauvegarde indisponible (BACKUP_UNAVAILABLE)',
            ),
          },
        },
      },
      '/backups/status': {
        get: {
          summary: 'Dernière sauvegarde réussie, prochaine exécution, maintenance',
          responses: {
            '200': json('État des sauvegardes', 'BackupStatus'),
            ...authErrors,
            '503': problem('Stockage indisponible (SERVICE_UNAVAILABLE, BACKUP_UNAVAILABLE)'),
          },
        },
      },
      '/backups/validate': {
        post: {
          summary:
            'Analyse d’un fichier de sauvegarde (formats 1 à 7, 10 Mo au plus) avant toute modification',
          requestBody: rawBackup,
          responses: {
            '200': json('Erreurs, avertissements, résumé et empreinte', 'BackupValidation'),
            '400': problem('Fichier absent (VALIDATION_ERROR)'),
            ...authErrors,
            '413': problem('Fichier trop volumineux (PAYLOAD_TOO_LARGE)'),
          },
        },
      },
      '/backups/import': {
        post: {
          summary:
            'Import confirmé d’un fichier : restauration sous maintenance avec sauvegarde préalable (ADR-043)',
          parameters: [
            {
              name: 'X-Backup-Sha256',
              in: 'header',
              required: true,
              description: 'Empreinte renvoyée par /backups/validate',
              schema: { type: 'string' },
            },
            {
              name: 'X-Accept-Warnings',
              in: 'header',
              required: false,
              description: '`true` : avertissements métier acceptés',
              schema: { type: 'string' },
            },
          ],
          requestBody: rawBackup,
          responses: restoreResponses,
        },
      },
      '/backups/{id}/validate': {
        post: {
          summary: 'Analyse d’une sauvegarde du serveur',
          parameters: [idPath],
          responses: {
            '200': json('Erreurs, avertissements, résumé et empreinte', 'BackupValidation'),
            '404': problem('Sauvegarde inconnue (NOT_FOUND)'),
            ...authErrors,
            '503': problem('Stockage indisponible (SERVICE_UNAVAILABLE, BACKUP_UNAVAILABLE)'),
          },
        },
      },
      '/backups/{id}/restore': {
        post: {
          summary: 'Restauration confirmée d’une sauvegarde du serveur (ADR-043)',
          parameters: [idPath],
          requestBody: body('RestoreConfirmation'),
          responses: { ...restoreResponses, '404': problem('Sauvegarde inconnue (NOT_FOUND)') },
        },
      },
      '/backups/{id}/download': {
        get: {
          summary:
            'Téléchargement d’une sauvegarde : JSON non chiffré (ADR-069), jamais mis en cache, tracé',
          parameters: [idPath],
          responses: {
            '200': {
              description: 'Fichier de sauvegarde (format 7 et section serveur)',
              headers: {
                'Content-Disposition': {
                  description: 'attachment; filename="MonPtiSejour-Sauvegarde-<id>.json"',
                  schema: { type: 'string' },
                },
              },
              content: { 'application/json': { schema: { type: 'object' } } },
            },
            '404': problem('Sauvegarde inconnue (NOT_FOUND)'),
            ...authErrors,
            '503': problem('Stockage indisponible (SERVICE_UNAVAILABLE, BACKUP_UNAVAILABLE)'),
          },
        },
      },
    },
    components: {
      securitySchemes: {
        easyAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'AppServiceAuthSession',
          description: 'Session Easy Auth (Microsoft Entra ID) gérée par App Service.',
        },
      },
      schemas: {
        Problem: schema(ProblemSchema),
        Health: schema(HealthSchema),
        Me: schema(MeSchema),
        Bootstrap: schema(BootstrapSchema),
        GeneralSettings: schema(GeneralSettingsSchema),
        SettingsResponse: schema(SettingsResponseSchema),
        PricingUpdate: schema(PricingUpdateSchema),
        PricingResponse: schema(PricingResponseSchema),
        ChecklistTemplate: schema(ChecklistTemplateSchema),
        PreparationResponse: schema(PreparationResponseSchema),
        ChecklistView: schema(ChecklistViewSchema),
        ChecklistResponse: schema(ChecklistResponseSchema),
        ChecklistTaskCreate: schema(ChecklistTaskCreateSchema),
        ChecklistTaskUpdate: schema(ChecklistTaskUpdateSchema),
        TaskSettings: schema(TaskSettingsSchema),
        TaskSettingsResponse: schema(TaskSettingsResponseSchema),
        TaskResponse: schema(TaskResponseSchema),
        TasksResponse: schema(TasksResponseSchema),
        TaskCreate: schema(TaskCreateSchema),
        TaskUpdate: schema(TaskUpdateSchema),
        PlatformCreate: schema(PlatformCreateSchema),
        PlatformUpdate: schema(PlatformUpdateSchema),
        PlatformResponse: schema(PlatformResponseSchema),
        OptionCreate: schema(OptionCreateSchema),
        OptionUpdate: schema(OptionUpdateSchema),
        OptionResponse: schema(OptionResponseSchema),
        ReservationCreate: schema(ReservationCreateSchema),
        ReservationFields: schema(ReservationFieldsSchema),
        ReservationResponse: schema(ReservationResponseSchema),
        ReservationList: schema(ReservationListSchema),
        RevenueSummary: schema(RevenueSummarySchema),
        RevenueMonthly: schema(RevenueMonthlySchema),
        RevenueDetails: schema(RevenueDetailsSchema),
        RevenuePlatforms: schema(RevenuePlatformsSchema),
        LogoResponse: schema(LogoResponseSchema),
        BackupInfo: schema(BackupInfoSchema),
        BackupList: schema(BackupListSchema),
        BackupStatus: schema(BackupStatusSchema),
        BackupValidation: schema(BackupValidationSchema),
        RestoreConfirmation: schema(RestoreConfirmationSchema),
        RestoreResult: schema(RestoreResultSchema),
        DemoClock: schema(DemoClockSchema),
        DemoClockResponse: schema(DemoClockResponseSchema),
      },
    },
    security: [{ easyAuth: [] }],
  };
}
