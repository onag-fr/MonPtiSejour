# ROADMAP.md — Plan de stabilisation et évolution

## Situation au 5 décembre 2026
Référence fonctionnelle V0.2.7.10. V0.2.8.0 validée (commits 3c22bcc et a350d93). V0.2.8.1 validée (commits 32b8d3d à 5e61851). V0.2.8.2 validée (commits 4c4b420 à b25eaf1). V0.2.8.3 validée (commits 94c062e à 93e33e0). V0.2.8.4 validée (commits fac3383 à fcab0ab). V0.2.8.5 validée (commits 6254ba2 à 802157e). V0.2.8.6 validée (commits fa4b04b à 37619bb) : stabilisation terminée et validée le 2026-12-06. Extension du périmètre décidée le 6 décembre 2026 : tarification et revenus (V0.2.9.x, REVENUE_SPECIFICATION.md) avant le backend 0.3.x. Dépôt Git créé. Aucun calendrier de livraison imposé. Un lot à la fois, sans nouvelles fonctionnalités ni refonte visuelle. Voir AGENTS.md et TECHNICAL_AUDIT.md.

**Mise à jour du 14 décembre 2026** : architecture cible du backend reçue (`docs/`), analysée (`docs/analysis/ANALYSE_0.3.0.md`) et arbitrée par le propriétaire (AB01 à AB18). La roadmap backend proposée (ancien `BACKEND_ROADMAP.md`, supprimé après fusion) est intégrée ci-dessous : ce fichier est la source de vérité unique de la planification. Versions du produit à quatre segments (0.3.0.0, 1.0.0.0), décision AB14.

| Version | Lot | Constats | Statut |
|---|---|---|---|
| 0.2.7.10 | Référence fonctionnelle | — | Validée fonctionnellement |
| 0.2.8.0 | Socle qualité | 07, 18, 19 | Validée le 2026-12-05 |
| 0.2.8.1 | Intégrité des données | 01, 03, 12, 13, 14, 16 | Validée le 2026-12-05 |
| 0.2.8.2 | Architecture applicative | 02, 08, 09, 10 | Validée le 2026-12-05 |
| 0.2.8.3 | Navigation | 11, 21 | Validée le 2026-12-06 |
| 0.2.8.4 | Qualité interface | 15, 17, 20, 22 | Validée le 2026-12-06 |
| 0.2.8.5 | Préparation usage réel | 04, 05, préparation 06 | Validée le 2026-12-06 |
| 0.2.8.6 | Validation technique finale | 23, 24, 25 | Validée le 2026-12-06 |
| 0.2.9.0 | Format de données 3, rubrique Tarification, moteur de calcul financier | — | Validée le 2026-12-07 |
| 0.2.9.1 | Tarification dans le formulaire, synthèse, instantané, taxe manuelle | — | Validée le 2026-12-07 |
| 0.2.9.2 | Détail financier, page de tarification, versements, statuts financiers | — | Validée le 2026-12-07 |
| 0.2.9.3 | Taxe de séjour calculée, commission HT/TVA/TTC, commission réelle TTC (format 6) | — | Validée le 2026-12-07 |
| 0.2.9.4 | Menu Revenus : filtres, graphiques, totaux, exports, impression, partage | — | Validée le 2026-12-07 |
| 0.2.9.5 | Harmonisation des filtres (listes déroulantes au Calendrier, aux Réservations et aux Revenus) | — | Validée le 2026-12-07 |
| 0.2.9.6 | Indicateurs et comparaison des plateformes, exports, impression, partage | — | Validée le 2026-12-07 |
| 0.2.9.7 | Recette, sécurité/confidentialité, non-régression, performances, validation | — | Validée le 2026-12-14 |
| 0.3.0.0 | Analyse, arbitrages et consolidation documentaire du backend | 06 (plan) | Validée le 2026-12-14 |
| 0.3.1.0 | Restructuration npm Workspaces | — | Validée le 2026-12-14 |
| 0.3.2.0 | Backend Foundation | 06 | Validée le 2026-12-14 |
| 0.3.2.x | POC Azure | — | Validé le 2026-12-15 |
| 0.3.3.0 | Data Persistence | — | Validée le 2026-12-17 |
| 0.3.4.0 | Reservation Management | — | Validée le 2026-12-17 |
| 0.3.5.0 | Revenues & Assets | — | Validée le 2026-12-17 |
| 0.3.6.0 | Backup, Observability & Privacy | 06 | Validée le 2026-12-17 |
| 0.4.1.0 | Client API et gestion des conflits | 06 | Validée le 2026-12-17 |
| 0.4.2.0 | Intégration des paramètres | 06 | Validée le 2026-12-17 |
| 0.4.3.0 | Intégration des réservations et du calendrier | 06 | Validée le 2026-12-17 |
| 0.4.4.0 | Intégration du tableau de bord et des revenus | 06 | Validée le 2026-12-17 |
| 0.4.5.0 | Intégration des sauvegardes | 06 | Validée le 2026-12-17 |
| 0.4.6.0 | Tests et suppression du LocalStorage métier | 06 | Validée le 2026-12-17 |
| 0.4.6.1 | Heure de démonstration réglable | — | Validée le 2026-12-17 |
| 0.9.0.0 | Production Readiness (préparation de la production) | 06 (preuves ; reste ouvert) | Validée le 2026-12-18 (verrou, `az logout` et suppression du secret reportés) |
| 0.9.1.0 | Déconnexion, rubrique « Apparence et identité », icône par défaut | — | Validée le 2026-12-18 |
| — | **Mise en service de fait** : données réelles saisies par le propriétaire (prénoms seulement) | 06 (ouvert) | Constatée le 2026-12-18 |
| 0.9.2.0 | Préparation de l’hébergement (checklists des réservations) | — | Validée le 2026-12-20 |
| 0.9.3.0 | Gestion des tâches de l’hébergement | — | Validée le 2026-12-21 |
| 1.0.0.0 | General Availability : mise en production actée | 06 (ouvert, actions des propriétaires) | Déployée et actée le 2026-12-21 (tag `v1.0.0.0`) |

## Phase backend — 0.3.0.0 à 1.0.0.0

Sources : `docs/analysis/ANALYSE_0.3.0.md` et `docs/analysis/ANALYSE_0.3.0.0.md` (arbitrages AB01 à AB22, anciennement A1 à A22), `docs/adr/ARCHITECTURE_DECISIONS.md`, `docs/architecture/`, `docs/deployment/`, `docs/operations/`. Chaque lot est présenté (plan, risques, décisions), réalisé, contrôlé, documenté puis validé par le propriétaire avant le suivant.

**Critères communs à chaque lot de la phase :**

- `npm run quality` réussi, avec une couverture d'au moins 90 % par fichier pour `shared` et les services du backend.
- Tests navigateur pour tout changement d'interface.
- Tests d'API (Supertest) et d'intégration (Azurite) dès qu'ils existent.
- `npm audit` et `npm audit --omit=dev` sans vulnérabilité non traitée.
- Nouvelles dépendances justifiées et validées avant installation.
- OpenAPI enrichie.
- Documentation et ADR mis à jour.
- Aucune donnée réelle, aucun secret ; aucune ressource Azure créée ou modifiée sans autorisation explicite.
- Acquis préservés : calculs financiers et fiscaux, leurs tests, les 100 assertions historiques.
- Clôture : contrôles réellement exécutés consignés, recette du propriétaire, validation explicite.

### 0.2.9.7 — Recette fonctionnelle finale (prérequis, AB01)
- **Objectif** : valider la phase 0.2.9.x ; voir la section « Lot en cours : V0.2.9.7 ».
- **Clôture** : recette du propriétaire (RECETTE.md) et clôture de la phase 0.2.9.x. **Prérequis à toute implémentation du backend.**

