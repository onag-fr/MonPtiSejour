# Application Architecture

Mise à jour : 14 décembre 2026 (arbitrages AB06, AB14, AB15 ; ADR-020, 026 à 035, 054, 065).

## Organisation du dépôt (npm Workspaces, en place depuis 0.3.1.0)

| Paquet | Contenu |
|---|---|
| `frontend/` | Application React actuelle (React 19, Vite, React Router, Lucide), composants, pages, exports CSV, impression, partage, tests navigateur |
| `backend/` | Express 5, TypeScript, Node 24 : API, dépôts Azure, sécurité, télémétrie, sauvegardes, anonymisation |
| `shared/` | Types, limites, règles métier, validation, migrations, calculs financiers et de revenus, horloge de l'hébergement, contrats d'échange |

Un seul lockfile à la racine. Pas de Nx, d'ORM, de NestJS ni de Redux. Les paquets portent des versions SemVer valides ; la version du produit (quatre segments) est portée par un manifeste applicatif (ADR-054).

### Contenu de `shared` (modules réutilisés sans réécriture, déplacés en 0.3.1.0)

`money`, `finance`, `revenue`, `revenueReports` (V0.4.4.0 : réponses des revenus, communes à l'API et à l'interface), `clock`, `ids`, `limits`, `domain`, `settings`, `validation`, `migrations`, `dataContent`, `pricingForm` (pur, utilisé par le test des revenus et utile au backend pour l'instantané des tarifs) et `tableStorageModel`, importés par `@monptisejour/shared/<module>` (sources TypeScript exposées par le champ `exports`, sans compilation préalable), avec leurs tests. `colors` reste dans le frontend (contrastes de l'interface ; son test importe une page). Les tests qui importent des modules du frontend restent dans le frontend : sauvegarde, compatibilité des formats 1 à 7, validation, couleurs et les 100 assertions historiques (`frontend/src/historical/`). Adaptations restant à faire :

- séparer dans `backup.ts` le téléchargement, propre au navigateur, de l'analyse, qui est partagée ;
- garder les contrôles de clés et d'entités de `tableStorageModel.ts` ;
- réécrire la correspondance des entités selon DATA_MODEL.md.

Les limites fonctionnelles du prototype (`LIMITS`) ne sont pas modifiées lors du déplacement (0.3.1.0) ; la borne de 50 versements est propre au backend jusqu'à l'harmonisation du frontend en 0.4.3.0 (AB21) : depuis, `MAX_PAYMENTS` (50) de `shared/limits.ts` est commun à la saisie et au serveur, `LIMITS.payments` (100) restant la borne de lecture des données du navigateur et des sauvegardes jusqu'en 0.4.6.

Restent dans le frontend : `backup`, `sectionExport`, `revenueExport`, `colors`, `app/`, `hooks/`, `repositories/` (`apiDataSource` : données sur le serveur, seul mode depuis V0.4.6.0), `legacy/` (lecture seule et purge des anciennes données du navigateur, V0.4.6.0), `api/` (client, état du serveur, `settingsSync` et `bookingsSync` : requêtes des paramètres et des réservations ; `revenueSource` : revenus calculés en mode local ou lus sur le serveur, V0.4.4.0 ; `backups` : sauvegardes du serveur, V0.4.5.0), composants et pages.

Pureté imposée par le compilateur et le lint : `shared` n'importe ni React, ni le DOM, ni Express, ni Azure, ni les modules `node:`. `shared/tsconfig.json` compile les modules sans bibliothèque DOM ni types Node ; `shared/src/runtime.d.ts` déclare seulement les API communes au navigateur et à Node 24 (`structuredClone`, `URL`, `crypto`) ; les tests sont vérifiés avec le DOM (`shared/tsconfig.test.json`). ESLint interdit dans `shared` les imports de React, Express, Azure, Node, Vite et des autres paquets, ainsi que `window`, `document`, `localStorage`, `navigator`, `location` et `process`.

## Backend

En place depuis V0.3.3.0 : `storage/` (partitions mémoire et Azure Table de même comportement, contrat commun exécuté contre Azurite ; mutex), `configuration/` (modèle, correspondance des entités, dépôt, service, routes), `planning/` (marqueur et références des réservations), `persistence.ts` (choix du stockage, initialisation avec nouvelles tentatives).

Modules par domaine (ADR-028) : `configuration` (paramètres, plateformes, options), `reservations`, `revenues`, `assets`, `backups`, `privacy` (anonymisation), `system` (santé, identité, bootstrap, maintenance). Chaque module comprend des routes, des contrôleurs, des services, des interfaces de dépôt, des implémentations (Azure Table ou Blob, et mémoire pour les tests) et des correspondances d'entités. Les contrôleurs n'accèdent jamais directement à Azure.

Infrastructure transverse :

- stockage ;
- identité (Easy Auth ou identité locale simulée) ;
- télémétrie ;
- intergiciels d'authentification, de validation des contrats, d'erreurs RFC 9457 et de sécurité (Helmet, Origin, en-tête personnalisé) ;
- tâches planifiées (sauvegarde, anonymisation) avec rattrapage au démarrage.

Le backend fait autorité ; le frontend ne calcule qu'en prévisualisation, avec les mêmes fonctions partagées.

## Persistance par usage (AB15)

| Usage | Persistance |
|---|---|
| Développement local | Azurite |
| Démonstration locale | Azurite avec données fictives isolées et horloge simulée (refusée en production) |
| Tests unitaires | Dépôt en mémoire |
| Tests d'intégration | Azurite |
| Tests navigateur | Express et Azurite |
| Production | Azure Storage |

