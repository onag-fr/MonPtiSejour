# API REST Specification

Mise à jour : 15 décembre 2026 (V0.3.3.0 : points d'accès de la configuration implémentés ; arbitrages AB02, AB03, AB05, AB06, AB07, AB12 ; ADR-024, 036 à 041, 048, 065). Inventaire cible, pas un schéma exécutable : l'OpenAPI 3.1 est rédigée et enrichie à chaque lot (ADR-040), jamais publiée publiquement.

## Conventions

- Base `/api/v1`, même origine que le frontend, JSON en camelCase, ressources en anglais.
- Champs et types repris du code actuel (`Booking`, `Settings`, `PlatformConfig`, `BookingPricing`, `Payment`), partagés par `shared`.
- Validation structurelle des requêtes par Zod (contrats d'échange uniquement) ; règles métier par les fonctions partagées (`validation.ts`), le backend faisant autorité (AB06).
- Pas de pagination initiale (moins de 200 réservations par an).
- Toutes les routes exigent une session Easy Auth valide et un utilisateur autorisé, sauf `GET /health`.

## Ressources

| Méthodes | Chemin | Remarques |
|---|---|---|
| GET | `/health` | Public, exclu d'Easy Auth ; renvoie uniquement `{ "status": "ok" }`, ou 503 `{ "status": "unavailable" }` tant que le stockage n'est pas initialisé, sans détail (AB12) |
| GET | `/me` | Utilisateur courant (nom affiché, identifiant d'objet ; `signOut` depuis V0.9.1.0 : déconnexion possible, vrai derrière Easy Auth, faux avec l'identité simulée ; même champ dans `user` de `/bootstrap`) |
| PUT | `/demo/clock` | Démonstration uniquement (V0.4.6.1) : `{ date, time }` (heure de l'hébergement) déplace l'heure simulée du serveur ; présent seulement si le serveur a démarré avec `SIMULATED_NOW` (refusée en production), 404 sinon ; sans version, opération tracée |
| GET | `/bootstrap` | Démarrage du frontend : configuration complète sans réservations, version de la configuration, utilisateur, version du produit, date et heure de l'hébergement (ADR-041) ; depuis V0.4.3.0, compteur du planning `planningVersion` ; depuis V0.9.3.0, empreinte des tâches `tasksSignature` (`open`, `total`, `hash`), calculée à la lecture, `null` si la gestion des tâches est désactivée (ADR-071) |
| GET, PUT | `/settings` | Entité `SETTINGS` (AB03). GET : tous les paramètres ; PUT : paramètres généraux seulement (nom du produit et de l'hébergement, capacités, durée minimale, horaires, temps de préparation, couleurs), les champs de tarification passant par `/settings/pricing` |
| PUT | `/settings/tasks` | Gestion des tâches (V0.9.3.0) : activation et catégories (`enabled`, `categories`) en une transaction, If-Match `CONFIG_VERSION` ; aussi renvoyée dans `settings.tasks` de `/bootstrap` et `/settings` ; une catégorie supprimée vaut « Sans catégorie » pour ses tâches |
| PUT | `/settings/preparation` | Préparation de l'hébergement (V0.9.2.0) : checklist par défaut (`enabled`, `categories`, `tasks`) en une transaction, If-Match `CONFIG_VERSION` ; aussi renvoyée dans `settings.preparation` de `/bootstrap` et `/settings` ; sans effet sur les checklists déjà créées |
| PUT | `/settings/pricing` | Rubrique Tarification : tarifs par défaut, règles de taxe, suivi des versements et taux des plateformes en une transaction (plateformes citées seulement ; inconnue ou supprimée : 404) |
| POST | `/platforms` | Création (identifiant fourni par le client) |
| PUT, DELETE | `/platforms/:id` | PUT : nom, couleur, état actif et URL de gestion (absente : retirée), hors taux (rubrique Tarification). Suppression refusée (409 `IN_USE`) si la plateforme est utilisée ; une suppression autorisée est logique (état Supprimée, AB19, ADR-067) ; la désactivation reste possible |
| POST | `/options` | Création |
| PUT, DELETE | `/options/:id` | Suppression refusée (409) si l'option est utilisée ; suppression logique sinon (AB19) |
| GET | `/reservations` | Filtres `status` (statut calculé à l'heure de l'hébergement : `upcoming`, `current`, `past`), `from` et `to` (séjour touchant au moins un jour de la période, jour de départ compris : `start <= to` et `end >= from`, décision du 17 décembre 2026), `platformId` ; 400 `INVALID_QUERY` pour un filtre inconnu ou invalide |
| POST | `/reservations` | Création ; UUID fourni par le client, sans If-Match ; création rejouée : 409 `ALREADY_EXISTS` |
| GET, PUT, DELETE | `/reservations/:id` | PUT : réservation complète, tarification et versements compris ; DELETE : suppression définitive confirmée par l'interface, qui signale les versements (AB02, B8) |
| GET | `/revenues/summary`, `/revenues/monthly`, `/revenues/platforms`, `/revenues/details` | Paramètres `year` (par défaut l'année en cours de l'hébergement), `platformId`, `mode` (`activity` par défaut, ou `collections`) ; calcul par les fonctions partagées (AB07, en place depuis V0.3.5.0) : synthèse (cartes, indicateurs de l'année et de l'année précédente, répartition, années, toutes années), douze mois (activité, encaissements, total, moyenne), détail (toutes années, année ignorée ; évolution annuelle), comparaison des plateformes (plateforme ignorée ; actives et, avec historique, désactivées ou supprimées ; depuis V0.4.4.0, `incomplete` : réservations de l'année sans tarification complète, toutes plateformes). Réponses construites par `shared/revenueReports.ts`, également utilisé par l'interface en mode local (V0.4.4.0). Suivi des versements désactivé : champs d'encaissement absents, `mode=collections` refusé (409 `PAYMENT_TRACKING_DISABLED`) |
| GET, PUT, DELETE | `/assets/logo` | Image binaire PNG, JPEG ou WebP, 2 Mo au plus, format vérifié sur le contenu (400 `INVALID_IMAGE`, 413) ; PUT et DELETE avec la version de la configuration en If-Match, réponse `{ version, logoContentType }` (V0.3.5.0) |
| GET, POST | `/reservations/:id/checklist` | Checklist de préparation (V0.9.2.0) : GET en lecture seule, ne crée jamais rien (`{ initialized: false }` ou `{ initialized: true, checklist }`) ; POST initialise la checklist par copie de la checklist par défaut, idempotent (201 créée, 200 existante). Refus : 409 `CHECKLIST_DISABLED` (fonctionnalité désactivée), `STAY_ENDED` (séjour terminé : consultation seule, aucune initialisation rétroactive), 503 maintenance |
| GET, POST | `/tasks` | Tâches de l'hébergement (V0.9.3.0, ADR-071) : GET toutes les tâches (permis même désactivée) ; POST création `{ id, title, description?, categoryId? }` avec l'identifiant du client (201, ou 200 si la même tâche existe déjà ; 409 `ID_CONFLICT` si autre contenu). Refus : 400 `INVALID_TASK`, 409 `TASKS_DISABLED`, `UNKNOWN_CATEGORY`, `LIMIT_REACHED` (1 000 tâches), 503 maintenance. Réponses `{ task }` avec la révision en ETag ; ni priorité, ni échéance, ni réservation |
| GET, PATCH, DELETE | `/tasks/:id` | Une tâche ; PATCH (fiche : `title`, `description`, `categoryId`, `done`, champs absents inchangés) et DELETE avec **If-Match** sur la révision (412, 428) ; dates posées par le serveur |
| POST | `/tasks/:id/complete`, `/tasks/:id/reopen` | Coche et réouverture **sans If-Match**, idempotentes (déjà dans l'état demandé : inchangée, date de réalisation d'origine conservée) |
| POST, PATCH, DELETE | `/reservations/:id/checklist/tasks`, `/reservations/:id/checklist/tasks/:taskId` | Opérations ciblées par tâche, **sans If-Match** (ADR-070) : ajout d'une tâche spécifique (identifiant fourni par le client, nouvel essai sans doublon), modification partielle (`done`, `label`, `categoryId`, `section`, `beforeTaskId`), suppression (sans effet si déjà faite) ; réponse `{ checklist }` complète. 404 `TASK_NOT_FOUND` (tâche supprimée ailleurs), 409 `CHECKLIST_NOT_INITIALIZED`, `STAY_ENDED`, `CHECKLIST_DISABLED`, `LIMIT_REACHED` (100 tâches), `CONCURRENT_MODIFICATION` |
| POST | `/reservations/:id/anonymize` | Anonymisation anticipée sur demande d'un voyageur (V0.3.6.0, décision D4) : révision en If-Match, mêmes règles que le traitement à 24 mois ; réservation déjà anonymisée renvoyée inchangée |
| GET, POST | `/backups` | Liste des sauvegardes (manifestes : identifiant `<type>.<nom>`, type, date, taille, SHA-256, nombre de réservations, version du produit) ; sauvegarde manuelle (201, refusée en maintenance) |
| GET | `/backups/status` | Dernière sauvegarde réussie, prochaine exécution (3 h, Europe/Paris), maintenance |
| GET | `/backups/:id/download` | Téléchargement d'un fichier JSON non chiffré (AB22, ADR-069) : `Cache-Control: no-store`, `Content-Disposition: attachment` ; l'interface affiche l'avertissement avant le téléchargement |
| POST | `/backups/validate`, `/backups/:id/validate` | Analyse d'un fichier (corps brut, 10 Mo au plus) ou d'une sauvegarde du serveur : erreurs bloquantes, avertissements métier, résumé, empreinte SHA-256 |
| POST | `/backups/import`, `/backups/:id/restore` | Restauration confirmée sous mode maintenance (ADR-043) ; fichier entier validé avant toute modification, refus explicite d'une réservation de plus de 50 versements ou d'une propriété trop volumineuse, sans troncature (AB21). Confirmation (V0.3.6.0) : empreinte du fichier analysé et acceptation des avertissements (import : en-têtes `X-Backup-Sha256` et `X-Accept-Warnings: true` ; restauration : corps `{ sha256, acceptWarnings }`), sinon 409 `CONFIRMATION_REQUIRED` ; fichier invalide : 400 `INVALID_BACKUP` ; maintenance déjà active : 503 `MAINTENANCE` ; restauration interrompue : 503 `RESTORE_FAILED` (maintenance maintenue, reprise automatique) ; réponse `{ restoreId, preRestore, version }` |

**Il n'existe ni statut « annulée » ni point d'accès `/cancel` (AB02, décision A8 de PROJECT.md).** Les statuts À venir, En cours et Terminée sont calculés à partir de l'horloge de l'hébergement (`clock.ts`).

Le mode `collections` et les données d'encaissement ne sont renvoyés que si le suivi des versements est activé (décision E1).

## Concurrence (ADR-039)

- Les éléments à l'état Supprimée ne sont jamais renvoyés par `/bootstrap`, `/platforms` ou `/options` ; les réservations qui les référencent restent lisibles.
- La configuration (paramètres, plateformes, options) a une version unique, ETag global du marqueur `CONFIG_VERSION`, renvoyée par `/bootstrap` et `/settings`. Toute modification de configuration exige `If-Match` avec cette version.
- Chaque réservation a son ETag, renvoyé dans l'en-tête `ETag` pour une ressource et dans un champ `etag` pour chaque élément d'une liste. Modification et suppression exigent `If-Match`.
- `SCHEDULE_VERSION` et `SYSTEM` sont des contrôles internes, jamais modifiables par le client ; depuis V0.4.3.0 (décision D3), le compteur de `SCHEDULE_VERSION` est lu par `/bootstrap` (`planningVersion`, lecture seule, sans lire les réservations) pour repérer une réservation créée, modifiée ou supprimée par une autre session ; il change aussi à l'entrée et à la sortie d'une maintenance ; `SYSTEM` n'est modifiable par aucun point d'accès (seul l'état de maintenance est visible, par `503` et `/bootstrap`).
- `428` si `If-Match` est absent, `412` si la version est périmée, `409` pour un conflit métier (chevauchement, élément utilisé, identifiant déjà existant). Pas de joker `*`.

## Création idempotente

Le client génère l'identifiant (`newId()`, UUID v4). Une création rejouée avec un identifiant existant renvoie `409` avec le code `ALREADY_EXISTS` ; le client relit alors la ressource.

## Avertissements non bloquants

Les règles métier non bloquantes sont renvoyées dans un champ `warnings` des réponses 200 et 201, ou par `/backups/validate` avant confirmation. Les invariants bloquants produisent `400`, les chevauchements `409` avec `conflicts`.

Réservations (en place depuis V0.3.4.0) :

- Réponses : `{ version, reservation, warnings }` (`version` = révision, aussi dans l'ETag `"<n>"`) ; liste : `{ reservations: [{ version, reservation }] }`. Les montants restent calculés par l'interface avec `shared` (décision du 17 décembre 2026 ; calculs financiers servis par l'API en V0.3.5.0).
- Avertissement `PREPARATION_TIME` (`reservationId`, `minutes`) : rotation le même jour plus courte que le temps de préparation.
- `400 INVALID_RESERVATION` avec `issues` : `structure` (invariant technique, détail dans `detail`), `dates`, `guests`, `name`, `platform`, `options`, `vehicles` (règles de `shared`, AUD-14 compris) ; `400 RESERVATION_TOO_LARGE` ; `409 OVERLAP` avec `conflicts` (dates, heures et identifiants, jamais de nom) ; `409 CONCURRENT_MODIFICATION` après trois conflits successifs entre processus.
- Une plateforme ou une option désactivée ou supprimée ne peut pas être choisie ; une réservation qui en référence déjà une reste modifiable.

## Codes de réponse

`200` lecture ou modification, `201` création, `204` suppression, `400` requête invalide, `401` session absente ou expirée (jamais de redirection sur `/api` : Easy Auth en « anonyme autorisé » et 401 produit par le backend, ADR-007 et ADR-065, décision du 15 décembre 2026, réglage en 0.4.1.0), `403` utilisateur non autorisé, `404` ressource absente, `409` conflit métier, `412` version périmée, `413` contenu trop volumineux, `428` If-Match manquant, `500` erreur inattendue, `503` maintenance ou indisponibilité.

Pages de l'application (hors `/api`) sans session, en mode Easy Auth (V0.4.1.0) : redirection 302 vers `/.auth/login/aad?post_login_redirect_uri=<chemin demandé>`, chemins locaux seulement ; `/api` n'est jamais redirigé.

Codes propres aux sauvegardes (V0.3.6.0) : `BACKUP_UNAVAILABLE` (503, stockage de sauvegarde indisponible, sans effet sur `/health`), `INVALID_BACKUP`, `CONFIRMATION_REQUIRED`, `RESTORE_FAILED`. `/bootstrap` porte `maintenance` et `maintenanceReason` (`restore`).

Codes d'erreur de la configuration (V0.3.3.0) : `VALIDATION_ERROR` (structure du corps ; le détail ne cite que les noms des champs, jamais les valeurs), `INVALID_SETTINGS` (règle de `shared`, `validSettings`), `INVALID_IF_MATCH`, `PRECONDITION_REQUIRED` (428), `PRECONDITION_FAILED` (412), `NOT_FOUND`, `ALREADY_EXISTS`, `IN_USE`, `LIMIT_REACHED` (409), `MAINTENANCE` et `SERVICE_UNAVAILABLE` (503). La version de configuration est l'en-tête `ETag` `"<n>"` (compteur du marqueur `CONFIG_VERSION`, jamais l'ETag Azure) et le champ `version` des réponses.

Erreurs au format RFC 9457 (`application/problem+json`) : `type`, `title`, `status`, `detail`, `code`, `traceId` et, pour un chevauchement, `conflicts` (dates, heures et identifiants des réservations concernées). Aucun détail technique sensible ; l'interface traduit le `code` en français.

## Sécurité des requêtes (ADR-042)

Écritures : contrôle de l'en-tête `Origin` (liste `PUBLIC_ORIGIN`) et en-tête personnalisé obligatoire `x-monptisejour-request: 1` (sinon `403 CSRF_REJECTED`, V0.3.2.0). Type des erreurs : `urn:monptisejour:problem:<CODE>`. Description exécutable : `backend/openapi/openapi.json`, générée depuis les contrats Zod. Pas de CORS. Limites de taille des corps (JSON, logo, fichier de sauvegarde de 10 Mo au plus, `LIMITS.fileBytes`). Réponses contenant des données personnelles : `Cache-Control: no-store`.

## À préciser dans l'OpenAPI, lot par lot

- Bornes de `from` et `to`.
- Format des fichiers de sauvegarde (en-tête de type, taille).
- Durée et suivi des opérations longues (restauration).
- ~~Correspondance entre ETag HTTP et ETag Azure~~ (V0.3.3.0 : compteur exposé, ETag Azure interne).
- ~~Réponses d'Easy Auth constatées au POC~~ (`docs/analysis/POC_0.3.2.x.md`).