### 0.3.0.0 — Analyse, arbitrages et consolidation documentaire
- **Objectif** : confronter l'architecture cible au code, faire arbitrer les écarts, consolider la documentation.
- **Périmètre** : documents Markdown et `.gitignore` uniquement ; aucun code, aucune dépendance, aucune version, aucune ressource Azure.
- **Prérequis** : documents d'architecture reçus le 14 décembre 2026.
- **Livrables** : `docs/analysis/ANALYSE_0.3.0.md`, registre des ADR révisé, documents d'architecture, de déploiement et d'exploitation, documents racine, roadmap fusionnée.
- **Critères d'acceptation** : arbitrages AB01 à AB22 intégrés ; identifiants renommés (AB) ; rapports d'analyse dans `docs/analysis/` ; aucune incohérence connue non signalée.
- **Tests** : contrôles de cohérence documentaire (recherche des notions abandonnées, des versions, des tables et des points d'accès) ; `git status` limité aux fichiers Markdown et à `.gitignore`.
- **Clôture** : validation du propriétaire, puis commit documentaire après sa validation.

### 0.3.1.0 — Restructuration npm Workspaces
- **Objectif** : organiser le dépôt en `frontend/`, `backend/` et `shared/` sans aucun changement fonctionnel.
- **Principes impératifs** :
  - aucun changement fonctionnel ni graphique ;
  - aucune modification des règles métier ni des calculs financiers ;
  - aucune modification prématurée des limites fonctionnelles (la limite de 50 versements reste propre au backend, AB21) ;
  - comportement actuel du LocalStorage et mode démonstration existant préservés ;
  - tests existants préservés, résultats comparés avant et après la restructuration ;
  - aucun développement anticipé des fonctionnalités backend : `backend/` reste un paquet vide, sans dépendance. Le backend Express est mis en place en 0.3.2.0.
- **Périmètre** :
  - déplacements par `git mv` dans un commit séparé ;
  - configurations TypeScript, ESLint, Prettier et Vitest, chemins des scripts ;
  - pureté de `shared` imposée (TypeScript sans DOM ni Node, règle ESLint) ;
  - versions SemVer des paquets et manifeste de la version du produit (AB14) ;
  - (reporté en 0.3.2.0 : choix du mode de construction du backend, `backend/` restant vide).
- **Prérequis** : 0.2.9.7 et 0.3.0.0 validées ; accord explicite de démarrage.
- **Livrables** : arborescence des workspaces, commandes racine, lockfile unique, documentation (PROJECT.md, QUALITE.md, README.md) à jour.
- **Critères d'acceptation** : interface et comportement inchangés ; même nombre de tests ; couverture maintenue ; `npm ci` depuis le lockfile ; aucune nouvelle dépendance non validée.
- **Tests** : `npm run quality`, `npm run test:browser` (54/54), `styles:capture` et `styles:compare` (vues identiques), comparaison du bundle avant et après.
- **Clôture** : validation du propriétaire après une recette navigateur rapide.

### 0.3.2.0 — Backend Foundation
- **Objectif** : un backend Express exécutable en local, sécurisé, sans persistance métier.
- **Périmètre** :
  - configuration technique (refus de démarrer en production si elle est incohérente) ;
  - identité locale simulée, lecture de l'identité Easy Auth et liste des utilisateurs autorisés (AB10) ;
  - erreurs RFC 9457 ;
  - Helmet, contrôle `Origin` et en-tête personnalisé ;
  - contrats Zod (AB06) ;
  - journaux JSON filtrés ;
  - `/health` public minimal (AB12), `/me` ;
  - service du frontend compilé avec retour sur `index.html`, mandataire Vite ;
  - OpenAPI initiale ;
  - mode de construction du backend (Vite en mode SSR proposé, reporté de 0.3.1.0) et paquet ZIP minimal pour le POC.
- **Prérequis** : 0.3.1.0 validée ; dépendances validées (Express, Zod, Helmet, Supertest).
- **Livrables** : squelette du backend, OpenAPI initiale, script de paquet minimal.
- **Critères d'acceptation** : 401 et 403 corrects ; écritures sans `Origin` valide refusées ; `/health` sans aucune information sensible ; démarrage refusé en production avec l'identité simulée.
- **Tests** : Supertest (authentification, autorisation, CSRF, erreurs, santé), `npm run quality`.
- **Clôture** : validation du propriétaire.

### 0.3.2.x — POC Azure (AB16, ADR-066)
- **Objectif** : confirmer les hypothèses techniques avant la persistance.
- **Périmètre** (LLD.md) :
  - Node 24 sur App Service Linux B1 ;
  - Easy Auth fédérée par UAMI, authentification et MFA, réponses 401 ;
  - déploiement ZIP par Azure CLI avec Entra ;
  - paquet construit sous Windows exécuté sous Linux ;
  - VNet Integration et `Microsoft.Storage.Global`, accès aux deux comptes par UAMI ;
  - disponibilité de France South ;
  - instrumentation Application Insights.
- **Prérequis** : 0.3.2.0 validée ; nomenclature fournie par le propriétaire ; autorisation explicite pour chaque création, modification ou suppression de ressource.
- **Livrables** : compte rendu du POC (résultat de chaque point, écarts, coûts constatés), ADR et LLD.md mis à jour.
- **Critères d'acceptation** : chaque point est confirmé ou fait l'objet d'une alternative soumise au propriétaire ; aucune donnée réelle ; ressources supprimées à l'issue, sauf décision contraire.
- **Tests** : tests de fumée manuels documentés (connexion, 401, santé, accès au stockage, refus hors réseau, télémétrie).
- **Clôture** : validation du propriétaire et décision sur les écarts. Ce n'est pas un environnement de développement permanent.

### 0.3.3.0 — Data Persistence
- **Objectif** : persistance de la configuration avec les garanties d'intégrité.
- **Périmètre** :
  - dépôts Azure Table (Azurite) et mémoire ;
  - initialisation idempotente (ADR-056) ;
  - tables `Configuration` et `Planning` (AB03) ;
  - marqueurs, mutex et transactions (AB08) ;
  - entité `SYSTEM` avec son ETag, non modifiable par le frontend (AB20, ADR-068) ;
  - suppression logique des plateformes et options (états Active, Désactivée, Supprimée) et mécanisme complémentaire contre la création concurrente d'une réservation (AB19, ADR-067) ;
  - points d'accès `/bootstrap`, `/settings`, `/settings/pricing`, `/platforms`, `/options` ;
  - borne de 50 versements propre au backend, sans modifier la limite du prototype (AB04, AB21) ;
  - isolation des données d'Azurite (AB15).
- **Prérequis** : POC concluant ; Azurite validé comme dépendance.
- **Livrables** : modules `configuration` et `system`, correspondances d'entités, OpenAPI.
- **Critères d'acceptation** : enregistrement atomique de la rubrique Tarification ; 412 sur une version périmée ; suppression d'une plateforme ou d'une option utilisée refusée, y compris en cas d'écritures concurrentes ; limites de taille et de transaction contrôlées.
- **Tests** : unitaires avec le dépôt en mémoire ; intégration Azurite avec deux processus concurrents ; initialisation relancée ; entités aux limites.
- **Clôture** : validation du propriétaire.

### 0.3.4.0 — Reservation Management
- **Objectif** : gestion complète des réservations côté serveur.
- **Périmètre** :
  - création (UUID du client, idempotente), lecture, modification et suppression définitive confirmée (AB02) ;
  - filtres par statut calculé, période et plateforme ;
  - chevauchements par transaction avec `SCHEDULE_VERSION` ;
  - ETag et If-Match ;
  - invariants, avertissements non bloquants et règles AUD-14 ;
  - instantané financier, tarification et versements intégrés (AB04).
- **Prérequis** : 0.3.3.0 validée.
- **Livrables** : module `reservations`, OpenAPI.
- **Critères d'acceptation** : aucun chevauchement possible, même en concurrence ; résultats financiers identiques à ceux du frontend ; réservations historiques modifiables selon AUD-14.
- **Tests** :
  - conflits concurrents (Azurite) et réservations historiques ;
  - cas réels Airbnb (201,54 €) et Booking (3,91 € ; 251,51 €) ;
  - 50 versements à la taille maximale ;
  - Supertest de tous les codes de réponse.
- **Clôture** : validation du propriétaire.

### 0.3.5.0 — Revenues & Assets
- **Objectif** : revenus et logo servis par l'API.
- **Périmètre** :
  - `GET /revenues/summary`, `/monthly`, `/platforms`, `/details` (AB07), par les fonctions partagées, en respectant le réglage de suivi des versements ;
  - logo dans Blob Storage, avec validation du contenu.
- **Prérequis** : 0.3.4.0 validée.
- **Livrables** : modules `revenues` et `assets`, OpenAPI.
- **Critères d'acceptation** : parité exacte avec les calculs actuels du frontend sur un même jeu de données ; aucune table de revenus.
- **Tests** : tests de parité (mêmes données, mêmes résultats au centime près), formats et tailles de logo invalides.
- **Clôture** : validation du propriétaire.

### 0.3.6.0 — Backup, Observability & Privacy
- **Objectif** : sauvegardes, restauration, supervision et anonymisation.
- **Périmètre** :
  - sauvegardes planifiées avec rattrapage, cohérence par lecture optimiste ;
  - validation, import et restauration sous maintenance avec reprise (ADR-043) ;
  - télémétrie OpenTelemetry et événements de traçabilité (AB09) ;
  - définition des alertes ;
  - anonymisation à 24 mois idempotente et reprenable (AB13).
- **Prérequis** : 0.3.5.0 validée ; règles de conservation validées (AB13) ; dépendances de télémétrie validées.
- **Livrables** : modules `backups` et `privacy`, procédures BACKUP_RESTORE.md et OPERATIONS_GUIDE.md à jour.
- **Critères d'acceptation** : restauration interrompue puis reprise sans état partiel ; anonymisation rejouable ; aucune donnée personnelle ni montant dans la télémétrie.
- **Tests** : restauration, interruption et redémarrage (Azurite), import d'anciennes sauvegardes (formats 1 à 7), filtrage de la télémétrie, ordonnanceur.
- **Clôture** : validation du propriétaire ; fin du backend local.

### 0.4.1.0 — Client API et gestion des conflits
- **Objectif** : un client API asynchrone dans le frontend.
- **Périmètre** :
  - client `/api/v1` ;
  - ETag, 412, 409 et avertissements ;
  - 401 sans perte de saisie (ADR-065) ; Easy Auth en « anonyme autorisé » et redirection des pages HTML vers la connexion par le backend (ADR-007, décision du 15 décembre 2026) ; renouvellement de session (`/.auth/refresh`) ;
  - maintenance (503) ;
  - adaptation de `useAppData` ;
  - banc de tests navigateur contre Express et Azurite.
- **Prérequis** : 0.3.6.0 validée.
- **Critères d'acceptation** : conflits signalés comme aujourd'hui (bandeau) ; aucune perte silencieuse de saisie.
- **Tests** : tests navigateur (conflit à deux sessions, session expirée simulée, maintenance).
- **Clôture** : validation du propriétaire.

### 0.4.2.0 — Intégration des paramètres
- **Périmètre** : les huit rubriques des paramètres sur l'API, enregistrement atomique de la rubrique Tarification, logo.
- **Prérequis** : 0.4.1.0 validée.
- **Critères d'acceptation** : écrans identiques (comparaison des styles) ; protection des modifications non enregistrées conservée.
- **Tests** : tests navigateur des rubriques, comparaison des styles.
- **Clôture** : validation du propriétaire.

### 0.4.3.0 — Intégration des réservations et du calendrier
- **Périmètre** : liste et filtres, formulaire, détail, page de tarification et de versements, suppression confirmée, calendrier ; harmonisation de la limite de versements du frontend avec celle du backend (50, AB21).
- **Prérequis** : 0.4.2.0 validée.
- **Critères d'acceptation** : parcours inchangés ; chevauchements et conflits signalés par le serveur.
- **Tests** : tests navigateur des parcours, axe-core, comparaison des styles.
- **Clôture** : validation du propriétaire.

### 0.4.4.0 — Intégration du tableau de bord et des revenus
- **Périmètre** : Accueil et Revenus sur l'API ; exports, impression et partage toujours produits dans le navigateur.
- **Prérequis** : 0.4.3.0 validée.
- **Critères d'acceptation** : mêmes chiffres qu'avant l'intégration.
- **Tests** : tests navigateur, parité des exports, mesures de performance.
- **Clôture** : validation du propriétaire.

### 0.4.5.0 — Intégration des sauvegardes
- **Périmètre** : interface des sauvegardes du serveur, validation, import et restauration confirmée ; export manuel non chiffré précédé de l'avertissement validé (AB22, ADR-069).
- **Prérequis** : 0.4.4.0 validée.
- **Critères d'acceptation** : avertissements métier présentés avant confirmation, comme aujourd'hui ; maintenance visible.
- **Tests** : tests navigateur de restauration et d'import (formats 1 à 7).
- **Clôture** : validation du propriétaire.

### 0.4.6.0 — Tests et suppression du LocalStorage métier
- **Périmètre** :
  - démonstration via Azurite (données fictives, horloge simulée) ;
  - `test:browser`, `styles:*` et `perf` contre Express et Azurite ;
  - retrait du dépôt LocalStorage, de l'écran de récupération local et des copies avant migration ;
  - purge des données locales sur les appareils, sur action explicite (CONFIDENTIALITE.md).
- **Prérequis** : 0.4.5.0 validée.
- **Critères d'acceptation** : aucune donnée métier dans le stockage du navigateur ; recette complète desktop et mobile.
- **Tests** : suite navigateur complète, axe-core, performances.
- **Clôture** : validation du propriétaire ; fin de l'intégration.

### 0.9.x — Production Readiness
- **Périmètre** :
  - infrastructure de production (INFRASTRUCTURE_DEPLOYMENT.md), avec autorisation explicite, par le portail ou Azure CLI (ADR-051) ; disponibilité de France South et quotas App Service vérifiés (ADR-009, ADR-005) ;
  - compte de service de déploiement (ADR-052) ; Easy Auth actif avant le premier déploiement du code ;
  - refus d'un utilisateur non affecté et MFA vérifiés sur le locataire des propriétaires ;
  - scripts PowerShell de paquet, de déploiement et de test ;
  - recette Azure sans données réelles ;
  - sécurité ;
  - sauvegarde, restauration et retour arrière testés ;
  - exigences de CONFIDENTIALITE.md (contrat de sous-traitance, registre, information des voyageurs).
- **Critères d'acceptation** : points ouverts de LLD.md résolus ; preuves de clôture d'AUD-06 réunies.
- **Clôture** : validation du propriétaire.

### 1.0.0.0 — General Availability
- **Périmètre** : mise en service à vide (greenfield), première saisie réelle, tag Git avec l'accord du propriétaire, revue des coûts à J+30.
- **Clôture** : accord du propriétaire.

## Lot terminé : 1.0.0.0 — Mise en production actée
- [x] Demande du propriétaire (2026-12-21) : passer en 1.0.0.0 pour acter la mise en production (données réelles en service depuis le 18 décembre 2026, prénoms seulement). Écart signalé : prérequis encore ouverts. Décisions du propriétaire (« Allons-y », recommandations retenues) : G1 passage en 1.0.0.0 maintenant, prérequis reclassés en actions à suivre après la mise en production (AUD-06 reste ouvert) ; G2 déploiement de la version ; G3 tag Git `v1.0.0.0` sur le commit déployé ; G4 revue des coûts le 18 janvier 2027 (un mois après la mise en service réelle). Aucun changement fonctionnel.
- [x] 952d57f — version 1.0.0.0 (manifeste ; paquets npm en 1.0.0).
- [x] Déploiement autorisé et réalisé le 2026-12-21 : session de `mps-id-deploy-001` ouverte par le propriétaire et vérifiée ; sauvegarde quotidienne du jour vérifiée (aucune donnée modifiée par le déploiement) ; paquet 1.0.0.0 construit depuis 24dd393, `Deploy-Application.ps1`, nouvelle version servie à 09:05 UTC (fichier propre au build, numéro 1.0.0.0), tests de fumée réussis sur `monptisejour.fr` et l'adresse `azurewebsites.net` après le redémarrage, démarrage sans erreur (`started` 1.0.0.0, `storage_ready` au premier essai).
- [x] Tag Git `v1.0.0.0` posé sur 24dd393, le commit déployé (décision G3), et poussé ; `az logout` du principal de service (procédure de déploiement).
- [x] Mise en production actée le 2026-12-21. Suivi : actions à mener après la mise en production (ci-dessous).

**Actions à suivre après la mise en production** (anciens prérequis de 1.0.0.0, décision G1) :
- Propriétaires, confidentialité (AUD-06, CONFIDENTIALITE.md) : contrat de sous-traitance avec Microsoft (DPA), registre des traitements, information des voyageurs.
- Alertes : vérification de bout en bout (notification de test refusée par Azure le 18 décembre 2026), activation de l’alerte « sauvegarde absente ».
- Sécurité : suppression du secret de `mps-id-deploy-001` dans Entra après chaque déploiement (propriétaire).
- Exploitation : revue des coûts le 18 janvier 2027 (budget cible 20 € HT par mois) ; réexamen des exceptions de sécurité (QUALITE.md).
- Retiré : `www.monptisejour.fr` (non souhaité par le propriétaire le 18 décembre 2026 ; enregistrement DNS à supprimer s’il le souhaite).

## Lot terminé : V0.9.3.0 — Gestion des tâches de l’hébergement
- [x] Cahier des charges du propriétaire (`TACHES.MD`) analysé : `docs/analysis/ANALYSE_0.9.3.0.md` et maquettes autonomes `docs/analysis/maquettes-0.9.3.0/` (CSS réel, rendu capturé de la démonstration, données fictives, aperçu ordinateur et smartphone, interactions simulées).
- [x] Arbitrages T1 à T16 validés par le propriétaire le 2026-12-20, selon les recommandations : T1 une entité `TASK_<id>` par tâche dans une partition `TASKS` de la table `Planning` ; T2 activation et catégories dans `TASK_SETTINGS` (configuration), enregistrées par « Enregistrer » ; T3 catégorie supprimée = « Sans catégorie » (réaffectation logique) ; T4 coche et réouverture sans If-Match, fiche et suppression avec If-Match (ADR-071) ; T5 contrôle segmenté « À réaliser / Terminées / Toutes » ; T6 désactivée par défaut ; T7 entrée « Tâches » avant « Paramètres » ; T8 synthèse du tableau de bord après « Prochains événements » ; T9 tri du cahier des charges ; T10 restauration d’une sauvegarde sans tâches avec avertissement explicite de suppression des tâches actuelles ; T11 liens HTTP(S) de la description dans la fiche ; T12 état de la fiche enregistré par « Enregistrer » ; T13 extraction limitée des composants de la préparation ; T14 limites (1 000 tâches, intitulé 150, description 5 000, 30 catégories) ; T15 version 0.9.3.0, format de données 9 ; T16 fiche dédiée seulement.
- [x] Exigence complémentaire T17 (compteur des tâches à réaliser sur l’entrée « Tâches » du menu) ajoutée et validée le 2026-12-20 avec T17-a (badge après le libellé sur ordinateur, en bas à droite de l’icône sur smartphone), T17-b (liste des tâches unique pour toute l’application), T17-c (empreinte des tâches dans le contrôle existant de `/bootstrap`), liseré blanc, abandon de la relecture à 30 s ; points de vigilance sur l’empreinte traités (ANALYSE_0.9.3.0.md, section 25.7). Implémentation autorisée le 2026-12-20 ; déploiement seulement après la recette et l’accord du propriétaire.
- [x] ad845bd — cahier des charges, analyse, maquettes et arbitrages versionnés.
- [x] b7c6e0c — version 0.9.3.0.
- [x] b5e1686 — briques communes des listes à cocher extraites de la préparation (T13) : carte repliable, saisie sur place, ajout rapide, menu et gestion du pointeur de la poignée, relecture au retour sur l’onglet ; contrôle navigateur du glisser-déposer ajouté avant l’extraction et réussi avant et après ; vues de la préparation identiques (comparaison des styles).
- [x] 2e695ba — `shared/tasks.ts` (validation, limites, catégorie supprimée, recherche sans accents, filtres, tri, groupes, compteurs, badge, empreinte, liens, opérations) ; format de données 9 ; `TASK_SETTINGS` et `PUT /settings/tasks` ; démonstration avec des tâches fictives.
- [x] aef4ac7 — serveur : partition `TASKS`, `/tasks` (création idempotente, fiche et suppression avec If-Match, coche et réouverture sans If-Match, ADR-071), empreinte des tâches dans `/bootstrap` lue par projection (nouvelle option des partitions, contrat vérifié sur Azurite), sauvegarde au format 9, avertissement de suppression des tâches avant toute confirmation (T10), restauration et contrôle d’intégrité, OpenAPI, concurrence entre deux processus.
- [x] e0e04aa — interface : page Tâches, fiche, rubrique, carte du tableau de bord, entrée « Tâches » avec badge (T17), liste unique pour toute l’application relue sur changement d’empreinte ; barre du smartphone resserrée seulement à six entrées.
- [x] ba40497 — 22 contrôles navigateur des tâches, import des formats 1 à 9, capture des styles ; défaut trouvé et corrigé (« Afficher la version actuelle » recopiait la version connue avant la relecture) ; nombre de tâches dans le résumé de l’analyse d’une sauvegarde.
- [x] Contrôles : `npm run quality` (742 tests, couverture ≥ 90 % par fichier, concurrence sur Azurite), `npm run test:browser` 56/56 et 118/118 (axe-core sans violation), comparaison des styles (vues existantes identiques une fois retirées la carte et l’entrée « Tâches », impression comprise), mesures à 1 000 tâches (QUALITE.md), `npm audit` inchangé.
- [x] Écarts de réalisation par rapport à l’analyse : la case d’une tâche est inactive pendant son enregistrement (quelques dixièmes de seconde) au lieu de mettre un second clic en attente ; l’interface n’utilise pas `GET /tasks/:id` (la fiche lit la liste partagée), conservé pour l’API ; l’impression et le badge n’ont pas exigé de modification de `17-exports-et-impression.css`.
- [x] Recette locale, première remarque du propriétaire (2026-12-20) : seule la case à cocher doit changer l’état d’une tâche, pas l’intitulé ; corrigé (zone tactile de 44 px autour de la case, intitulé inerte, contrôle navigateur ajouté, maquettes, cahier des charges et analyse mis à jour) ; préparation de l’hébergement inchangée.
- [x] Recette locale réussie selon le propriétaire (« tout fonctionne correctement », 2026-12-21).
- [x] Déploiement autorisé et réalisé le 2026-12-21 : session de `mps-id-deploy-001` ouverte par le propriétaire (abonnement et locataire de production vérifiés) ; sauvegarde quotidienne du jour (02:00 UTC, 7 réservations) vérifiée dans les journaux à la place d'une sauvegarde manuelle, le déploiement ne modifiant aucune donnée existante ; paquet 0.9.3.0 construit depuis cccc955, `Deploy-Application.ps1` (plateforme alignée), nouvelle version servie à 08:24 UTC (fichier propre au build), tests de fumée réussis sur `monptisejour.fr` et l'adresse `azurewebsites.net` après le redémarrage, démarrage sans erreur ni avertissement dans les journaux (`started` 0.9.3.0, `storage_ready` au premier essai). En production, la gestion des tâches arrive désactivée, sans catégorie ni tâche.
- [x] Recette sur Azure réussie selon le propriétaire (« tout est bon pour moi ») ; lot validé le 2026-12-21. `az logout` du principal de service à la demande du propriétaire : plus aucune session du poste n’accède à l’abonnement de production. Restent : suppression du secret de `mps-id-deploy-001` (propriétaire) ; demande du propriétaire de passer en 1.0.0.0 pour acter la mise en production (plan soumis avant tout changement).

## Lot terminé : V0.9.2.0 — Préparation de l’hébergement
- [x] Cahier des charges du propriétaire (`SPEC_PREPARATION_HEBERGEMENT.md`) analysé : `docs/analysis/ANALYSE_0.9.2.0.md` et maquettes autonomes `docs/analysis/maquettes-0.9.2.0/` (CSS réel, rendu capturé de la démonstration, données fictives, aperçu ordinateur et smartphone).
- [x] Analyse, maquettes et arbitrages validés par le propriétaire le 2026-12-20 (« je valide l'ensemble ») : P1 checklist dans une entité `CHECKLIST_<id>` de la partition `PLANNING` (ETag propre, sans effet sur la révision des réservations ni sur `SCHEDULE_VERSION`), modèle dans `CHECKLIST_TEMPLATE` (partition `CONFIGURATION`, `CONFIG_VERSION`) ; P2 initialisation à l'ouverture de la page dédiée ; P3 opérations ciblées par tâche sans If-Match, fusionnées par le serveur (ADR-070) ; P4 modèle enregistré par le bouton « Enregistrer » des paramètres ; P5 glisser-déposer écrit dans le projet (paramètres seulement) avec menus en alternative ; P6 consultation seule après le départ, aucune initialisation rétroactive ; P7 bloc du tableau de bord seulement lorsque la carte montre la prochaine arrivée ; P8 désactivée par défaut ; P9 interrupteur d'activation ; P10 pas de réservation « annulée » (A8, AB02) : checklist supprimée avec la réservation ; P11 checklist supprimée à l'anonymisation ; P12 version 0.9.2.0. Format de données 8, aucune dépendance, aucune ressource Azure.
- [x] 1bb4b5e, 6032841 — analyse, maquettes et décisions versionnées ; incident du smartphone consigné.
- [x] 14847d1 — version 0.9.2.0.
- [x] 8bed4c1 — serveur et règles partagées : `shared/checklist.ts` (validation, limites 30 / 100 / 150, copie du modèle, progression, regroupements, opérations idempotentes) ; format de données 8 ; `CHECKLIST_TEMPLATE` et `PUT /settings/preparation` ; `CHECKLIST_<id>` et `/reservations/:id/checklist` (lecture sans création, initialisation idempotente gardée contre les orphelins, opérations par tâche sans If-Match, ADR-070) ; consultation seule après le départ ; suppression avec la réservation et à l'anonymisation ; sauvegarde, import et restauration ; OpenAPI ; démonstration avec une checklist par défaut d'exemple et une checklist en cours (données fictives).
- [x] 92d9e31 — interface : rubrique (interrupteur, cartes, ajout rapide, glisser-déposer par la poignée et menu accessible, suppression d'une catégorie avec ses trois choix), section de la fiche, page dédiée (enregistrement automatique et optimiste, envois en attente renvoyés, relecture), bloc du tableau de bord ; préparation jamais imprimée.
- [x] a58d5fa — tests navigateur (18 contrôles de la préparation, import des formats 1 à 8) et capture des styles.
- [x] Contrôles : `npm run quality` (687 tests, couverture ≥ 90 % par fichier, concurrence entre deux processus sur Azurite), `npm run test:browser` 56/56 et 88/88 (axe-core sans violation), comparaison des styles avec 8bed4c1 : seules changent l'Accueil, la fiche, le menu des paramètres et les nouvelles vues ; impression inchangée.
- [x] Écart signalé et corrigé : la section s'imprimait avec la fiche et l'Accueil (le cahier des charges demande de ne pas modifier les impressions) ; masquée à l'impression.
- [x] Recette locale réussie selon le propriétaire (« tout fonctionne correctement », 2026-12-20).
- [x] Déploiement autorisé et réalisé le 2026-12-20 : session du principal ouverte par le propriétaire ; sauvegarde quotidienne de 03:08 vérifiée dans les journaux (7 réservations) à la place d'une sauvegarde manuelle (elle passe par l'interface, sous la session d'un propriétaire), le déploiement ne modifiant aucune donnée existante ; paquet 0.9.2.0 construit depuis aa7b731, `Deploy-Application.ps1` (plateforme alignée), nouvelle version servie à 09:30 UTC (fichier propre au build), tests de fumée 13/13 sur `monptisejour.fr` et l'adresse `azurewebsites.net` après le redémarrage, démarrage sans erreur dans les journaux. En production, la préparation arrive désactivée avec une checklist par défaut vide.
- [x] `az logout` du principal de service après le déploiement (2026-12-20), à la demande du propriétaire.
- [x] Recette en production réussie selon le propriétaire (« tout fonctionne parfaitement ») ; lot validé le 2026-12-20. Restent ouverts : suppression du secret de `mps-id-deploy-001` (propriétaire), alertes, actions des propriétaires d’AUD-06 avant 1.0.0.0.

## Lot terminé : V0.9.1.0 — Déconnexion, rubrique fusionnée, icône par défaut
- [x] Plan et décisions validés par le propriétaire le 2026-12-18 (« je valide le tout ») : E1 version 0.9.1.0 ; E2 bouton « Se déconnecter » à droite de l'en-tête ; E3 déconnexion d'Easy Auth et de Microsoft Entra ; E4 bouton affiché seulement derrière Easy Auth (champ de `/api/v1/me`) ; E5 rubriques Apparence et Identité visuelle fusionnées en « Apparence et identité » (`/settings/appearance`, `/settings/branding` redirigée), sept rubriques ; E6 icône par défaut ♜ blanche sur la couleur principale, visuel soumis avant intégration ; E7 déploiement en fin de lot sur autorisation. Aucun changement de règle métier ni de données.
- [x] 82e048f — version 0.9.1.0.
- [x] 40a98d1 — champ `signOut` de l'utilisateur dans `/me` et `/bootstrap` (vrai derrière Easy Auth), OpenAPI.
- [x] 927d70b — bouton « Se déconnecter » (confirmation si saisie en cours, session Easy Auth fermée en arrière-plan puis déconnexion de Microsoft Entra, sans ajouter Microsoft aux redirections autorisées d'Easy Auth) ; rubrique « Apparence et identité » (sept rubriques), `/settings/branding` redirigée.
- [x] Icône : première proposition (♜) refusée par le propriétaire, qui a fourni la sienne (maison et arbre sur vert `#24735F`) ; 9e632fd — `favicon.svg`, `favicon.ico` (16, 32, 48 px) et `apple-touch-icon.png` (180 px, fond plein) produits par `scripts/build-icons.mjs` (Chrome headless, sans dépendance) ; logo personnalisé prioritaire, icône rétablie sans logo.
- [x] Contrôles : `npm run quality` (638 tests), `npm run test:browser` 56/56 et 70/70 (axe-core sans violation, déconnexion derrière Easy Auth simulé par des en-têtes ajoutés par le navigateur, rubrique fusionnée, icône) ; comparaison des styles avec 82e048f : seules les vues des Paramètres (menu, `branding` disparue, `appearance` enrichie, bureau et mobile) changent, 38 vues identiques. Limite : le clic réel de déconnexion, qui part vers Microsoft, n'est vérifiable que sur Azure (tests unitaires de la séquence).
- [x] Déploiement autorisé et réalisé le 2026-12-18 : paquet 0.9.1.0 construit depuis a9300db, `Deploy-Application.ps1` (session du principal vérifiée, plateforme alignée), nouvelle version active à 16:23 UTC (`/favicon.svg`, `/favicon.ico` et `/apple-touch-icon.png` servis en images), tests de fumée 13/13 sur `monptisejour.fr`.
- [x] Recette réussie sur Azure selon le propriétaire (« tout est bon ») ; lot validé le 2026-12-18. Restent ouverts (V0.9.0.0) : verrou `CanNotDelete`, `az logout` et suppression du secret du principal de service, alertes, actions des propriétaires d'AUD-06 avant 1.0.0.0.

## Lot terminé : V0.9.0.0 — Préparation de la production
- [x] Lot validé par le propriétaire le 2026-12-18 (« je valide le tout »), avec les actions de clôture reportées : verrou `CanNotDelete` (propriétaire), `az logout`, suppression du secret de `mps-id-deploy-001` (propriétaire).
- [x] Plan et décisions validés par le propriétaire le 2026-12-18 : D1 version 0.9.0.0 ; une seule UAMI de données `mps-fc-id-app-001` pour les deux comptes (backend inchangé ; deux UAMI d'abord envisagées, écartées) ; D3 télémétrie par cette UAMI ; D4 Storage Blob Data Contributor sur le compte de sauvegarde ; D5 verrou `CanNotDelete` posé par le propriétaire sauf droit du principal ; D6 `PUBLIC_ORIGIN` `https://mps-fc-app-001.azurewebsites.net` ; D7 sauvegardes manuelles et `pre-restore` conservées 90 jours ; D8 plafond d'ingestion 0,1 Go par jour ; D9 remise à vide après la recette sur autorisation explicite. Nomenclature, sous-réseau /28, France South, groupe d'actions `mps-fc-ag-001` (destinataire unique) : OPERATIONS_GUIDE.md. Créés par le propriétaire : groupe de ressources, budget, `mps-id-sso-001`, `mps-id-deploy-001` (rôles et fournisseurs de ressources).
- [x] Déploiement par principal de service à secret temporaire (ADR-052) ; premier secret exposé dans la conversation, supprimé par le propriétaire avant tout usage ; le secret n'est plus jamais communiqué (session Azure CLI ouverte par le propriétaire).
- [x] Phase A (code et documentation, sans Azure) : 6e909e7 — version 0.9.0.0 ; scripts `Deploy-Application.ps1` et `Test-Deployment.ps1` ; ADR-008, 009, 014, 052, 053, LLD.md, MONITORING.md, BACKUP_RESTORE.md, APPLICATION_DEPLOYMENT.md, inventaire dans OPERATIONS_GUIDE.md. Défaut trouvé en essai et corrigé avant commit : adresses construites avec une double barre oblique dans le script de test.
- [x] Phase B (lecture seule, 2026-12-18) : session du principal sur l'abonnement de production ; Contributor et RBAC Administrator (sans condition) limités au groupe ; fournisseurs enregistrés ; noms disponibles ; B1 Linux proposé en France Central ; aucun droit de verrou (D5 : verrou posé par le propriétaire) ; **France South refusée** pour les comptes de stockage (validation sans création) : North Europe retenue par le propriétaire, compte `mpsnestappbackup001` ; `mps-id-auth-001` créée par erreur comme inscription d'application (inutile, suppression suggérée au propriétaire) : l'UAMI, renommée `mps-fc-id-auth-001` par le propriétaire, est créée en phase D. Rétention de 90 jours étendue à `import/`.
- [x] Phase C (autorisée et réalisée le 2026-12-18) : VNet et sous-réseau /28 (délégation, `Microsoft.Storage.Global`) ; comptes `mpsfcstapp001` (tables, `assets`) et `mpsnestappbackup001` (`backups`, suppression réversible, versionnement, cycle de vie) ; propriétés relues et conformes. Verrou à poser par le propriétaire.
- [x] Identité de données renommée `mps-fc-id-app-001` (au lieu de `mps-fc-id-st-001`) par le propriétaire avant sa création (2026-12-18) : UAMI attachée à l'App Service.
- [x] Identité d'authentification renommée `mps-fc-id-auth-001` par le propriétaire avant sa création (région ajoutée).
- [x] Phase D (autorisée et réalisée le 2026-12-18) : UAMI `mps-fc-id-app-001` (Storage Table Data Contributor et Storage Blob Data Contributor sur `mpsfcstapp001`, Storage Blob Data Contributor sur `mpsnestappbackup001`) et `mps-fc-id-auth-001` (aucun rôle) ; rôles relus. Identifiants client lus sur Azure (`az identity show`), non versionnés.
- [x] Phase E (autorisée et réalisée le 2026-12-18) : `mps-fc-law-001` (30 jours) ; `mps-fc-appins-001` basé sur l'espace, authentification locale désactivée (ingestion par Entra seulement), plafond 0,1 Go par jour, échantillonnage à 100 % ; Monitoring Metrics Publisher pour `mps-fc-id-app-001` ; groupe d'actions `mps-fc-ag-001` (un destinataire, schéma commun). Paramètre de diagnostic et alertes déplacés en phase F (ils visent l'App Service). Règle « Failure Anomalies » non créée automatiquement cette fois.
- [x] Phase F (autorisée le 2026-12-18) : quota B1 à 0 sur l'abonnement (création refusée sans effet), augmenté par le propriétaire, puis réalisée. `mps-fc-asp-001` (Linux B1) et `mps-fc-app-001` : Node 24 LTS, HTTPS uniquement, TLS 1.2, FTP désactivé, Always On, `npm start`, vérification de santé `/api/v1/health`, authentification de base SCM et FTP désactivée, UAMI `mps-fc-id-app-001` et `mps-fc-id-auth-001` attachées, VNet Integration avec tout le trafic routé par le VNet ; paramètres sans secret (chaîne de connexion d'Application Insights lue sur Azure, non affichée ni versionnée) ; `ALLOWED_USER_OBJECT_IDS` posé en phase G. Diagnostic `mps-fc-diag-app-001` (`AppServiceConsoleLogs`, `AppServicePlatformLogs`). Sept alertes : disponibilité, 5xx, CPU, mémoire (métriques), échec de sauvegarde, échec de restauration, sauvegarde absente (journaux, objet de l'e-mail préfixé par `[mps-fc-app-001]`) ; disponibilité et sauvegarde absente créées désactivées jusqu'à la phase H. Sauvegarde absente : fenêtre de 48 h (Azure n'admet pas 26 h) filtrée sur les 26 dernières heures. Alerte de plafond d'ingestion : solution soumise au propriétaire. Constats : textes accentués envoyés par `az rest` réencodés par Azure CLI sous Windows (corps envoyés en ASCII avec échappements JSON) ; règles « Failure Anomalies » et « Smart Detection » créées avec retard par Application Insights. Contrôles : HTTP redirigé (301), HTTPS sans code (503), TLS 1.1 refusé, SCM sans authentification de base (401).
- [x] Phase G (2026-12-18) : côté propriétaire, `mps-id-sso-001` (adresse de redirection, jetons d'identité, information d'identification fédérée avec `mps-fc-id-auth-001`, affectation obligatoire des deux propriétaires, MFA) ; côté principal (autorisé) : `ALLOWED_USER_OBJECT_IDS` (deux propriétaires), `OVERRIDE_USE_MI_FIC_ASSERTION_CLIENTID`, Easy Auth v2 (« anonyme autorisé », `/api/v1/health` exclu, HTTPS exigé, magasin de jetons, émetteur v2 du locataire, aucun secret). Constat : sans code, la vérification de santé marque l'instance défaillante et la plateforme répond 503 à tout, `/.auth` compris (signalé par le propriétaire) ; redirection vers Entra vérifiée après le déploiement.
- [x] Phase H, étapes 1 à 4 (autorisées le 2026-12-18) : alerte préventive `mps-fc-alert-ingestion-001` (données d'Application Insights au-delà de 90 Mo sur 24 h, table `Usage`) ; paquet construit depuis f9c58b1 (copie propre, démarrage vérifié) ; déploiement par `Deploy-Application.ps1` réussi côté Azure (09:03 UTC) mais **signalé en échec par Azure CLI** : avant le déploiement, le conteneur vide échouait en boucle et la plateforme avait bloqué le site une minute (09:02:43 à 09:03:48) ; le suivi du démarrage a porté sur cet échec, le site a démarré normalement ensuite (faux négatif propre au premier déploiement, cause : configuration de l'application avant tout code) ; tests de fumée `Test-Deployment.ps1` 13/13 (dont redirection vers Microsoft Entra ID) ; première connexion d'un propriétaire réussie à 09:06 (`/bootstrap`, `/reservations`, `/revenues/*` en 200 : Easy Auth, liste autorisée et accès au stockage par l'UAMI à travers le VNet). Alerte de disponibilité activée ; alerte de sauvegarde absente activée après la première sauvegarde de 3 h visible dans Log Analytics. **Constat** : les messages écrits par le serveur pendant son démarrage (`storage_ready`, `started`, sauvegarde de rattrapage) n'arrivent pas dans `AppServiceConsoleLogs` (capture à partir de 09:06:22).
- [x] Durcissement d'Easy Auth demandé par le propriétaire (2026-12-18) : politique limitée à l'application `mps-id-sso-001` et aux deux propriétaires ; groupe de sécurité envisagé puis écarté (licence Entra ID P1 absente).
- [x] **Défaut de recette : toute création (POST) refusée par un 403 vide**, alors que lectures et modifications (GET, PUT) passaient. Diagnostic : requête absente des journaux du serveur et d'Application Insights ; en-tête `x-ms-middleware-request-id` et corps vide ; journaux HTTP d'App Service (`10:26:06 POST /api/v1/reservations 403`) ; cause : **protection anti-CSRF intégrée à Easy Auth** (documentation Microsoft « Mitigation of cross-site request forgery ») : un POST authentifié par le cookie de session et venant d'un navigateur est rejeté si son origine n'est ni dans les « Allowed external redirect URLs » ni dans les origines CORS. Correction (autorisée) : origine `https://mps-fc-app-001.azurewebsites.net` ajoutée aux origines CORS d'App Service (insuffisant seul) puis à `login.allowedExternalRedirectUrls` (efficace) ; création réussie (`POST /api/v1/reservations 201`). Non détecté au POC (aucune écriture) ni par les tests de fumée (requêtes anonymes, hors navigateur). Pendant le diagnostic, Easy Auth a été désactivé quelques minutes par le propriétaire pour un essai, puis réactivé à sa demande (configuration durcie rétablie, en-têtes forgés avec les vrais identifiants refusés ; aucun accès tiers relevé, adresses IP non journalisées). Journaux `AppServiceHTTPLogs` et `AppServiceAuthenticationLogs` ajoutés au diagnostic (autorisé ; le second reste vide). Cookie de session copié dans la conversation : déconnexion recommandée au propriétaire.
- [x] Les deux propriétaires connectés, écritures réussies (2026-12-18). Messages de démarrage du serveur reçus par Log Analytics à partir du redémarrage de 10:40 (absence initiale propre au premier démarrage).
- [x] Domaine `monptisejour.fr` (2026-12-18) : rattachement et certificat par le propriétaire ; ajouté par le principal (autorisé) aux origines CORS, aux redirections autorisées d'Easy Auth et à `PUBLIC_ORIGIN` (adresse `azurewebsites.net` conservée) ; santé, certificat, 401 et redirection de connexion vérifiés sur le domaine ; adresse de redirection Entra à ajouter par le propriétaire.
- [x] Recette du propriétaire sur Azure (2026-12-18, données fictives) : « Tout semble correct » (deux comptes, domaine, réservations, calendrier, revenus, paramètres, sauvegarde, import, déconnexion, mobile). Vérifications côté serveur : sauvegardes manuelles (`backup_succeeded` `manual`), deux imports complets sous maintenance (sauvegarde préalable `pre-restore`, `restore_succeeded`, maintenance levée), traçabilité de chaque opération (création, modification, suppression, sauvegarde, téléchargement, import, refus d'accès) ; télémétrie et journaux sans paramètre d'adresse ni donnée personnelle ou montant (clés techniques seules ; 19 correspondances d'un motif de téléphone, toutes dans des identifiants UUID). Non observés côté serveur : restauration d'une sauvegarde du serveur (seuls des imports), réponses 409 (chevauchement) et 412 (conflit entre sessions), refusés en amont par l'interface ou non exercés ; couverts par les tests locaux.
- [ ] Évolution proposée par le propriétaire (2026-12-18) : icône par défaut du produit (`favicon.svg`, `favicon.ico`, icône d'écran d'accueil) servie dès le premier chargement, remplacée par le logo personnalisé lorsqu'il existe (aujourd'hui : aucune icône avant le chargement ou sans logo ; `/favicon.ico` renvoie la page de l'application).
- [x] Notification de test du groupe d'actions (autorisée) refusée par Azure (« There are no valid receivers in the request », Azure CLI et API 2022-06-01, 2023-01-01, 2024-10-01-preview), destinataire pourtant actif ; aucun e-mail envoyé. **Point ouvert** : alertes reprises plus tard par le propriétaire (vérification de bout en bout, alerte « sauvegarde absente » encore désactivée).
- [x] **Remise à vide (D9)**, plan validé et autorisée le 2026-12-18 : application arrêtée (14:58 UTC), tables `Configuration` et `Planning` et conteneurs `assets` et `backups` supprimés puis recréés vides et privés par Azure Resource Manager (recréation de `Configuration` refusée trois fois le temps de la suppression), application redémarrée (15:00) ; journaux : `started`, `storage_ready`, sauvegardes quotidienne et mensuelle de l'installation vierge (0 réservation) à 15:03 ; application vierge constatée par le propriétaire. Conteneur `backups` de recette récupérable 30 jours (suppression réversible), journaux techniques conservés 30 jours. Incident : pendant la vérification, la session Azure CLI du poste est passée sur un autre compte (autre locataire, puis compte personnel du propriétaire) ; arrêt avant toute requête, session du principal rouverte par le propriétaire. Verrou `CanNotDelete` toujours à poser par le propriétaire.
- [x] Phase H, étape 5 : recette réussie selon le propriétaire (voir ci-dessus) ; reste différé : vérification des alertes (propriétaire). (MFA des deux comptes, compte non affecté, parcours sur données fictives, deux sessions, sauvegarde, restauration et import, mobile, notification de test, retour arrière) ; alerte de sauvegarde absente après la sauvegarde de 3 h ; remise à vide (D9).
- [x] Évolutions proposées par le propriétaire (bouton « Se déconnecter », regroupement des rubriques Apparence et Identité visuelle, icône par défaut) : réalisées en V0.9.1.0.
- [x] Améliorations validées par le propriétaire le 2026-12-18 et réalisées : `Sync-PlatformSettings.ps1` (c83f829 et documentation) ; script de déploiement sans suivi de démarrage d'Azure CLI ; `WEBSITE_RUN_FROM_PACKAGE=1` et démarrage par `node server/server.js`, puis redéploiement du paquet construit depuis c83f829 (11:35 UTC). Mesure : démarrage de l'application (Node, modules, stockage) ≈ 17 s au lieu de ≈ 60 s ; démarrage total ≈ 2 min (conteneur, mise à jour des certificats de l'image et Easy Auth, propres à la plateforme et variables) au lieu de 2 min 30 à 3 min 40 ; tests de fumée 13/13 sur la nouvelle instance. Enseignements : un premier essai, lancé aussitôt après le changement des réglages, a reçu un 502 de Kudu (déploiement resté en attente, sans effet, l'ancien paquet restant actif) : attendre le redémarrage après un changement de réglages ; sans suivi de démarrage, les tests de fumée lancés par le script peuvent encore interroger l'instance précédente (relancer `Test-Deployment.ps1` après « Site started » ; la santé n'expose pas la version, AB12).
- [x] Phase I, documentation de clôture (2026-12-18) : décisions C1 (exception GHSA-3v2p-hm54-8qcq renouvelée, aucune version corrigée), C2 (preuves d'AUD-06 consignées dans TECHNICAL_AUDIT.md, AUD-06 ouvert jusqu'aux actions des propriétaires), C3 (points ouverts reportés comme prérequis de 1.0.0.0 : alertes, `www.monptisejour.fr`) ; CONFIDENTIALITE.md (état en production), QUALITE.md.
- [x] `az logout` du principal de service `mps-id-deploy-001` (2026-12-18, après le déploiement de V0.9.1.0) : plus aucun compte du poste n'accède à l'abonnement de production par Azure CLI.
- [x] Verrou `CanNotDelete` sur `mpsnestappbackup001` posé par le propriétaire (2026-12-18, déclaré ; non vérifié, plus d'accès Azure après `az logout`).
- [ ] Phase I, action restante du propriétaire : suppression du secret de `mps-id-deploy-001` dans Entra. Le propriétaire passe au lot suivant (évolutions de l'interface).

## Lot terminé : V0.4.6.1 — Heure de démonstration réglable
- [x] Demande du propriétaire après la recette de V0.4.6.0 : choisir une date et une heure précises en démonstration ; option (b) retenue (réglage sur l'Accueil, heure du serveur déplacée). Plan et décisions validés le 2026-12-17 (« Je valide ») : D1 version 0.4.6.1 (manifeste ; paquets npm en 0.4.6, SemVer à trois segments) ; D2 `PUT /api/v1/demo/clock`, présent seulement si le serveur a démarré avec une heure simulée ; D3 heure de l'interface = heure du serveur en démonstration ; D4 « Réinitialiser » au 3 décembre 2026, 18 h 30 ; D5 réglage non conservé au redémarrage.
- [x] 00b2817 — version 0.4.6.1.
- [x] 782b922 — horloge du serveur déplaçable en démonstration (`createClock`, partagée par l'application et les tâches planifiées), point d'accès `/demo/clock` (404 hors heure simulée, authentification, anti-CSRF, traçabilité, changements d'heure), OpenAPI.
- [x] 63c4870 — réglage sur l'Accueil, heure de l'interface relevée sur le serveur ; test navigateur.
- [x] Contrôles : `npm run quality` (632 tests), `npm run test:browser` 53/53 (démonstration et mode normal) et 63/63 (mode serveur), axe-core sans violation ; comparaison des styles : l'Accueil de démonstration retrouve son rendu de V0.4.5.0 (seuls le numéro de version et le pied de page diffèrent).
- [x] Recette réussie selon le propriétaire (« je valide le tout ») ; question sur le temps de préparation entre deux séjours levée (aucune arrivée l'après-midi dans le cas observé ; rotation fictive du 6 décembre vérifiée) ; lot validé le 2026-12-17. Phase 0.9.x (préparation de la production) : plan soumis avant tout travail, chaque action Azure sur autorisation explicite.

## Lot terminé : V0.4.6.0 — Tests et suppression du LocalStorage métier
- [x] Plan et décisions validés par le propriétaire le 2026-12-17 (« Je valide ») : D1 version 0.4.6.0 ; D2 un seul mode de données, le serveur (`npm run dev` lance l'ensemble, `dev:full` alias) ; D3 démonstration servie par le serveur (tables Azurite `demo`, sauvegarde fictive importée, heure simulée du serveur `SIMULATED_NOW`, horloge de l'interface fixe, réglage retiré) ; D4 retrait de l'écriture dans le stockage du navigateur, de la source locale, de l'écran de récupération, des copies avant migration, de la restauration et de l'export locaux et du calcul local des revenus, lecture seule des anciennes données conservée ; D5 purge des anciennes données du navigateur (panneau de la rubrique Sauvegarde : télécharger, importer sur le serveur, supprimer avec double confirmation ; bandeau tant qu'elles existent) ; D6 une seule suite de tests navigateur contre Express et Azurite ; D7 capture des styles sur la démonstration servie par le serveur ; D8 mesures de performance contre le serveur ; D9 une seule limite de 50 versements.
- [x] Préalable : cache des modules de Vitest désactivé (bf0a8b2, décision du propriétaire). **Constat** : la vraie cause des échecs « reading 'config' » est la casse du répertoire courant (`c:\` minuscule) : dans Git Bash, `cd /c/...` vers le dossier courant ne corrige pas la casse, `cd /C/...` la corrige (QUALITE.md) ; la désactivation du cache, sans effet sur cette cause, est conservée (sans inconvénient mesurable).
- [x] 14d36cd — version 0.4.6.0.
- [x] c18e214 — heure simulée du serveur (`SIMULATED_NOW`, interdite en production), transmise à tous les services.
- [x] c33763b — `npm run dev` et `npm run dev:demo` servis par le serveur ; sauvegarde fictive de démonstration (`frontend/scripts/fixtures/demonstration.json`, vérifiée par un test).
- [x] 2cec74f — interface uniquement sur le serveur, stockage métier retiré (D2 à D4) ; une seule limite de 50 versements, contrôles redondants du serveur retirés (D9).
- [x] Purge des anciennes données du navigateur (D5) et tests navigateur réunis contre le serveur (D6), capture des styles (D7) et mesures (D8) : voir les commits de documentation et de tests du lot.
- [x] Contrôles : `npm run quality` (tests unitaires, couverture ≥ 90 % par fichier, aucun module en double), `npm run test:browser` (52/52 sur la démonstration et le mode normal, 63/63 en mode serveur, axe-core sans violation), comparaison des styles sur la démonstration servie par le serveur : différences attendues seulement (numéro de version, pied de page « Données enregistrées sur le serveur », horloge de démonstration affichée au lieu du réglage, rubrique Sauvegarde du serveur), `npm run perf` contre le serveur : chargement initial 127 ms, 455 ms et 2,5 s (100, 1 000, 5 000 réservations), page Revenus 67 ms, 339 ms et 1,1 s ; dans la fourchette des mesures locales de V0.2.9.7 sur ce poste, Revenus plus lents (calcul par le serveur à chaque lecture), `npm run package` vérifié.
- [x] Écart : la recette sur mobile suppose l'accès au serveur de développement depuis le téléphone (HTTP local, `npm run dev` écoute sur le poste) ; à faire par le propriétaire.
- [x] Recette réussie selon le propriétaire (« Tout semble ok ») ; lot validé le 2026-12-17 : fin de l'intégration du frontend (0.4.x). Question du propriétaire : choix d'une date et d'une heure précises en démonstration (horloge fixe depuis D3) ; options soumises. Phase 0.9.x (préparation de la production) : plan soumis avant tout travail, chaque action Azure sur autorisation explicite.

## Lot terminé : V0.4.5.0 — Intégration des sauvegardes
- [x] Plan et décisions validés par le propriétaire le 2026-12-17 : D1 version 0.4.5.0 ; D2 rubrique Sauvegarde en mode `api` (sauvegardes du serveur : état, sauvegarde manuelle, liste, téléchargement, restauration ; import d'un fichier) ; D3 export construit dans le navigateur remplacé, en mode `api`, par « Sauvegarder maintenant » et le téléchargement des sauvegardes du serveur ; D4 avertissement d'ADR-069 avec confirmation avant tout téléchargement, dans les deux modes ; D5 résumé, erreurs bloquantes et avertissements avant confirmation ; D6 opération signalée, données relues ensuite, échecs expliqués ; D7 mode local et démonstration inchangés (hors D4) ; D8 fichiers fictifs des formats 1 à 7 versionnés pour les tests navigateur.
- [x] Préalable : contrôle des builds contre les modules compilés en double (a3915bf, `npm run bundles`, décision du propriétaire).
- [x] 4b42ab5 — version 0.4.5.0.
- [x] dd05b19 — en-têtes propres dans le client de l'API.
- [x] 568c659 — avertissement AB22 avant tout téléchargement (deux modes) ; rubrique Sauvegarde du mode `api` (`ServerBackups`, `api/backups.ts`).
- [x] 34ccc47 — fichiers fictifs des formats 1 à 7 (`frontend/scripts/fixtures/`, identiques au générateur du test de compatibilité) ; tests navigateur des sauvegardes en mode serveur (59 contrôles).
- [x] Contrôles : `npm run quality` (642 tests, couverture ≥ 90 % par fichier, aucun module en double), `npm run test:browser` et `test:browser:api` 55/55 (avertissement avant téléchargement ajouté), `npm run test:browser:server` 59/59 (axe-core sans violation), comparaison des styles en mode local : seul le numéro de version change sur 44 vues, `npm run package` vérifié.
- [x] Incident : redémarrage du poste pendant un test navigateur ; processus du test arrêtés ensuite, aucun port occupé. Le test, relancé, a révélé une réservation de test trop courte (durée minimale portée à 4 nuits plus haut dans le scénario), corrigée.
- [x] Limite : la copie de sécurité téléchargée automatiquement avant une restauration en mode local n'est pas précédée de l'avertissement (l'utilisateur vient de confirmer la restauration) ; mode local retiré en 0.4.6.
- [x] Recette réussie selon le propriétaire (« tout semble correct ») ; lot validé le 2026-12-17. Désactivation du cache des modules de Vitest : acceptée par le propriétaire et faite (`fsModuleCache: false`). V0.4.6.0 (tests et suppression du LocalStorage métier) : plan soumis avant implémentation.

## Lot terminé : V0.4.4.0 — Intégration du tableau de bord et des revenus
- [x] Plan et décisions validés par le propriétaire le 2026-12-17 (« je valide ») : D1 version 0.4.4.0 ; D2 option (a), revenus lus sur le serveur en mode `api` (le serveur fait autorité) ; D3 réponses des revenus construites dans `shared` (mêmes chiffres par construction) ; D4 `incomplete` ajouté à `/revenues/platforms` ; D5 « Chargement des revenus… », chiffres précédents conservés pendant une nouvelle lecture, échec avec « Réessayer » ; D6 réponses gardées tant que les données affichées ne changent pas, relues après un enregistrement ou une modification faite ailleurs ; D7 Accueil inchangé.
- [x] Écart signalé (D7) : l'Accueil n'affiche aucun revenu ; il se construit à partir des réservations, lues sur le serveur depuis V0.4.3.0. Aucun point d'accès supplémentaire ; vérifié par un test navigateur.
- [x] 5ef6a92 — version 0.4.4.0.
- [x] be48690 — `shared/revenueReports.ts` (synthèse, mois, détail, comparaison des plateformes) appelé par le service des revenus (code interne déplacé, API inchangée ; tests de parité existants inchangés et réussis) ; `incomplete` dans `/revenues/platforms`, OpenAPI.
- [x] 340b35a — page Revenus alimentée par ces réponses : calculées dans le navigateur en mode local (rendu identique), lues sur le serveur en mode `api` (`revenueSource.ts`, `useRevenueReports.ts`) ; exports, impression et partage alimentés par les mêmes réponses.
- [x] e1507c1 — tests navigateur des revenus en mode serveur (54 contrôles) ; robustesse du banc (attente explicite des messages, boîtes de dialogue consignées puis fermées).
- [x] Contrôles : `npm run quality` (636 tests, couverture ≥ 90 % par fichier), `npm run test:browser` et `test:browser:api` 54/54, `npm run test:browser:server` 54/54 (axe-core sans violation), comparaison des styles en mode local : seul le numéro de version change sur 44 vues, `npm run package` vérifié. Revenus en mode serveur (Azurite local, suivi des versements activé) : synthèse calculée en 64 ms (1 000 réservations) et 273 ms (5 000) ; page Revenus affichée 215 ms et 745 ms après l'ouverture, chargement de l'application compris (QUALITE.md).
- [x] Constat d'environnement : un build du backend produit pendant le lot contenait des modules en double (blocs `persistence` et `repository`), ce qui transformait un 412 en 500 ; reconstruit sain ; même famille d'incidents que celui de Vitest (QUALITE.md). Risque : un paquet construit dans cet état passerait le test de démarrage ; garde-fou proposé au propriétaire (contrôle des modules en double au paquet).
- [x] Recette réussie selon le propriétaire (« tout semble correct ») ; lot validé le 2026-12-17. Garde-fou contre les modules en double : accepté par le propriétaire le 2026-12-17 et ajouté (`npm run bundles`, inclus dans `check` et `package`). V0.4.5.0 (intégration des sauvegardes) : plan soumis avant implémentation.

## Lot terminé : V0.4.3.0 — Intégration des réservations et du calendrier
- [x] Plan et décisions validés par le propriétaire le 2026-12-17 (« je valide ») : D1 version 0.4.3.0 ; D2 réservations saisies dans le navigateur en mode serveur (0.4.2) ni lues ni envoyées, laissées jusqu'à la purge de 0.4.6 (AB05) ; D3 compteur du planning ajouté à `/bootstrap` (lecture seule) pour repérer les modifications faites ailleurs ; D4 refus du serveur signalés, saisie conservée (chevauchement apparu entre-temps, réservation modifiée ou supprimée ailleurs, valeurs refusées, maintenance, session expirée puis rejeu) ; D5 création rejouée réussie si le serveur détient la même réservation ; D6 suppression déjà faite ailleurs traitée comme faite ; D7 50 versements au plus à la saisie dans les deux modes, borne de lecture de 100 conservée jusqu'en 0.4.6 ; D8 pied de page « Données enregistrées sur le serveur ».
- [x] f10771c — version 0.4.3.0.
- [x] 992bccc — `planningVersion` dans `/bootstrap` (marqueur `SCHEDULE_VERSION` lu seul, sans les réservations), OpenAPI.
- [x] f589606 — `MAX_PAYMENTS` (50) dans `shared`, commun à la saisie et au serveur.
- [x] 7bfa5c2 — réservations sur le serveur en mode `api` (`bookingsSync.ts` : une requête par réservation créée, modifiée ou supprimée, révision en If-Match), aucune donnée métier dans le navigateur, refus du serveur (D4 à D6), modifications faites ailleurs (D3), pied de page (D8). Mode local et démonstration inchangés.
- [x] 0d9003b — tests navigateur des réservations en mode serveur (45 contrôles).
- [x] Contrôles : `npm run quality` (628 tests, couverture ≥ 90 % par fichier), `npm run test:browser` et `test:browser:api` 54/54, `npm run test:browser:server` 45/45 (axe-core sans violation), comparaison des styles en mode local : seul le numéro de version change sur 44 vues, `npm run package` vérifié. Chargement mesuré en mode serveur (Azurite local, suivi des versements activé) : 1 000 réservations, liste lue en 50 ms et premier rendu à 100 ms ; 5 000 réservations, 313 ms (5 Mo) et 759 ms ; lecture partielle non nécessaire (QUALITE.md).
- [x] Écart signalé : API_SPECIFICATION.md indiquait `SCHEDULE_VERSION` jamais exposé au client ; son compteur l'est désormais en lecture seule par `/bootstrap` (décision D3), le marqueur restant un contrôle interne (aucune écriture possible).
- [x] Constat d'environnement : Vitest et le build de Vite chargent des modules en double lorsque le répertoire courant est écrit `c:\` en minuscule (terminal de l'éditeur) : tous les tests échouent (« reading 'config' ») ou l'application construite plante (« SettingsContext absent »). Reproduit, sans lien avec le code ; précaution dans QUALITE.md.
- [x] Recette réussie selon le propriétaire (« tout semble correct ») ; lot validé le 2026-12-17. V0.4.4.0 (intégration du tableau de bord et des revenus) : plan soumis avant implémentation.

## Lot terminé : V0.4.2.0 — Intégration des paramètres
- [x] Plan et décisions validés par le propriétaire le 2026-12-17 : D1 version 0.4.2.0 ; D2 en mode `api`, paramètres sur le serveur et réservations dans le navigateur sous une clé distincte (`…:serveur`) jusqu'en 0.4.3 ; D3 plateformes et options élément par élément, enregistrement partiel signalé et terminé au clic suivant (pas de nouveau point d'accès) ; D4 logo lu en image `data:` et enregistré en binaire (`/assets/logo`) ; D5 modifications par une autre session branchées (mise à jour sans saisie, bandeau sinon, 412 refusé) ; D6 enregistrement rejoué par « Réessayer » après reconnexion ; D7 restauration désactivée en mode `api` jusqu'en 0.4.5, export conservé ; D8 suppression d'un élément utilisé refusée (navigateur et serveur), maintenance refusée avec saisie conservée.
- [x] 11fe13c — version 0.4.2.0.
- [x] 078a108 — requêtes des paramètres calculées par des fonctions pures (`settingsSync.ts`), Tarification en une requête, logo en binaire dans le client.
- [x] aa2edba — source de données du mode `api` (`apiDataSource.ts`), données combinées validées au chargement, branchement de D5 à D7, écran simple si le serveur est injoignable au démarrage. Mode local et démonstration inchangés.
- [x] 6df4a03 — tests navigateur des paramètres en mode serveur (29 contrôles).
- [x] Contrôles : `npm run quality` (613 tests, couverture ≥ 90 % par fichier), `npm run test:browser` et `test:browser:api` 54/54, `npm run test:browser:server` 29/29 (axe-core sans violation), comparaison des styles en mode local : seul le numéro de version change sur 44 vues, `npm run package` vérifié.
- [x] Limite acceptée (D2) : si une autre session supprime une plateforme utilisée par les réservations de ce navigateur, l'écran de récupération s'affiche au chargement ; levée en 0.4.3 avec les réservations sur le serveur.
- [x] Défaut signalé en recette (2026-12-17) : « Stockage du navigateur inaccessible ou plein. » à l'enregistrement d'un logo en mode serveur. Cause : la copie des paramètres conservée dans le navigateur (validation des réservations) contenait le logo encodé en texte (≈ 2,65 millions de caractères pour 2 Mo), au-delà du quota du navigateur, partagé avec le mode local servi à la même adresse ; le logo était bien enregistré sur le serveur. Correction : copie du navigateur sans le logo (jamais relu depuis cette copie) ; test de régression avec un stockage limité ; test navigateur avec un logo de près de 2 Mo (30 contrôles, copie de 910 caractères ; le contrôle échoue sans la correction). `npm run quality` (614 tests), `npm run test:browser:server` 30/30.
- [x] Recette réussie selon le propriétaire (« tout semble correct »), après la correction du logo ; lot validé le 2026-12-17. V0.4.3.0 (intégration des réservations et du calendrier) : plan soumis avant implémentation.

## Lot terminé : V0.4.1.0 — Client API et gestion des conflits
- [x] Plan et décisions validés par le propriétaire le 2026-12-17 : D1 version 0.4.1.0 ; D2 infrastructure, couche asynchrone et bandeaux branchés sur `/me` et `/bootstrap`, données métier dans le navigateur jusqu'en 0.4.2 ; D3 réglage `VITE_DATA_SOURCE` (local par défaut, `api` pour `dev:full` et le paquet) ; D4 session expirée (renouvellement silencieux, bandeau, reconnexion dans un nouvel onglet, saisie en mémoire seulement) ; D5 modifications par l'autre propriétaire (contrôle au retour sur l'onglet et toutes les 60 s) ; D6 maintenance et serveur injoignable (bandeau non bloquant, contrôle toutes les 30 s).
- [x] 19b3ac1 — version 0.4.1.0 (test des sauvegardes rendu indépendant de la version).
- [x] d9307c1 — redirection des pages sans session vers la connexion (Easy Auth), `/api` toujours 401.
- [x] 9905c9f — client `/api/v1`, source de données asynchrone, formulaires et paramètres asynchrones (saisie conservée en cas d'échec, double envoi ignoré), surveillance du serveur et bandeaux en mode `api`.
- [x] 99ed232 — mode Vite `server`, `npm run dev:full`, paquet en mode serveur, `npm run test:browser:server`.
- [x] Contrôles : `npm run quality` (590 tests), `npm run test:browser` et `test:browser:api` 54/54, `npm run test:browser:server` 14/14 (axe-core sans violation sur les bandeaux), comparaison des styles en mode local : aucune différence sur 44 vues, `npm run package` vérifié, `npm run dev:full` vérifié (interface, `/api` relayé, Azurite).
- [x] Écart : la détection des modifications faites ailleurs (D5) est en place (fonctions pures testées, surveillance de la version de configuration) mais sans effet tant que les données restent dans le navigateur ; elle sera branchée sur les données en 0.4.2. Le bouton « Réessayer » du bandeau de session relance le contrôle du serveur ; le rejeu d'un enregistrement viendra avec les enregistrements sur l'API (0.4.2, 0.4.3).
- [x] Recette réussie selon le propriétaire (« tout semble fonctionnel ») ; lot validé le 2026-12-17. V0.4.2.0 (intégration des paramètres) : plan soumis avant implémentation.

## Lot terminé : V0.3.6.0 — Backup, Observability & Privacy
- [x] Plan et décisions validés par le propriétaire le 2026-12-17 (« je valide le tout ») : D1 version 0.3.6.0 ; D2 sauvegardes au format 7 complété d'une section serveur, format 8 reporté en 0.4.5.0 ; D3 règles d'anonymisation (24 mois après le départ, champs effacés ou remplacés, montants conservés) ; D4 anonymisation anticipée sur demande ; D5 exception GHSA-3v2p-hm54-8qcq maintenue jusqu'en 0.9.x ; D6 journaux acheminés vers Log Analytics par App Service en 0.9.x, sans dépendance ; D7 planification dans le processus (15 minutes, sauvegarde à 3 h).
- [x] Constat : les journaux de traçabilité (sortie standard) n'atteignent pas Application Insights (décision D6).
- [x] a0e3bde — version 0.3.6.0. Incident : un premier `npm ci` a échoué (EPERM) car les serveurs de la recette précédente tournaient encore, vidant en partie `node_modules` ; relancé après leur arrêt par le propriétaire (précaution de QUALITE.md non appliquée, rappelée).
- [x] 8ba950b — sauvegardes : compte de sauvegarde distinct (`STORAGE_ACCOUNT_BACKUP`), conteneur créé à la première utilisation (AB12), lecture cohérente, création exclusive et contenu vérifié, quotidienne avec rattrapage et mensuelle, manuelle, liste, état, téléchargement tracé.
- [x] fcdbc94 — restauration et import (ADR-043) : analyse et confirmation par empreinte, maintenance persistante et état dans `SYSTEM`, sauvegarde préalable, écriture par transactions de 100 opérations, contrôle d'intégrité, reprise planifiée, repli sur la sauvegarde préalable après trois échecs ; motif de la maintenance dans `/bootstrap`.
- [x] 9795f20 — anonymisation à 24 mois (idempotente, reprenable, après chaque restauration) et anonymisation anticipée (`POST /reservations/:id/anonymize`).
- [x] 157be0d — ingestion de la télémétrie authentifiée par Entra (option), exception GHSA réexaminée.
- [x] Contrôles : `npm run quality` (575 tests, couverture ≥ 90 % par fichier, serveur compilé et concurrence sur Azurite), restauration interrompue à chaque étape et reprise par un autre processus, essai Azurite à plus de 100 réservations, `npm run package` vérifié, recette exécutée contre le serveur local (rattrapage au démarrage, sauvegarde manuelle, téléchargement, analyse, import, anonymisation anticipée). Frontend inchangé. Non vérifiables localement : rétention et cycle de vie, alertes, ingestion par Entra (0.9.x).
- [x] 547d2e1 — documentation (API, modèle de données, sauvegarde et restauration, exploitation, supervision, ADR, confidentialité, recette).
- [x] Recette réussie selon le propriétaire (« tout semble correct ») ; lot validé le 2026-12-17 : fin du backend local. V0.4.1.0 (client API et gestion des conflits) : plan soumis avant implémentation.

## Lot terminé : V0.3.5.0 — Revenues & Assets
- [x] Plan et décisions validés par le propriétaire le 2026-12-17 : version 0.3.5.0 ; quatre points d'accès (synthèse, mois, détail, plateformes) ; suivi des versements désactivé : champs d'encaissement absents et mode Encaissements refusé (409) ; nom unique par logo et propriété interne `logoBlob`.
- [x] bb3a567 — version 0.3.5.0.
- [x] c1fb5f6 — service Blob d'Azurite (point d'entrée complet : tables, Blob, files d'attente ouvertes sans usage) ; instance antérieure sans Blob signalée.
- [x] 3cc0081 — revenus servis par l'API (fonctions de `shared` appelées telles quelles) et logo dans Blob Storage (format vérifié sur le contenu, version de configuration, cohérence en cas d'échec) ; conteneur `assets` créé par l'initialisation.
- [x] Contrôles : `npm run quality` (519 tests, couverture ≥ 90 % par fichier, serveur compilé et concurrence sur Azurite), parité exacte avec `shared` (réservations réelles, versements, remboursement, réservation non tarifée, plateforme supprimée), contrat Blob contre Azurite, `npm run package` vérifié, recette exécutée contre le serveur local. Frontend inchangé.
- [x] da71cd6 — documentation (API, modèle de données, ADR-024, recette).
- [x] Recette réussie selon le propriétaire (« tout est bon ») ; lot validé le 2026-12-17. V0.3.6.0 (Backup, Observability & Privacy) : plan soumis avant implémentation.

## Lot terminé : V0.3.4.0 — Reservation Management
- [x] Plan et décisions validés par le propriétaire le 2026-12-17 : version 0.3.4.0, révision de chaque réservation exposée dans l'ETag (`"<n>"`), filtre par période jour de départ compris (`start <= to` et `end >= from`), réponses sans montants calculés (calculs financiers servis par l'API en V0.3.5.0).
- [x] 5914f7a — version 0.3.4.0 (lockfile : versions des paquets seules, OpenAPI régénérée).
- [x] da48ced — suppression conditionnelle dans les transactions du stockage. **Constat** : `submitTransaction` d'`@azure/data-tables` 13.3.2 ignore l'ETag d'une suppression (suppression toujours inconditionnelle, observé sur Azurite) ; sur Azure, la suppression est un remplacement conditionnel par une pierre tombale sans donnée, atomique avec le marqueur, suivi de la suppression physique ; pierre tombale résiduelle ignorée par les lectures.
- [x] c0bdf97, 27a2510 — `shared` : `saveIssues` (motifs de refus nommés, `canSave` inchangée) ; `bookingErrors` et `pickBooking` exportés.
- [x] a1ee506 — module des réservations : points d'accès, filtres, révisions et If-Match, validation par `shared` (AUD-14 compris), 409 `OVERLAP` sans nom, 50 versements au plus, avertissement de temps de préparation, transaction avec `SCHEDULE_VERSION` et trois tentatives, maintenance, seconde moitié du mécanisme AB19, traçabilité, OpenAPI. Parité financière des réservations réelles Airbnb (201,54 €) et Booking (3,91 € ; 251,51 €) après enregistrement.
- [x] 6a54e4f — concurrence entre deux processus sur Azurite : chevauchements simultanés (une seule création acceptée) et suppression de plateforme pendant une création (aucune référence orpheline ; dans les cinq tours, la création a précédé la suppression : la remise à Désactivée n'est vérifiée qu'en test unitaire).
- [x] Contrôles : `npm run quality` (490 tests, couverture ≥ 90 % par fichier, serveur compilé démarré, 19 contrôles de concurrence). Frontend inchangé.
- [x] Recette réussie selon le propriétaire ; lot validé le 2026-12-17. V0.3.5.0 (Revenues & Assets) : plan soumis avant implémentation.

## Lot terminé : V0.3.3.0 — Data Persistence
- [x] Plan et décisions validés par le propriétaire le 2026-12-15 : D1 Azurite par npm (option a, exception documentée), D2 limites hors éléments supprimés (50 plateformes, 100 options, 500 éléments stockés, nom réutilisable), D3 version exposée par un compteur (ETag `"<n>"`), D4 initialisation au démarrage, D5 `npm run azurite` et `dev:api` sur Azurite (préfixe `dev`), D6 version 0.3.3.0.
- [x] 6f1e01f — version 0.3.3.0. **Incident** : commit publié alors que `npm run quality` échouait (description OpenAPI versionnée non régénérée ; code de sortie masqué par l'enchaînement des commandes) ; corrigé par 7dec055 (OpenAPI seule). Précaution : commit conditionné au code de sortie réel, `npm run openapi` après tout changement de version.
- [x] 4f98973 — Azurite 3.38.0 (développement, version exacte), `npm run azurite`, démarrage en mémoire réutilisable, télémétrie d'Azurite toujours désactivée (relevée active par défaut), `.azurite/` exclu de Git, exception de sécurité (QUALITE.md : 5 modérées de développement) ; lockfile : 53 entrées de plateforme réintégrées, `npm ci` vérifié.
- [x] 520752c — stockage : configuration (mémoire, Azurite, Azure seul admis en production), partitions mémoire et Azure de même comportement (contrat commun contre Azurite ; écart trouvé et corrigé : lecture d'une table absente), mutex, dépôts de configuration et du planning, entité `SYSTEM`, initialisation idempotente au démarrage, santé 503 jusqu'à l'initialisation ; serveur compilé vérifié avec Azurite.
- [x] adc46bc — `/bootstrap`, `/settings`, `/settings/pricing`, `/platforms`, `/options` : contrats Zod, `validSettings` de `shared`, 428 et 412, maintenance, suppression logique avec relecture du planning, limites ; OpenAPI enrichie.
- [x] b6d7021 — test de concurrence entre deux processus (`npm run concurrency`, inclus dans `check`).
- [x] Contrôles : `npm run quality` (433 tests, couverture ≥ 90 % par fichier, serveur compilé et deux processus sur Azurite), `npm run test:browser:api` 54/54, `npm run package` vérifié, parcours `npm run azurite` et serveur de développement vérifiés ; `npm audit` : 7 modérées (développement), `--omit=dev` : 2 (exception GHSA-3v2p-hm54-8qcq inchangée). Frontend inchangé (aucun test navigateur supplémentaire requis).
- [x] Recette réussie selon le propriétaire (« tout semble bon ») ; lot validé le 2026-12-17. V0.3.4.0 (Reservation Management) : plan soumis avant implémentation.

## Lot terminé : V0.3.2.x — POC Azure
- [x] Plan validé par le propriétaire le 2026-12-14 : exécution par Azure CLI phase par phase, chaque phase présentée (commandes comprises) et autorisée avant exécution ; ressources exclusivement dans le groupe de ressources fourni par le propriétaire (abonnement de bac à sable « ICM SBX », France Central, expiration le 13 janvier 2027) ; nomenclature du bac à sable (`sbx-fc-…-mps-001`) ; compte de sauvegarde en West Europe pour le POC seulement, remplacée par North Europe le 2026-12-14 (West Europe refusée par Azure ; France South indisponible pour les comptes de stockage dans cet abonnement, à vérifier sur l'abonnement de production, AB11) ; inscription d'application Entra (et éventuel compte de test non affecté) créées puis supprimées ; dépendances @azure/monitor-opentelemetry 1.21.0, @azure/identity 4.14.1, @azure/data-tables 13.3.2, @azure/storage-blob 12.34.0 ; route de diagnostic de stockage temporaire.
- [x] Vérifications en lecture seule : Node 24 LTS disponible sur App Service Linux (jusqu'en avril 2028) ; aucune stratégie Azure sur le groupe ; droits Entra suffisants ; locataire de bac à sable (résultats Entra et MFA partiellement transposables au locataire des propriétaires).
- [x] Vulnérabilité modérée GHSA-3v2p-hm54-8qcq (instrumentation-http < 0.222.0, imposée par la distribution 1.21.0) : option 1 retenue par le propriétaire (filtrage des paramètres d'adresse et exception documentée, QUALITE.md).
- [x] Phase 0 (code) : télémétrie (chargée seulement si configurée, sans échantillonnage, paramètres d'adresse filtrés), diagnostic de stockage temporaire (`GET /api/v1/poc/storage`, actif seulement si `POC_DIAGNOSTICS=true`), paquet avec la distribution de télémétrie installée à part (`node_modules`, 30 Mo, 23 422 fichiers) et archive produite par `scripts/zip.mjs` (chemins longs, contrôle CRC à l'extraction). 367 tests, serveur compilé et paquet démarrés avec télémétrie et diagnostic chargés (configuration fictive).
- [x] Groupe `sbx-poc-icm-amo-002` : ressources d'une tentative antérieure non documentée (VNet, compte de stockage, deux UAMI) supprimées par le propriétaire le 2026-12-14 avant la reprise.
- [x] Phase 1 (stockage et réseau), autorisée et réalisée le 2026-12-14 : VNet `sbx-fc-vnet-mps-001` (10.100.0.0/24), sous-réseau `sbx-fc-snet-mps-001` (10.100.0.0/26, délégation `Microsoft.Web/serverFarms`, `Microsoft.Storage.Global`) ; compte métier `sbxfcstmps001` (France Central, tables `Configuration` et `Planning`, conteneur privé `assets`) ; compte de sauvegarde `sbxnestmps001` (conteneur privé `backups`, suppression réversible 7 jours, versionnement). Deux comptes : HTTPS, TLS 1.2, sans accès anonyme ni clé partagée, réseau refusé sauf le sous-réseau, sans contournement. Écarts : West Europe refusée par Azure (« not accepting new customers »), North Europe retenue par le propriétaire ; verrou `CanNotDelete` et cycle de vie non posés (fin du POC, V0.3.6.0). Incident : identifiant de sous-réseau altéré par la conversion de chemins de Git Bash (`MSYS_NO_PATHCONV=1` désormais imposé), règle réseau relancée.
- [x] Phase 2 (identités), autorisée et réalisée le 2026-12-14 : UAMI `sbx-fc-id-mps-data-001` (Storage Table Data Contributor et Storage Blob Data Contributor sur `sbxfcstmps001`, Storage Blob Data Contributor sur `sbxnestmps001`) et `sbx-fc-id-mps-auth-001` (sans rôle, fédération en phase 4) ; aucun rôle de gestion. Écart : rôle de sauvegarde avec droit de suppression (rôle personnalisé non créé au POC, point ouvert de LLD.md).
- [x] Phase 3 (application et déploiement), autorisée et réalisée le 2026-12-14. Quotas App Service du bac à sable d'abord insuffisants (B1 = 1, déjà utilisée par un autre POC du propriétaire ; B2 et S1 = 0, refus sans création), quota B1 augmenté par le propriétaire. Plan `sbx-fc-asp-mps-001` (Linux B1) et Web App `sbx-fc-app-mps-001` : Node 24 LTS, HTTPS uniquement, TLS 1.2, Always On, FTP désactivé, `npm start`, UAMI de données attachée, VNet Integration (trafic applicatif par le VNet), authentification de base SCM et FTP désactivée, paramètres sans secret. Restriction d'accès temporaire (site et SCM) jusqu'à Easy Auth : le poste sort par un proxy à adresses changeantes, puis par une connexion mobile dont l'opérateur utilise plusieurs adresses (NAT) ; règle élargie à un bloc /24 de l'opérateur avec l'accord du propriétaire. **Confirmés** : déploiement ZIP par `az webapp deploy` avec Entra, sans authentification de base ; paquet construit sous Windows démarré sous Linux ; `/api/v1/health` 200 ; `/api/v1/me` 401 (RFC 9457) sans identité, 403 hors liste autorisée, 200 pour l'identité autorisée (en-têtes simulés, protégés par la restriction d'accès) ; frontend servi ; diagnostic de stockage : 12 contrôles réussis (tables et blobs du compte métier, blobs du compte de sauvegarde en North Europe) par UAMI, VNet Integration et `Microsoft.Storage.Global` ; accès direct aux deux comptes depuis le poste refusé (règles réseau, le poste n'ayant par ailleurs aucun rôle de données).
- [x] Phase 4 (Entra et Easy Auth), autorisée et réalisée le 2026-12-14 : inscription d'application `sbx-fc-app-mps-001` mono-locataire, affectation obligatoire (seul le compte du propriétaire dans le locataire de bac à sable), information d'identification fédérée par l'UAMI `sbx-fc-id-mps-auth-001` (aucun secret client), Easy Auth v2 (émetteur v2, `OVERRIDE_USE_MI_FIC_ASSERTION_CLIENTID`, `/api/v1/health` exclu, HTTPS exigé, magasin de jetons) ; restriction d'accès par adresse retirée après vérification. **Confirmés** : santé publique (200) ; en-têtes `X-MS-CLIENT-PRINCIPAL-*` forgés bloqués par la plateforme (401) ; navigateur non connecté redirigé vers la connexion ; recette du propriétaire réussie (connexion, application, `/api/v1/me`, diagnostic de stockage). **Écart** : sur `/api`, un navigateur non connecté reçoit une redirection 302 (et 403 avec `X-Requested-With`), pas le 401 attendu (ADR-065) ; solutions à soumettre dans le compte rendu. **Non vérifiés** : refus d'un utilisateur non affecté (pas de second compte disponible) ; MFA (état des paramètres de sécurité par défaut du locataire non lisible avec les droits du propriétaire).
- [x] Phase 5 (supervision), autorisée et réalisée le 2026-12-14 : Log Analytics `sbx-fc-log-mps-001` et Application Insights `sbx-fc-appi-mps-001` (basé sur l'espace de travail, créé par l'API Azure Resource Manager pour éviter l'installation d'une extension d'Azure CLI), rétention 30 jours, `APPLICATIONINSIGHTS_CONNECTION_STRING` dans les paramètres de la Web App (valeur jamais versionnée). **Défaut trouvé et corrigé** (c391aa9) : en module ES, les requêtes HTTP entrantes n'étaient pas instrumentées (seuls les compteurs de performance arrivaient) ; `node:http` et `node:https` chargés par `require` après l'activation, état contrôlé par le test du serveur compilé ; paquet redéployé. **Confirmés** : requêtes entrantes tracées sans échantillonnage ; adresses enregistrées sans paramètres, aucune occurrence des paramètres de test (`?test=secret…&token=…`) dans les requêtes, dépendances, traces et exceptions (AB09, neutralisation de GHSA-3v2p-hm54-8qcq) ; propriétés sans donnée personnelle. Constats : le volet Application Insights de la Web App affiche « not supported for your app's runtime configuration » (auto-instrumentation du portail, non utilisée : télémétrie intégrée au paquet, ADR-045) ; requêtes de santé envoyées juste après le redéploiement non tracées (cause non établie, les suivantes le sont). Écarts : ingestion par clé (authentification Entra de l'ingestion à proposer en V0.3.6.0) ; Action Group reporté à la demande du propriétaire.
- [x] Phase 6 (vérifications), 2026-12-14 : test temporaire d'Easy Auth en « anonyme autorisé » (401 RFC 9457 du backend sur `/api`, en-têtes forgés toujours écartés, frontend servi sans connexion), configuration d'origine restaurée et vérifiée ; inventaire dressé ; règle « Failure Anomalies » et groupe d'actions « Smart Detection » créés automatiquement par Application Insights (notifient les rôles de supervision de l'abonnement) relevés. Non vérifiés : refus d'un utilisateur non affecté, MFA, renouvellement de session.
- [x] Compte rendu soumis au propriétaire : `docs/analysis/POC_0.3.2.x.md` (décisions demandées : 401 sur `/api` et ADR-065, région des sauvegardes et ADR-009, provisionnement par Azure CLI et ADR-051) ; référence ajoutée dans LLD.md.
- [x] Décisions du propriétaire (15 décembre 2026) : options recommandées retenues (Easy Auth en « anonyme autorisé » et redirection des pages par le backend en 0.4.1.0 ; France South à vérifier sur l'abonnement de production, repli North Europe ; Azure CLI autorisée) ; déploiement par un compte de service dédié, jamais par un compte personnel ; règles créées automatiquement par Application Insights acceptées. ADR-005, 007, 008, 009, 013, 014, 045, 051, 052, 065 et 066, LLD.md, INFRASTRUCTURE_DEPLOYMENT.md, APPLICATION_DEPLOYMENT.md et PROJECT.md mis à jour.
- [x] Route de diagnostic retirée du code le 2026-12-15 (`pocDiagnostics.ts`, `azureStorageProbe.ts`, configuration `POC_DIAGNOSTICS`, six tests associés : 364 tests) ; dépendances Azure conservées pour V0.3.3.0 (décision du propriétaire). La Web App du POC exécute encore l'ancien paquet jusqu'à sa suppression.
- [x] Clôture, autorisée par le propriétaire le 2026-12-15 : espace Log Analytics supprimé définitivement, inscription d'application `sbx-fc-app-mps-001` supprimée (récupérable 30 jours dans Entra), groupe `sbx-poc-icm-amo-002` et toutes ses ressources supprimés ; absence vérifiée. Coût constaté avant suppression : environ 0,13 € HT (App Service 0,12 €), relevé partiel en raison du délai de facturation.
- [x] Lot validé par le propriétaire le 2026-12-15. V0.3.3.0 (Data Persistence) à démarrer sur accord explicite, plan soumis avant implémentation (Azurite à valider comme dépendance).

## Lot terminé : V0.3.2.0 — Backend Foundation
- [x] Plan et décisions validés par le propriétaire le 2026-12-14 : dépendances à versions exactes (express 5.3.0, helmet 8.3.1 plutôt que 9.0.0 publiée le 9 décembre, zod 4.6.7 ; @types/express 5.0.6, @types/node 24.19.5, supertest 7.3.2, @types/supertest 7.2.1), version 0.3.2.0, backend entièrement regroupé par Vite, OpenAPI générée depuis Zod.
- [x] 1496754 — version 0.3.2.0.
- [x] bb3eb4d — fondations : configuration validée (identité simulée refusée en production), identité Easy Auth et liste autorisée (401/403 tracé), erreurs RFC 9457, Helmet et politique de sécurité du contenu, CSRF (`Origin` et `x-monptisejour-request`), `no-store`, journaux JSON sans corps ni paramètres d'adresse, `/api/v1/health` et `/api/v1/me`, frontend servi avec retour sur `index.html`, OpenAPI versionnée, `dev:api`, test de démarrage du serveur compilé (inclus dans `npm run check`). Défaut corrigé pendant les tests : chemin journalisé raccourci par Express (relevé désormais à l'arrivée).
- [x] 3613e92 — redirection `/api` en développement (bundle du frontend identique) ; `test:browser:api` : contrôles navigateur sur le frontend servi par Express, violations de la politique de sécurité du contenu comptées comme erreurs (détection vérifiée par une sonde).
- [x] da6629e — paquet ZIP minimal (`npm run package`, Windows PowerShell 5.1 et 7) : sans `node_modules`, entrées en `/`, manifeste, démarrage réel du paquet extrait. Défaut corrigé : accents du manifeste altérés par PowerShell 5.1 (script en UTF-8 avec BOM).
- [x] Contrôles : `npm run quality` (355 tests dont 40 du backend, couverture du backend 100 %, serveur compilé démarré), `npm run test:browser` 54/54 et `npm run test:browser:api` 54/54 sans violation, `npm audit` et `--omit=dev` : 0, `npm run package` vérifié, `npm run dev:api` vérifié (santé et identité simulée).
- [x] Recette réussie selon le propriétaire (« c'est tout bon ») ; lot validé le 2026-12-14.
- [ ] POC Azure (V0.3.2.x) : plan, nomenclature des ressources et autorisation explicite du propriétaire avant toute action Azure.

## Lot terminé : V0.3.1.0 — restructuration npm Workspaces
- [x] Plan et décisions validés par le propriétaire le 2026-12-14 : version 0.3.1.0 portée par un manifeste (`version.json`), imports `@monptisejour/shared/<module>` sans compilation préalable, scripts navigateur et mesures dans `frontend/scripts/`, `pricingForm` dans `shared` et `colors` dans le frontend.
- [x] 72d25c4 — espace de travail npm, frontend déplacé dans `frontend/` (git mv), scripts navigateur adaptés (Vite et axe-core résolus par Node).
- [x] 3517565 — treize modules purs et neuf tests dans `shared/src/`, imports réécrits ; test des textes génériques (AUD-15) étendu à `shared/src` (même périmètre de 69 fichiers) ; aucune assertion modifiée.
- [x] bffb605 — pureté de `shared` (compilation sans DOM ni Node, `runtime.d.ts`, règles ESLint vérifiées par des sondes) ; paquet `backend/` vide ; `npm run typecheck` sur tous les paquets.
- [x] 5755626 — manifeste `version.json` (0.3.1.0), paquets npm en SemVer (0.3.1).
- [x] Contrôles : `npm ci` et `npm ls` (versions identiques à la référence), `npm audit` : 0 ; `npm run quality` (315 tests, couverture identique) à chaque commit ; bundles normal et démonstration identiques octet pour octet jusqu'au manifeste, puis seul le numéro de version change ; comparaison des styles : seul le numéro de version change (44 vues) ; `npm run test:browser` 54/54 (deux exécutions ; une première exécution sur poste chargé : 13 pages vierges au démarrage, sans erreur JavaScript).
- [x] Défaut npm constaté et contourné : chaque `npm install` retire du lockfile les 53 binaires de plateforme (esbuild, rollup), ce qui empêcherait l'installation (dont Linux) ; entrées réintégrées à l'identique, vérifiées par `npm ci` (QUALITE.md).
- [x] Écart : choix du mode de construction du backend reporté en 0.3.2.0 (`backend/` vide en 0.3.1.0).
- [x] Recette réussie selon le propriétaire (« tout semble bon ») ; lot validé le 2026-12-14. V0.3.2.0 autorisée, plan et dépendances soumis avant implémentation.

## Lot terminé : V0.3.0.0 — analyse et consolidation documentaire du backend
- [x] Documents d'architecture reçus (2026-12-14) et analysés (`docs/analysis/ANALYSE_0.3.0.md`).
- [x] Arbitrages AB01 à AB18 rendus par le propriétaire (2026-12-14) et intégrés : registre des ADR, documents d'architecture, de déploiement et d'exploitation, documents racine, roadmap fusionnée.
- [x] Nouvelles contradictions soumises : AB19 (références entre tables), AB20 (état système), AB21 (sauvegardes au format 7 de plus de 50 versements), AB22 (export manuel non chiffré).
- [x] Arbitrages AB19 à AB22 rendus par le propriétaire (2026-12-14) et intégrés ; ADR-067 et ADR-068 validées, ADR-069 ajoutée ; contrôle de concurrence de la configuration (ETag global de `CONFIG_VERSION`) validé.
- [x] Arbitrages renommés A1 à A22 → AB01 à AB22 ; rapports d'analyse déplacés dans `docs/analysis/` ; `BACKEND_ROADMAP.md` et `README-INTEGRATION.md` supprimés après vérification de la reprise de leur contenu.
- [x] Bilan du lot enregistré (`docs/analysis/ANALYSE_0.3.0.0.md`).
- [x] Lot validé par le propriétaire le 2026-12-14 ; commit documentaire et push. V0.2.9.7 validée le même jour : phase préparatoire close ; démarrage de V0.3.1.0 autorisé le 2026-12-14.

## Évolution V0.2.9.x — Tarification et revenus
Spécification : REVENUE_SPECIFICATION.md ; décisions A1 à A13 : PROJECT.md. Découpage ajusté par rapport à la spécification : exports livrés avec chaque section (au lieu d'un lot dédié). Révision du 7 décembre 2026 (décision C8, REVENUE_SPECIFICATION.md section 12) : taxe de séjour calculée et commission TTC avancées en V0.2.9.3, avant le menu Revenus, pour que les indicateurs s'appuient sur le modèle définitif ; Revenus et indicateurs décalés en V0.2.9.4 et V0.2.9.5 ; l'ancien lot V0.2.9.5 (taxe automatique) est absorbé par V0.2.9.3.

Critères communs à chaque lot : `npm run quality` (couverture ≥ 90 % par fichier, dont le moteur financier) ; `npm run test:browser` étendu aux nouvelles pages, audit axe-core sans violation ; comparaison des styles prouvant l'absence de changement des écrans existants ; compatibilité des sauvegardes (formats 1 à 7) ; recette du propriétaire avant le lot suivant.

- **0.2.9.0** — Format de données 3 (types, migration non destructive, validation conservant les nouveaux champs, limites) ; rubrique Paramètres « Tarification » (tarifs par défaut, commission et collecteur de taxe par défaut dans la configuration des plateformes ; règles de calcul de la taxe reportées en V0.2.9.5, décision du 6 décembre 2026) ; moteur de calcul pur en centimes (nuits semaine/week-end, remises, commission, répartition mensuelle au centime près) ; test de conversion aller-retour vers des entités compatibles Table Storage. Critère : exemple 497 € / 74,55 € / 422,45 € et séjour du 29 décembre au 3 janvier (3 + 2 nuits) exacts.
- **0.2.9.1** — Section Tarification du formulaire (maquette soumise avant implémentation) : deux modes, montants calculés/saisis, comportement sur changement de dates ou de plateforme, synthèse du séjour, instantané, taxe manuelle.
- **0.2.9.2** — Détail financier, page `/reservations/:id/pricing`, versements multiples (remboursements négatifs), statuts financiers, avertissement de suppression si versements.
- **0.2.9.3** — Taxe de séjour calculée (règles par année, plafond par personne et par nuit, exonérés), commission HT/TVA/TTC (taux TTC informatif), commission réelle TTC prioritaire avec théorique conservé ; format de données 6. Critères : cas réels Airbnb (201,54 €) et Booking (3,91 € ; 251,51 €) exacts ; tests complémentaires de la section 12.6 de la spécification.
- **0.2.9.4** — Menu Revenus (navigation desktop/mobile vérifiée), filtres année/plateforme, modes activité/encaissements, barres sur 12 mois, répartition par plateforme, totaux toutes années (réalisé/futur) ; export CSV, impression et partage comme les autres sections, sans données personnelles inutiles. Graphiques SVG sans nouvelle dépendance, accessibles et imprimables. Commissions comptées TTC ; taxe de séjour jamais comptée dans les revenus.
- **0.2.9.5** — Harmonisation des filtres (demande du propriétaire, hors spécification) : listes déroulantes Plateforme et Statut, légende du calendrier.
- **0.2.9.6** — Indicateurs (prix moyen par nuit, revenu net par séjour, RevPAR, occupation, commissions, revenus futurs), carte « Taux d'occupation » de la Synthèse, onglet Comparaison des plateformes (tableau avec total, y compris plateformes désactivées avec historique), comparaison avec l'année précédente (années complètes, prévisions comprises, « — » si vide, décision V4) ; export, impression et partage.
- **0.2.9.7** — Recette fonctionnelle complète, confidentialité (CONFIDENTIALITE.md), non-régression, mesures de performance avec données financières, validation.

## Lot terminé : V0.2.9.7 — recette finale de la tarification et des revenus
- [x] Plan validé par le propriétaire le 2026-12-07 : version 0.2.9.7 dès le début du lot ; défauts mineurs corrigés dans le lot, lot séparé s'ils dépassent une simple correction.
- [x] Non-régression : restauration de bout en bout d'une sauvegarde de chaque format 1 à 7 (`compatibility.test.ts` : migration, validation, calculs, revenus, réexportation sans perte) ; comparaison des styles : seul le numéro de version change sur les 44 vues.
- [x] Sécurité : `npm audit` et `npm audit --omit=dev` : 0 ; protection contre les formules vérifiée pour les noms de plateformes des CSV de revenus (test ajouté) ; limites d'import des données financières déjà testées.
- [x] Confidentialité : CONFIDENTIALITE.md mis à jour (contenu réel des exports vérifié, versements masqués mais conservés, risques financiers) ; AUD-06 reste ouvert.
- [x] Performances : `npm run perf` au format 7 avec suivi des versements et onglets des revenus ; poste instable, mesures alternées avec la référence (QUALITE.md) ; à refaire sur un poste au repos.
- [x] `npm run quality` (315 tests), `npm run test:browser` (54/54) réussis.
- [x] Aucun défaut fonctionnel trouvé par les contrôles automatiques.
- [x] Recette d'ensemble réussie selon le propriétaire (RECETTE.md, section V0.2.9.7).
- [x] Lot validé et phase V0.2.9.x clôturée par le propriétaire le 2026-12-14.

Points à confirmer hors code (décisions C2, C7 et C6) : assiette et taux de commission Booking, collecteur de la taxe Booking, assiette de commission des prestations complémentaires, règles de taxe de séjour 2027 à saisir chaque année.

## Lot terminé : V0.2.9.6 — indicateurs et comparaison des plateformes
- [x] Maquette et décisions I1 à I8 validées le 2026-12-07 (PROJECT.md).
- [x] cb7b51a — calculs purs (indicateurs de l'année, évolution vs année précédente, comparaison des plateformes) et exports.
- [x] 512f3b5 — cartes et rangée d'indicateurs avec évolutions, définitions, onglet Comparaison des plateformes.
- [x] `npm run quality` (302 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (53/53, axe-core sans violation), styles : seule la vue Synthèse des revenus change (42 vues identiques sur 44) ; `npm run perf` : Revenus 71 ms à 5 000 réservations, chargement 1,3 s (QUALITE.md).
- [x] Pendant la recette : réglage « Suivre les versements » demandé (décisions E1 à E3, PROJECT.md), ajouté au lot sans changer de version.
- [x] 0320954 — réglage désactivé par défaut, encaissements, statuts et versements masqués (données conservées) ; format de données 7 ; `npm run quality` (307 tests), `npm run test:browser` (54/54) ; styles : seules les vues détail, revenus et rubrique Tarification changent.
- [x] Recette navigateur réussie selon le propriétaire (indicateurs, comparaison des plateformes et réglage).
- [x] Lot validé par le propriétaire le 2026-12-07. V0.2.9.7 à démarrer sur accord.

## Lot terminé : V0.2.9.5 — harmonisation des filtres
- [x] Demande du propriétaire lors de la recette de V0.2.9.4 ; décisions H1 à H7 validées le 2026-12-07 (PROJECT.md), lot séparé : indicateurs décalés en V0.2.9.6, recette finale en V0.2.9.7.
- [x] 2c3300e — listes déroulantes Plateforme (commune) et Statut, légende du calendrier, filtres « Toutes » par défaut (corrige le masquage d'une plateforme ajoutée après le démarrage), ancien composant à cases supprimé.
- [x] `npm run quality` (291 tests), `npm run test:browser` (52/52, axe-core sans violation sur 17 pages) ; styles : seules les vues Calendrier (écran et impression) et Réservations changent, 36 vues identiques sur 44.
- [x] Recette navigateur réussie selon le propriétaire.
- [x] Lot validé par le propriétaire le 2026-12-07.

## Lot terminé : V0.2.9.4
- [x] Maquette et décisions R1 à R10 validées ; direction visuelle du propriétaire adaptée, décisions V1 à V7, option (a) : V0.2.9.4 puis V0.2.9.5 (2026-12-07, PROJECT.md).
- [x] 94867c5 — calculs purs (`revenue.ts`) et exports (`revenueExport.ts`), répartition nuit par nuit ; CSV : nombres négatifs non préfixés.
- [x] 74b0da6 — menu Revenus, onglets et adresses, filtres conservés, cartes, barres mensuelles, anneau, tableau mensuel, total toutes années, évolution annuelle, exports par section.
- [x] `npm run quality` (291 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (51/51, axe-core sans violation sur 17 pages), `npm run perf` (Revenus : 65 ms à 5 000 réservations ; voir QUALITE.md), styles identiques hors navigation sur les 40 vues existantes ; vues Revenus ajoutées à la capture des styles.
- [x] Recette navigateur réussie selon le propriétaire (« tout fonctionne bien »).
- [x] Lot validé par le propriétaire le 2026-12-07. Demande d'harmonisation des filtres (listes déroulantes au Calendrier et aux Réservations) analysée avant implémentation.

## Lot terminé : V0.2.9.3
- [x] Complément du propriétaire (réservations réelles Airbnb et Booking) analysé ; décisions C1 à C8 et précisions validées le 2026-12-07 (PROJECT.md, REVENUE_SPECIFICATION.md section 12) ; implémentation autorisée avant la recette de V0.2.9.2.
- [x] 3ec4b40 — moteur : commission HT/TVA/TTC, commission réelle TTC, taxe de séjour calculée exacte (BigInt), règles par année, exonérés ; format de données 6 ; Table Storage (règles en JSON) ; CSV du détail.
- [x] 056cc45 — interface : règles annuelles et taux TTC dans Paramètres → Tarification, taxe calculée et exonérés, commission réelle TTC et écart.
- [x] `npm run quality` (274 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (49/49, axe-core sans violation) ; styles : seuls le formulaire et la rubrique Tarification changent.
- [x] Recette navigateur réussie selon le propriétaire (RECETTE.md, sections V0.2.9.2 et V0.2.9.3) ; CSV du détail : colonnes HT et TVA vides lorsque la commission réelle TTC est saisie, comportement attendu (C3), colonnes supplémentaires non souhaitées.
- [x] Lots V0.2.9.2 et V0.2.9.3 validés par le propriétaire le 2026-12-07 ; maquette de V0.2.9.4 soumise avant implémentation.

## Lot terminé : V0.2.9.2
- [x] Maquette et décisions B1 à B8 validées par le propriétaire (2026-12-07, PROJECT.md).
- [x] 3483da4 — versements, statut financier (`paymentSummary`), montant réel de la TVA sur commission, format de données 5, entités de versement Table Storage.
- [x] 1602851 — page `/reservations/:id/pricing`, saisie des versements, détail en lecture seule (imprimé), avertissement de suppression.
- [x] ca5a69b — montants financiers dans le CSV du détail, exclus du partage.
- [x] `npm run quality` (253 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (47/47, axe-core sans violation sur 14 pages, la page dédiée et le détail tarifé) ; styles : seules les vues du détail et du formulaire changent.
- [x] Recette navigateur réussie selon le propriétaire (avec celle de V0.2.9.3).
- [x] Lot validé par le propriétaire le 2026-12-07.

## Lot terminé : V0.2.9.1
- [x] Maquette de la section Tarification validée par le propriétaire (2026-12-07), avec mode « Non renseignée », pré-remplissage des séjours passés avec mention, taux affichés sans zéros superflus.
- [x] 816bbc9 — règles du formulaire (`pricingForm.ts` : pré-remplissage, changements de dates ou de plateforme, réapplication des tarifs) et affichage des taux propres à chaque plateforme.
- [x] a00c8c6 — section Tarification du formulaire (`PricingPanel`) : trois modes, valeurs calculées ou saisies, synthèse, taxe manuelle, saisie invalide bloquante.
- [x] `npm run quality` (230 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (41/41, axe-core sans violation sur 14 pages) ; comparaison des styles : seules les 4 vues du formulaire changent, 36 vues identiques.
- [x] Première recette du propriétaire (2026-12-07) : trois remarques, recommandations validées (décision A14 dans PROJECT.md).
- [x] Corrections : TVA sur la commission (format de données 4, migration non destructive, taux par plateforme, arrondi au centime) ; section Tarification en lecture seule dans le détail ; logo du bandeau vers l'Accueil. `npm run quality` (239 tests), `npm run test:browser` (43/43).
- [x] Nouvelle recette navigateur réussie selon le propriétaire (RECETTE.md, section V0.2.9.1).
- [x] Lot validé par le propriétaire le 2026-12-07.

## Lot terminé : V0.2.9.0
- [x] 3f6f0b8 — documents de référence (périmètre, décisions A1 à A13, découpage V0.2.9.x).
- [x] 8d024e6 — moteur financier pur en centimes (`money.ts`, `finance.ts`) : exemple 497 € / 74,55 € / 422,45 € et séjour du 29 décembre au 3 janvier (3 + 2 nuits) exacts, répartition mensuelle sans perte de centime.
- [x] dde85e1 — format de données 3 (migration non destructive, validation conservant la tarification, limites) et modèle Azure Table Storage testé (`tableStorageModel.ts`) ; constat : logo → Blob Storage.
- [x] e8cb956 — rubrique « Tarification » (tarifs, commission et collecteur de taxe par plateforme ; règles de calcul de la taxe en V0.2.9.5).
- [x] `npm run quality` (221 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (38/38, axe-core sans violation sur 14 pages) ; écrans existants inchangés (comparaison des styles).
- [x] Recette navigateur réussie selon le propriétaire.
- [x] Lot validé par le propriétaire le 2026-12-07 ; maquette de la section Tarification du formulaire soumise avant V0.2.9.1.

## Lot terminé : V0.2.8.6
- [x] Constats confirmés : 100 assertions historiques hors Vitest justifiant un repli global ; pas de couverture mesurée ni de test des parcours paramètres, restauration, suppression, deux onglets ; situation actuelle quadratique (166 ms à 5 000 réservations) ; aucune mesure navigateur.
- [x] Décisions du propriétaire : migration puis suppression des scripts et du repli global ; @vitest/coverage-v8 (90 % par fichier) ; tests navigateur maison plutôt que jsdom/React Testing Library ; axe-core avec exception documentée ; optimisation de la seule situation actuelle ; version 0.2.8.6.
- [x] fa4b04b — 100 assertions migrées fidèlement (`src/historical/`, nombre d'appels assert identique par fichier), scripts et repli global supprimés.
- [x] 8f2818d — couverture ≥ 90 % par fichier ; axe-core sur 13 pages (4 défauts corrigés : libellés de l'horloge de démonstration, contraste des jours hors du mois, nom accessible des bandes, niveaux de titres du formulaire) ; parcours paramètres, plateformes, suppression, restauration, deux onglets.
- [x] aabb3e1 — `npm run perf` ; situation actuelle 166 ms → 4,2 ms (équivalence vérifiée sur 6 000 cas) ; mesures navigateur documentées.
- [x] `npm ci` depuis le lockfile, `npm run quality`, `npm run test:browser` (37/37), `npm audit` : réussis.
- [x] Recette navigateur desktop/mobile réussie selon le propriétaire.
- [x] Lot et sortie de stabilisation validés par le propriétaire le 2026-12-06.

## Lot terminé : V0.2.8.5
- [x] Constats confirmés : horloge figée au 3 décembre 2026 18:30, durées calculées dans le fuseau de l'appareil ; 5 réservations fictives chargées sur une installation vide et à la réinitialisation ; données personnelles en clair (stockage, copies, sauvegardes, exports), sans authentification ni conservation limitée.
- [x] Décisions du propriétaire : démonstration choisie au lancement ; fuseau Europe/Paris fixé dans le code ; paramètres initiaux conservés pour une installation vide ; mention dans la rubrique Sauvegarde ; version 0.2.8.5.
- [x] 6254ba2 — horloge et fuseau de l'hébergement, durées réelles aux changements d'heure (AUD-04).
- [x] d4af6d3 — modes normal et démonstration, installation vide, stockage de démonstration distinct (AUD-04, AUD-05).
- [x] 7ba04fb, 3df695a — CONFIDENTIALITE.md et mention dans la rubrique Sauvegarde (préparation AUD-06). Incident : 7ba04fb publié alors que `format:check` échouait (code de sortie mal vérifié) ; corrigé par 3df695a (mise en forme seule).
- [x] `npm run quality` et `npm run test:browser` réussis ; état final : 100 assertions historiques, 116 tests Vitest, 31 contrôles navigateur (builds normal et démonstration).
- [x] Recette navigateur desktop/mobile réussie selon le propriétaire. Décisions de confidentialité enregistrées (CONFIDENTIALITE.md, section 6) : conservation 24 mois puis anonymisation, notes sans restriction, Azure France Central ; accès aux données à décider.
- [x] Lot validé par le propriétaire le 2026-12-06.

## Lot terminé : V0.2.8.4
- [x] Constats confirmés : « gîte » ×9, « lit bébé », « deux nuits minimum » écrits en dur, code de plateformes propre au gîte ; CSV et impression du détail toujours avec référence et notes ; CSS de 2 304 lignes, 17 classes mortes, 40 sélecteurs dupliqués ; contraste Airbnb 3,05:1 et Terracotta 3,94:1, sélecteur de dates sans flèches.
- [x] Décisions du propriétaire : « l'hébergement » ; Terracotta ajusté et avertissement de contraste. Après essai : référence et notes toujours incluses dans les exports (case retirée), texte blanc sur toutes les bandes du calendrier (contraste Airbnb 3,05:1 accepté) ; CSS complet (code mort, doublons, découpage) ; tests navigateur ajoutés au dépôt ; version 0.2.8.4.
- [x] fac3383 — tests navigateur sans dépendance (`npm run test:browser`, `styles:capture`, `styles:compare`).
- [x] 4d2c847 — textes génériques et durée minimale dynamique (AUD-15).
- [x] 86ac19b — confidentialité homogène des exports (AUD-17).
- [x] 35aef41 — contrastes et sélecteur de dates au clavier (AUD-22).
- [x] f9c911e — CSS nettoyé et découpé en 24 fichiers, rendu identique sur 38 vues (AUD-20).
- [x] `npm run quality` et `npm run test:browser` réussis à chaque commit ; état final après les décisions du propriétaire : 100 assertions historiques, 110 tests Vitest, 27 contrôles navigateur.
- [x] Décisions du propriétaire après essai : référence et notes toujours incluses dans les exports (case retirée) ; texte blanc sur toutes les bandes du calendrier ; fonction de couleur de texte automatique retirée ; test navigateur adapté (27 contrôles) ; nettoyage du profil temporaire du navigateur fiabilisé.
- [x] Recette navigateur desktop/mobile réussie selon le propriétaire, après ses deux décisions (fcab0ab).
- [x] Lot validé par le propriétaire le 2026-12-06.

## Lot terminé : V0.2.8.3
- [x] Constats confirmés : React Router déclaré mais inutilisé, navigation par état (Précédent quitte l'application, pas de lien direct, rechargement vers l'Accueil) ; paramètres non protégés lors d'un changement de page ou d'une fermeture, Précédent jamais intercepté.
- [x] Décisions du propriétaire : adresses propres (réécriture vers index.html côté hébergement), **adresses en anglais** comme proposé par la section 0.2.8.3 ci-dessous, adresse inconnue redirigée vers l'Accueil, filtres conservés en mémoire (pas dans l'adresse), version 0.2.8.3.
- [x] 94c062e — routeur de données, adresses, retour contextuel et protection commune `useUnsavedChangesGuard` (AUD-11, AUD-21). Adresses et protection livrées ensemble pour ne jamais retirer la protection existante du formulaire.
- [x] Rendu HTML des 15 adresses identique aux écrans précédents ; adresses profondes servies par `vite preview`.
- [x] `npm run quality` réussi ; état final : 100 assertions historiques, 98 tests Vitest, build.
- [x] Anomalie bloquante signalée en recette (2026-12-06) : « destroy is not a function » à chaque clic. Cause : effet `useEffect(() => window.scrollTo(0, 0))` renvoyant la Promise de `scrollTo` (navigateurs récents), appelée par React comme nettoyage. Correction : effets à corps entre accolades et règle ESLint dédiée. Reproduite puis vérifiée par un test de fumée Chrome headless (21 contrôles, aucune erreur JavaScript), conservé hors dépôt.
- [x] Recette navigateur desktop/mobile réussie selon le propriétaire après correction du plantage ; exemples d’adresses inconnues passés en anglais (`/unknown`, 93e33e0).
- [x] Lot validé par le propriétaire le 2026-12-06.

## Lot terminé : V0.2.8.2
- [x] Constats confirmés : écriture de la liste complète depuis un onglet obsolète (perte de données), `main.tsx` 535 lignes et `SettingsPage.tsx` 486 lignes, variable globale `settings` lue par 9 fichiers en parallèle de l'état React, accès au stockage sans interface.
- [x] Décisions du propriétaire : paramètres obligatoires pour TypeScript avec repli global réservé aux scripts historiques ; mise à jour automatique sans saisie en cours, sinon bandeau et refus à l'enregistrement ; conflit sur l'ensemble des données ; nouveaux dossiers sans déplacer les modules existants ; version 0.2.8.2.
- [x] 4c4b420 — interface Repository et dépôt LocalStorage (AUD-10).
- [x] ebc5f81 — révision, refus des écritures obsolètes, synchronisation entre onglets (AUD-02).
- [x] 484fdaf — contexte React et paramètres explicites, règle ESLint (AUD-09).
- [x] dd4a167 — découpage en pages, hook de données et rubriques (AUD-08) ; rendu HTML des 14 vues identique avant/après.
- [x] `npm run quality` réussi à chaque commit ; état final : 100 assertions historiques, 93 tests Vitest, build.
- [x] Recette navigateur complète et scénarios deux onglets réussis selon le propriétaire (RECETTE.md, section V0.2.8.2).
- [x] Lot validé par le propriétaire le 2026-12-05.

## Lot terminé : V0.2.8.1
- [x] Constats reproduits sur le code : 6 imports incohérents acceptés, exceptions sur éléments null, blocage des modifications historiques, absence de récupération, schemaVersion 1 figé, identifiants `Date.now()`, textes et collections sans limite. Défaut supplémentaire : `crypto.randomUUID` absent en HTTP local (smartphone).
- [x] Décisions du propriétaire : conversion déterministe des identifiants numériques en texte, UUID pour les nouveaux ; invariants techniques bloquants, règles métier en avertissement (y compris nom vide et absence d'adulte) ; limites proposées ; version 0.2.8.1.
- [x] 32b8d3d — générateur d'identifiants compatible HTTP non sécurisé.
- [x] 6cbfa98 — migrations de format 0 → 1 → 2 et identifiants textuels (AUD-12, AUD-13).
- [x] 84c3639 — validation sans exception, avertissements métier, nettoyage, limites et `maxLength` (AUD-01, AUD-16).
- [x] cd5d7e0 — modification des réservations existantes (AUD-14).
- [x] d6bbf74 — écran de récupération (AUD-03).
- [x] `npm run quality` réussi à chaque commit ; état final : 100 assertions historiques, 80 tests Vitest, build.
- [x] Recette navigateur desktop/mobile réussie selon le propriétaire (RECETTE.md, section V0.2.8.1), dont smartphone en HTTP local et écran de récupération.
- [x] Lot validé par le propriétaire le 2026-12-05.

## Lot terminé : V0.2.8.0
- [x] Configuration Prettier, ESLint et scripts qualité ajoutés dans l'archive.
- [x] Versions Node/npm déclarées et documentation qualité ajoutée.
- [x] `npm install` réussi sur le poste du propriétaire (219 paquets ajoutés).
- [x] `package-lock.json` présent et versionné depuis le premier commit (cbefeb2) ; `npm ci` cohérent.
- [x] `npm audit` : 7 vulnérabilités modérées, toutes en développement, via `minimatch` ← `@typescript-eslint/*` ≤ 8.72.2. `npm audit --omit=dev` : 0.
- [x] ESLint : toute la série 9.x est non supportée. Migration testée puis appliquée : eslint 10.16.0, @eslint/js 10.0.1, typescript-eslint 8.74.0, eslint-plugin-react-hooks 7.1.1 ; configuration inchangée.
- [x] Corrections ciblées : import inutilisé `renameSync` (scripts/test-domain.cjs), `.gitattributes` LF ; `npm run format` appliqué sur 32 fichiers.
- [x] `npm ci`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run check`, `npm run quality` réussis ; `npm audit` : 0 vulnérabilité. Bundle comparé avant/après formatage : aucune différence de logique (voir QUALITE.md).
- [x] Recette navigateur par le propriétaire : fonctionnement conforme, restauration vérifiée ; textes de restauration précisés.
- [x] Commits par le propriétaire : 3c22bcc (outillage, `.gitattributes`, documentation) et a350d93 (formatage Prettier, import inutilisé, textes de restauration), poussés sur origin/main. Lot validé par le propriétaire.

## Lots suivants et critères spécifiques
### 0.2.8.1 — Intégrité
Validation des sauvegardes et limites, récupération, migrations et UUID. Tester les anciennes sauvegardes, données invalides, doublons, références et réservations historiques. Aucune perte de données.
### 0.2.8.2 — Architecture
Découpage progressif des pages et composants, paramètres explicites, Repository local, contrôle de concurrence. Architecture cible indicative : app/, pages/, components/, features/, domain/, repositories/, infrastructure/, hooks/, utils/, styles/, tests/. Ne pas multiplier les abstractions sans besoin. Tester deux onglets et les conflits.
### 0.2.8.3 — Navigation
React Router et protection générique des formulaires. Routes proposées : /, /calendar, /reservations, /reservations/new, /reservations/:id, /reservations/:id/edit, /settings et sous-routes. Tester liens directs, historique, retour, filtres et modifications non enregistrées.
### 0.2.8.4 — Interface
CSS organisé sans refonte, nettoyage des styles inutilisés, textes génériques, contrastes et accessibilité, confidentialité des exports. Recette desktop/mobile et clavier.
### 0.2.8.5 — Usage réel
Horloge réelle et simulée isolées, fuseau explicite, installation vide, exigences de confidentialité. Ne pas assimiler ce lot à une autorisation de mise en production avec données réelles.
### 0.2.8.6 — Validation
Consolider tests unitaires dans Vitest, tests composants/intégration et E2E. React Testing Library, jsdom, Playwright, axe-core et Zod sont des propositions à évaluer, pas des dépendances obligatoires déjà approuvées. Mesurer performances avant optimisation. Objectif proposé : 90 % de couverture des modules métier/validation, pas un objectif global artificiel.

## Critères de sortie de la stabilisation
Bilan au 6 décembre 2026 (V0.2.8.6) :
- [x] Build TypeScript/Vite, ESLint et Prettier conformes : `npm run quality` réussi.
- [x] Installation reproductible (`npm ci` depuis le lockfile) et 0 vulnérabilité (`npm audit`, dont production). Risques restants documentés ci-dessous et dans TECHNICAL_AUDIT.md.
- [x] Tests de non-régression réussis : 192 tests Vitest, dont les 100 assertions historiques migrées à l'identique ; 37 contrôles navigateur.
- [x] Sauvegardes, migrations, récupération et conflits locaux testés (Vitest et navigateur, dont un conflit réel entre deux onglets).
- [x] Règles métier indépendantes de React et de LocalStorage (paramètres explicites, aucun état global) ; Repository opérationnel.
- [x] Navigation et formulaires protégés ; recettes desktop/mobile, clavier, thèmes et calendrier validées lot par lot (V0.2.8.3 et V0.2.8.4), à confirmer pour V0.2.8.6.
- [x] Documentation à jour, pas de régression significative, validation propriétaire de V0.2.8.6 et de la sortie de stabilisation (2026-12-06).

Risques et limites restants, acceptés ou reportés : AUD-06 (données en clair, sans authentification) jusqu'au backend ; contraste du texte des bandes Airbnb (3,05:1) accepté ; rendu de milliers de lignes (Accueil et liste à 5 000 réservations ≈ 1,5 s, décision d'interface à prendre si le volume le justifie ; ≈ 50 ms à 100 réservations) ; fenêtre de course de quelques millisecondes entre onglets (contrôle définitif au backend) ; zones tactiles du calendrier entre 24 et 44 px ; avertissement de build React Router ; décision restante sur les personnes ayant accès aux données.

## Après stabilisation
Le tableau indicatif d'origine (0.3.x backend, 0.4.x intégration et « migration », 0.9.x préproduction, 1.0.0 production) est remplacé par la section « Phase backend — 0.3.0.0 à 1.0.0.0 » ci-dessus. Le 14 décembre 2026, il a été modifié sur trois points : aucune migration automatique des données locales (greenfield, AB05), versions à quatre segments (1.0.0.0, AB14) et application strictement mono-hébergement. Après 1.0.0.0 : retour d'expérience aux Chambres des Secrets ; nouvelles fonctionnalités et commercialisation éventuelle à décider.

## Journal de suivi
| Date | Événement | Résultat / suite |
|---|---|---|
| 2026-12-05 | Gel fonctionnel et audit acceptés | 25 constats, sept lots de stabilisation |
| 2026-12-05 | Livraison 0.2.8.0 et installation locale | 7 vulnérabilités modérées, ESLint obsolète ; contrôles restants |
| 2026-12-05 | Dépôt Git créé, transfert documentaire vers Codex | Reprendre le lot courant, ne pas commencer le suivant |
| 2026-12-05 | Finalisation technique 0.2.8.0 | ESLint 10, 0 vulnérabilité, Prettier appliqué, lint/typecheck/100 assertions/6 Vitest/build réussis ; recette navigateur et validation propriétaire en attente |
| 2026-12-05 | Recette restauration | Restauration conforme ; téléchargement automatique de la sauvegarde de sécurité non expliqué : textes de la rubrique et du message de confirmation précisés (correction mineure validée par le propriétaire). Réservation obsolète constatée probablement via un second onglet (AUD-02, 0.2.8.2) |
| 2026-12-05 | Validation 0.2.8.0 | Commits 3c22bcc et a350d93 poussés (historique distant réécrit avec `--force-with-lease`, contenu identique au commit unique a60aa28 remplacé). AUD-07, 18, 19 clos. V0.2.8.1 à démarrer sur accord |
| 2026-12-05 | Réalisation 0.2.8.1 | Six commits poussés, version 0.2.8.1. 100 assertions historiques, 80 tests Vitest, build réussis. Recette navigateur et validation propriétaire en attente |
| 2026-12-05 | Validation 0.2.8.1 | Recette navigateur conforme selon le propriétaire. AUD-01, 03, 12, 13, 14, 16 clos. V0.2.8.2 à démarrer sur accord |
| 2026-12-05 | Réalisation 0.2.8.2 | Cinq commits poussés, version 0.2.8.2. 100 assertions historiques, 93 tests Vitest, build réussis. Recette navigateur et validation propriétaire en attente |
| 2026-12-05 | Validation 0.2.8.2 | Recette navigateur et scénarios deux onglets conformes selon le propriétaire. AUD-02, 08, 09, 10 clos. V0.2.8.3 à démarrer sur accord |
| 2026-12-05 | Réalisation 0.2.8.3 | Deux commits poussés, version 0.2.8.3. 100 assertions historiques, 98 tests Vitest, build réussis. Recette navigateur et validation propriétaire en attente |
| 2026-12-06 | Recette et validation 0.2.8.3 | Plantage « destroy is not a function » corrigé (c0fa607) et vérifié par test Chrome headless ; recette conforme selon le propriétaire. AUD-11, 21 clos. V0.2.8.4 à démarrer sur accord |
| 2026-12-06 | Réalisation 0.2.8.4 | Six commits poussés, version 0.2.8.4. 100 assertions historiques, 111 tests Vitest, 28 contrôles navigateur, build réussis. Recette et validation propriétaire en attente |
| 2026-12-06 | Validation 0.2.8.4 | Décisions du propriétaire appliquées (fcab0ab) ; recette conforme. AUD-15, 17, 20, 22 clos. V0.2.8.5 lancé |
| 2026-12-06 | Réalisation 0.2.8.5 | Cinq commits poussés, version 0.2.8.5. 100 assertions historiques, 116 tests Vitest, 31 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-06 | Validation 0.2.8.5 | Recette conforme selon le propriétaire ; décisions de confidentialité enregistrées. AUD-04, 05 clos ; AUD-06 préparé, ouvert jusqu’au backend. V0.2.8.6 à démarrer sur accord |
| 2026-12-06 | Réalisation 0.2.8.6 | Quatre commits poussés, version 0.2.8.6. 192 tests Vitest (dont 100 historiques), couverture ≥ 90 % par fichier, 37 contrôles navigateur, axe-core sans violation, 0 vulnérabilité. Incident : `npm ci` interrompu (EPERM) par le serveur de développement en cours, relancé après son arrêt ; précaution ajoutée dans QUALITE.md. Recette et validation propriétaire en attente |
| 2026-12-06 | Validation 0.2.8.6 et sortie de stabilisation | Recette conforme selon le propriétaire. AUD-23, 24, 25 clos ; 24 constats clos sur 25, AUD-06 ouvert jusqu’au backend. Phase 0.3.x non démarrée : nouvelles instructions attendues |
| 2026-12-06 | Extension du périmètre : tarification et revenus | REVENUE_SPECIFICATION.md analysée ; décisions A1 à A13 validées (A8 : pas de statut annulée) ; découpage V0.2.9.0 à V0.2.9.6 validé ; documents de référence mis à jour avant V0.2.9.0 |
| 2026-12-06 | Réalisation 0.2.9.0 | Quatre commits poussés, version 0.2.9.0. 221 tests, 38 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-07 | Validation 0.2.9.0 | Recette conforme selon le propriétaire. Maquette V0.2.9.1 soumise avant implémentation |
| 2026-12-07 | Réalisation 0.2.9.1 | Maquette validée ; trois commits poussés, version 0.2.9.1. 230 tests, 41 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-07 | Recette 0.2.9.1 | Remarques : TVA sur commission, tarification dans le détail, logo vers l'Accueil ; recommandations validées (A14) et corrigées (format de données 4). 239 tests, 43 contrôles navigateur. Nouvelle recette en attente |
| 2026-12-07 | Validation 0.2.9.1 | Recette conforme selon le propriétaire. V0.2.9.2 à démarrer sur accord |
| 2026-12-07 | Réalisation 0.2.9.2 | Décisions B1 à B8 validées ; quatre commits poussés, version 0.2.9.2. 253 tests, 47 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-07 | Complément réservations réelles | Décisions C1 à C8 validées, découpage révisé (taxe calculée en V0.2.9.3, Revenus en V0.2.9.4) ; implémentation de V0.2.9.3 autorisée avant la recette de V0.2.9.2 |
| 2026-12-07 | Réalisation 0.2.9.3 | Trois commits poussés, version 0.2.9.3, format de données 6. 274 tests, 49 contrôles navigateur. Recettes V0.2.9.2 et V0.2.9.3 en attente |
| 2026-12-07 | Validation 0.2.9.2 et 0.2.9.3 | Recettes conformes selon le propriétaire. Maquette V0.2.9.4 (menu Revenus) soumise avant implémentation |
| 2026-12-07 | Réalisation 0.2.9.4 | Décisions R1 à R10 et V1 à V7 (option a) ; trois commits poussés, version 0.2.9.4. 291 tests, 51 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-07 | Validation 0.2.9.4 | Recette conforme selon le propriétaire. Demande : filtres en listes déroulantes au Calendrier et aux Réservations, comme dans Revenus ; proposition soumise |
| 2026-12-07 | Réalisation 0.2.9.5 | Décisions H1 à H7 ; lot séparé (indicateurs en V0.2.9.6, recette finale en V0.2.9.7) ; deux commits poussés, version 0.2.9.5. 291 tests, 52 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-07 | Validation 0.2.9.5 | Recette conforme selon le propriétaire. V0.2.9.6 (indicateurs) à démarrer sur accord, maquette soumise avant implémentation |
| 2026-12-07 | Réalisation 0.2.9.6 | Décisions I1 à I8 ; trois commits poussés, version 0.2.9.6. 302 tests, 53 contrôles navigateur ; performances revenues au niveau de V0.2.8.6 (écart de V0.2.9.4 dû à l’environnement de mesure). Recette et validation propriétaire en attente |
| 2026-12-07 | Suivi des versements facultatif | Question du propriétaire sur les versements ; réglage « Suivre les versements » (E1 à E3), désactivé par défaut, format de données 7, ajouté à V0.2.9.6. 307 tests, 54 contrôles navigateur |
| 2026-12-07 | Validation 0.2.9.6 | Recette conforme selon le propriétaire (« tout semble bon »). V0.2.9.7 (recette finale) à démarrer sur accord |
| 2026-12-07 | Réalisation 0.2.9.7 | Plan accepté ; version 0.2.9.7. Restauration des formats 1 à 7 et sécurité des CSV testées, confidentialité revue, performances mesurées (poste instable). 315 tests, 54 contrôles navigateur, 0 vulnérabilité. Recette et validation propriétaire en attente |
| 2026-12-14 | Architecture cible du backend | Documents reçus (`docs/`), analyse soumise (`docs/analysis/ANALYSE_0.3.0.md`) |
| 2026-12-14 | Arbitrages AB01 à AB18 et lot 0.3.0.0 | Décisions intégrées à la documentation (ADR, architecture, roadmap fusionnée) ; AB19 à AB22 soumis. Aucun code, aucune dépendance, aucune version ni ressource Azure modifiés ; aucun commit. Validation du propriétaire en attente ; 0.3.1.0 à démarrer sur accord explicite, après la recette de 0.2.9.7 |
| 2026-12-14 | Arbitrages AB19 à AB22 et finalisation documentaire | Suppression logique (ADR-067), entité `SYSTEM` (ADR-068), borne de 50 versements propre au backend et refus d'import (AB21), export non chiffré avec avertissement (ADR-069) ; contrôle de concurrence validé ; arbitrages renommés AB ; `docs/analysis/` créé ; deux notes temporaires supprimées. Aucun code, aucune dépendance, aucune version ni ressource Azure modifiés ; aucun commit. Clôture soumise à la validation du propriétaire et à la recette de V0.2.9.7 |
| 2026-12-14 | Validation 0.3.0.0 | Lot documentaire validé par le propriétaire ; commits et push. V0.2.9.7 en attente de recette ; V0.3.1.0 à démarrer sur accord explicite |
| 2026-12-14 | Validation 0.2.9.7 et clôture de V0.2.9.x | Recette conforme selon le propriétaire ; phase tarification et revenus close. Démarrage de V0.3.1.0 (npm Workspaces) autorisé : plan soumis avant toute modification |
| 2026-12-14 | Réalisation 0.3.1.0 | Plan validé ; cinq commits poussés, version 0.3.1.0 (manifeste). npm Workspaces (`frontend`, `shared`, `backend` vide), pureté de `shared` imposée ; 315 tests, 54 contrôles navigateur, bundle identique hors version, 0 vulnérabilité ; défaut du lockfile npm contourné et documenté. Recette et validation propriétaire en attente |
| 2026-12-14 | Validation 0.3.1.0 | Recette conforme selon le propriétaire. V0.3.2.0 (Backend Foundation) autorisée : plan et dépendances soumis avant implémentation |
| 2026-12-14 | Réalisation 0.3.2.0 | Plan et dépendances validés ; cinq commits poussés, version 0.3.2.0. Backend Express local et sécurisé, sans persistance ; 355 tests (couverture du backend 100 %), 54 contrôles navigateur via `vite preview` et via Express, paquet ZIP vérifié, 0 vulnérabilité. Recette et validation propriétaire en attente ; POC Azure sur autorisation explicite |
| 2026-12-14 | Validation 0.3.2.0 | Recette conforme selon le propriétaire. POC Azure (0.3.2.x) : plan soumis avant toute action Azure |
| 2026-12-14 | Réalisation du POC Azure (0.3.2.x) | Phases 1 à 6 autorisées une à une ; quotas App Service et région de sauvegarde contournés ; défaut de télémétrie corrigé (c391aa9) ; compte rendu `docs/analysis/POC_0.3.2.x.md` |
| 2026-12-15 | Décisions issues du POC et clôture | Easy Auth en « anonyme autorisé » (0.4.1.0), France South à vérifier (repli North Europe), Azure CLI autorisée, compte de service de déploiement ; ADR mises à jour ; route de diagnostic retirée ; ressources, groupe et inscription d'application supprimés |
| 2026-12-15 | Validation 0.3.2.x | POC Azure validé par le propriétaire. V0.3.3.0 (Data Persistence) à démarrer sur accord explicite, plan soumis avant implémentation |
| 2026-12-15 | Réalisation 0.3.3.0 | Plan et décisions D1 à D6 validés ; Azurite ajouté (exception documentée, télémétrie désactivée) ; persistance de la configuration, contrôle de concurrence, suppression logique, test à deux processus ; 433 tests. Incident : 6f1e01f publié malgré un contrôle en échec, corrigé par 7dec055. Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.3.3.0 | Recette conforme selon le propriétaire. V0.3.4.0 (Reservation Management) : plan soumis avant implémentation |
| 2026-12-17 | Réalisation 0.3.4.0 | Plan et décisions validés ; six commits, version 0.3.4.0. Gestion des réservations côté serveur, suppression conditionnelle contournant une limite du SDK Azure, concurrence vérifiée entre deux processus ; 490 tests. Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.3.4.0 | Recette conforme selon le propriétaire (« tout est validé »). V0.3.5.0 (Revenues & Assets) : plan soumis avant implémentation |
| 2026-12-17 | Réalisation 0.3.5.0 | Plan et décisions validés ; trois commits, version 0.3.5.0. Revenus servis par l'API en parité exacte avec `shared`, logo dans Blob Storage ; 519 tests. Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.3.5.0 | Recette conforme selon le propriétaire (« tout est bon »). V0.3.6.0 (Backup, Observability & Privacy) : plan soumis avant implémentation |
| 2026-12-17 | Réalisation 0.3.6.0 | Plan et décisions D1 à D7 validés ; cinq commits, version 0.3.6.0. Sauvegardes, restauration et import sous maintenance avec reprise, anonymisation à 24 mois et anticipée, option d'ingestion par Entra ; 575 tests. Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.3.6.0 | Recette conforme selon le propriétaire (« tout semble correct ») ; fin du backend local. V0.4.1.0 (client API et gestion des conflits) : plan soumis avant implémentation |
| 2026-12-17 | Réalisation 0.4.1.0 | Plan et décisions D1 à D6 validés ; cinq commits, version 0.4.1.0. Client API, couche de données asynchrone, bandeaux du serveur en mode `api`, redirection vers la connexion, `dev:full` ; 590 tests, 54 + 54 + 14 contrôles navigateur, styles identiques en mode local. Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.4.1.0 | Recette conforme selon le propriétaire (« tout semble fonctionnel »). V0.4.2.0 (intégration des paramètres) : plan soumis avant implémentation |
| 2026-12-17 | Réalisation 0.4.2.0 | Plan et décisions D1 à D8 validés ; quatre commits, version 0.4.2.0. Paramètres enregistrés sur le serveur en mode `api` (rubriques, logo, Tarification atomique), modifications par une autre session, rejeu après reconnexion ; 613 tests, 54 + 54 + 29 contrôles navigateur, styles identiques en mode local. Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.4.2.0 | Défaut de recette corrigé (logo copié dans le stockage du navigateur, quota dépassé ; bffad17) ; recette conforme selon le propriétaire (« tout semble correct »). V0.4.3.0 (intégration des réservations et du calendrier) : plan soumis avant implémentation |
| 2026-12-17 | Réalisation 0.4.3.0 | Plan et décisions D1 à D8 validés ; cinq commits, version 0.4.3.0. Réservations et calendrier sur le serveur en mode `api`, aucune donnée métier dans le navigateur, modifications faites ailleurs repérées par le compteur du planning, 50 versements au plus à la saisie ; 628 tests, 54 + 54 + 45 contrôles navigateur, styles identiques en mode local. Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.4.3.0 | Recette conforme selon le propriétaire (« tout semble correct »). V0.4.4.0 (intégration du tableau de bord et des revenus) : plan soumis avant implémentation |
| 2026-12-17 | Réalisation 0.4.4.0 | Plan et décisions D1 à D7 validés ; quatre commits, version 0.4.4.0. Revenus lus sur le serveur en mode `api`, réponses construites dans `shared` (mêmes chiffres par construction), Accueil inchangé (écart signalé) ; 636 tests, 54 + 54 + 54 contrôles navigateur, styles identiques en mode local. Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.4.4.0 | Recette conforme selon le propriétaire (« tout semble correct »). V0.4.5.0 (intégration des sauvegardes) : plan soumis avant implémentation |
| 2026-12-17 | Contrôle des builds | Garde-fou contre les modules compilés en double accepté par le propriétaire et ajouté (`npm run bundles`, inclus dans `check` et `package`) |
| 2026-12-17 | Réalisation 0.4.5.0 | Plan et décisions D1 à D8 validés ; quatre commits, version 0.4.5.0. Sauvegardes du serveur dans l'interface (liste, sauvegarde manuelle, téléchargement, restauration, import des formats 1 à 7), avertissement AB22 avant tout téléchargement ; 642 tests, 55 + 55 + 59 contrôles navigateur, styles identiques en mode local. Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.4.5.0 | Recette conforme selon le propriétaire (« tout semble correct »). V0.4.6.0 (tests et suppression du LocalStorage métier) : plan soumis avant implémentation |
| 2026-12-17 | Réalisation 0.4.6.0 | Plan et décisions D1 à D9 validés ; version 0.4.6.0. Un seul mode de données (le serveur), démonstration servie par le serveur avec heure simulée, stockage métier du navigateur retiré, purge des anciennes données, une seule suite de tests navigateur contre le serveur, limite unique de 50 versements ; 52 + 63 contrôles navigateur. Cause réelle des échecs intermittents de Vitest établie (casse du lecteur). Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.4.6.0 | Recette conforme selon le propriétaire (« Tout semble ok ») ; fin de l'intégration du frontend. Question sur le choix de l'heure de démonstration ; 0.9.x : plan soumis avant tout travail |
| 2026-12-17 | Réalisation 0.4.6.1 | Option (b) et décisions D1 à D5 validées ; heure de démonstration réglable sur l'Accueil, déplaçant l'heure du serveur (`/demo/clock`, absent hors démonstration) ; 632 tests, 53 + 63 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-17 | Validation 0.4.6.1 | Recette conforme selon le propriétaire (« je valide le tout »). Phase 0.9.x : plan soumis avant tout travail |
| 2026-12-21 | Passage en 1.0.0.0 | Mise en production actée par le propriétaire ; prérequis restants reclassés en actions à suivre (AUD-06 ouvert, alertes, secret, revue des coûts le 18 janvier 2027) ; version 1.0.0.0 ; déploiement et tag `v1.0.0.0` |
| 2026-12-21 | Validation de V0.9.3.0 | Recette sur Azure réussie selon le propriétaire ; lot validé ; `az logout` ; passage en 1.0.0.0 demandé, plan soumis |
| 2026-12-21 | Recette locale et déploiement de V0.9.3.0 | Remarque de recette corrigée (seule la case change l’état) ; recette locale réussie ; déployée en production (désactivée par défaut) ; recette sur Azure en attente |
| 2026-12-20 | Réalisation de V0.9.3.0 | Sept commits ; 742 tests unitaires, 56 + 118 contrôles navigateur, concurrence sur Azurite, styles identiques hors ajouts ; recette locale en attente, aucun déploiement |
| 2026-12-20 | Analyse de V0.9.3.0 (gestion des tâches) | Cahier des charges analysé, maquettes HTML autonomes ; écarts signalés (filtres en listes déroulantes, barre du smartphone à six entrées, restauration d’une sauvegarde sans tâches, absence d’icônes sur ordinateur) ; arbitrages T1 à T16 et exigence T17 (compteur du menu) validés ; implémentation lancée |
| 2026-12-20 | Validation de V0.9.2.0 | Recette en production réussie selon le propriétaire (« tout fonctionne parfaitement ») ; lot validé |
| 2026-12-20 | Réalisation et déploiement de V0.9.2.0 | Serveur, interface, tests (687 unitaires, 56 + 88 navigateur), documentation et ADR-070 ; recette locale réussie ; déployée en production (désactivée par défaut) ; recette sur Azure en attente |
| 2026-12-20 | Analyse de V0.9.2.0 (préparation de l’hébergement) | Cahier des charges analysé, maquettes HTML autonomes ; incohérences signalées (pas de réservation annulée, homonymie avec le temps de préparation, convention If-Match) ; analyse, maquettes et arbitrages P1 à P12 validés ; implémentation lancée |
| 2026-12-20 | Incident sur un smartphone Android (hors application) | « Installer l'application » dans Chrome sur un Redmi (MIUI) a généré une application web que le lanceur ne savait pas lire (icônes disparues, plantage en boucle) ; application désinstallée par adb avec l'accord du propriétaire ; consigne et procédure dans OPERATIONS_GUIDE.md |
| 2026-12-18 | Mise en service de fait | Le propriétaire a saisi l'ensemble de ses données réelles en production, en se limitant aux prénoms (minimisation). Avant la 1.0.0.0 formelle (tag) : actions de confidentialité d'AUD-06 (contrat de sous-traitance, registre, information des voyageurs), vérification des alertes et activation de l'alerte « sauvegarde absente », suppression du secret du principal de service |
| 2026-12-18 | Réalisation et validation de V0.9.1.0 | Déconnexion (Easy Auth et Microsoft Entra), rubrique « Apparence et identité », icône du propriétaire ; 638 tests, 56/56 et 70/70 contrôles navigateur ; déployée et recettée sur Azure (« tout est bon ») |
| 2026-12-18 | Validation de V0.9.0.0 et plan de V0.9.1.0 | V0.9.0.0 validée avec ses actions de clôture reportées ; V0.9.1.0 (déconnexion, rubrique fusionnée, icône) : plan et décisions E1 à E7 validés |
| 2026-12-18 | Réalisation de V0.9.0.0 (phases B à I) | Production provisionnée (France South indisponible : sauvegardes en North Europe), Easy Auth fédéré sans secret, déploiement, défaut de recette des créations (anti-CSRF d'Easy Auth) corrigé, domaine `monptisejour.fr`, synchronisation des réglages de la plateforme, démarrage accéléré, recette réussie, remise à vide ; décisions C1 à C3 ; verrou, `az logout` et suppression du secret reportés ; lot suivant demandé par le propriétaire |
| 2026-12-18 | Plan de V0.9.0.0 et phase A | Nomenclature et décisions D1 à D9 validées ; secret exposé supprimé par le propriétaire ; version 0.9.0.0, scripts de déploiement et de tests de fumée, documentation. Aucune action Azure. Phase B (lecture seule) sur autorisation |

À chaque lot : consigner commit, version, commandes et résultats réels, écarts, risques et décision de validation. Commits et push en avance rapide autorisés après contrôles réussis (voir CLAUDE.md) ; aucun tag, incrément de version ni push forcé sans accord du propriétaire.