Les données de démonstration et de test sont isolées des données de développement ordinaires par un **préfixe de tables** (`TABLE_PREFIX`, interdit en production ; décision de V0.3.3.0) : `dev` pour `npm run dev:api`, un préfixe unique par exécution pour les tests. Azurite (npm, dépendance de développement) n'écoute que sur 127.0.0.1, sa télémétrie toujours désactivée. Le dépôt en mémoire est aussi le stockage par défaut hors production. Aucun test n'utilise les ressources Azure de production. Le LocalStorage métier est retiré progressivement pendant la phase 0.4.x.

## Exécution

- **Local** : Vite (port 5173) avec mandataire vers Express (port 3000) ; Azurite ; identité simulée strictement locale.
- **Production** :
  - Express sert le frontend compilé, avec retour sur `index.html` pour toute adresse hors `/api` ;
  - Easy Auth, UAMI, aucun LocalStorage métier ;
  - démarrage refusé avec l'identité simulée, l'horloge simulée ou une configuration incohérente.

Configuration technique dans les App Settings :

- `NODE_ENV`, `PORT`, `AUTH_MODE`, `AZURE_CLIENT_ID` ;
- `STORAGE_BACKEND` (`azure` seul admis en production, par défaut ; `memory` par défaut hors production ; `azurite`) et `TABLE_PREFIX` (hors production) ;
- noms des comptes de stockage (`STORAGE_ACCOUNT_DATA`, et `STORAGE_ACCOUNT_BACKUP` depuis V0.3.6.0, distinct, exigé avec `STORAGE_BACKEND=azure`) ;
- `ALLOWED_USER_OBJECT_IDS` ;
- `APPLICATIONINSIGHTS_CONNECTION_STRING` et, depuis V0.3.6.0, `APPLICATIONINSIGHTS_AUTHENTICATION=entra` (ingestion par l'identité managée `AZURE_CLIENT_ID`) ;
- planification des sauvegardes fixée dans le code (3 h, Europe/Paris, D7) : les réglages `BACKUP_ENABLED`, `BACKUP_SCHEDULE` et `BACKUP_TIMEZONE` envisagés n'ont pas été retenus ;
- `LOG_LEVEL` ;
- plateforme (V0.9.0.0) : `WEBSITE_RUN_FROM_PACKAGE=1` (exécution depuis le paquet ZIP monté en lecture seule, le backend n'écrivant rien sur le disque), commande de démarrage `node server/server.js`, `SCM_DO_BUILD_DURING_DEPLOYMENT=false`.

Les paramètres métier sont dans la table Configuration.

## Expiration de session (ADR-065)

Le client API traite `401` sans perdre la saisie : il garde l'état du formulaire en mémoire, propose de se reconnecter sans quitter la page, puis rejoue l'enregistrement. Aucune persistance durable de la saisie (ni LocalStorage, ni IndexedDB). La protection actuelle des modifications non enregistrées (`useUnsavedChangesGuard`) est conservée.

## Construction et paquet (ADR-035)

Un ZIP déployable unique pour Linux, sans lien symbolique :

- le frontend compilé dans `public/` ;
- `server/server.js` : backend, `shared` et dépendances d'exécution (Express, Helmet, Zod) regroupés par Vite en mode SSR (`backend/vite.config.ts`, décision du 14 décembre 2026), sans `node_modules` ; seule l'instrumentation OpenTelemetry, qui ne supporte pas le regroupement, sera installée à part (POC ou 0.3.6.0) ;
- `package.json` (démarrage par `npm start`) ;
- un manifeste : application, version du produit, `schemaVersion`, commit Git, date de construction.

L'exécution TypeScript native de Node n'est pas retenue pour `shared`, qui contient des imports sans extension et une propriété de constructeur dans `DataError`. Paquet produit par `scripts/Build-Package.ps1` (`npm run package`, vérifié par le démarrage réel du serveur extrait) ; exécution sous Linux à vérifier au POC.

## Commandes racine (cible)

En place depuis 0.3.1.0 : `npm ci`, `dev`, `dev:demo`, `build`, `preview`, `test`, `test:coverage`, `check`, `lint`, `typecheck`, `format`, `format:check`, `quality`, `test:browser`, `styles:capture`, `styles:compare`, `perf`. Depuis 0.3.2.0 : `dev:api` (backend en développement, port 3000, identité simulée ; le frontend redirige `/api`), `start`, `smoke` (serveur compilé réellement démarré, inclus dans `check`), `openapi` (mise à jour de `backend/openapi/openapi.json`), `test:browser:api` (contrôles navigateur sur le frontend servi par Express), `package` (paquet ZIP). Depuis 0.4.1.0 : mode Vite `server` (`VITE_DATA_SOURCE=api`, décision D3) avec `dev:full` (Azurite, backend et frontend en mode serveur), `build:server` (frontend/dist-server, utilisé par le paquet) et `test:browser:server` (frontend en mode serveur servi par Express sur Azurite) ; le mode local reste celui de `dev`, de la démonstration et des tests existants jusqu'en 0.4.6.0. Client de l'API : `frontend/src/api/` (client, état du serveur, surveillance) ; source de données asynchrone : `frontend/src/repositories/dataSource.ts`. Version du produit : `version.json` à la racine (manifeste, ADR-054).

## Tests

- Métier : Vitest, existants conservés.
- API : Supertest.
- Dépôts, concurrence, restauration et reprise : Azurite.
- Navigateur : banc maison actuel (protocole DevTools, axe-core, comparaison des styles, mesures), contre Express et Azurite.
- Recette desktop et mobile ; recette Azure manuelle.

Couverture d'au moins 90 % par fichier pour `shared` et les services du backend. Playwright non retenu.
