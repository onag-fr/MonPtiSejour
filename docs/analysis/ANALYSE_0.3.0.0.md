# Bilan du lot V0.3.0.0 — Consolidation documentaire du backend

Date : 14 décembre 2026. Statut : **consolidation validée par le propriétaire ; arbitrages AB19 à AB22 rendus et intégrés (section 10) ; lot validé par le propriétaire le 14 décembre 2026, clôture définitive de la phase préparatoire après la recette de V0.2.9.7**.

Les sections 1 à 9 conservent le bilan tel qu'il a été soumis (identifiants renommés AB, voir section 10).

Ce document est le bilan de l'intégration des arbitrages. L'analyse initiale, le tableau détaillé des décisions et les points techniques figurent dans [ANALYSE_0.3.0.md](ANALYSE_0.3.0.md).

Les 18 arbitrages du propriétaire (AB01 à AB18) sont intégrés à la documentation. Seuls des fichiers Markdown et `.gitignore` ont été modifiés, sans commit ni push. L'intégration a fait apparaître quatre nouvelles contradictions (AB19 à AB22), documentées comme « à arbitrer » et non tranchées.

Les identifiants AB01 à AB22 sont propres à l'analyse et distincts des décisions fonctionnelles A1 à A14 de PROJECT.md.

## 1. Les 18 arbitrages intégrés

| # | Où il est intégré |
|---|---|
| AB01 | Prérequis de toute la phase backend dans ROADMAP.md et AGENTS.md |
| AB02 | `/cancel` et le statut stocké retirés ; statuts calculés (API_SPECIFICATION) |
| AB03 | Deux tables Configuration et Planning : ADR-061, ADR-015 remplacée, ADR-016 amendée, DATA_MODEL réécrit |
| AB04 | 50 versements par réservation, taille sérialisée validée : ADR-062, B1 amendée dans PROJECT.md |
| AB05 | Production à vide et import manuel conservé : ADR-023, ADR-017 et ADR-025 amendées |
| AB06 | Zod limité aux contrats, règles métier dans `shared` : ADR-030 et ADR-029 |
| AB07 | Les quatre points d'accès de revenus sont conservés (ADR-024) |
| AB08 | Protocole de transactions et marqueurs de version : ADR-018 et ADR-043 amendées, DATA_MODEL |
| AB09 | Traçabilité technique : ADR-063, SECURITY, MONITORING, CONFIDENTIALITE |
| AB10 | Deux propriétaires, MFA, liste des identités autorisées : ADR-007, SECURITY, CONFIDENTIALITE |
| AB11 | France South maintenu : ADR-008 et ADR-009 |
| AB12 | `/health` public minimal : ADR-048 |
| AB13 | Anonymisation en 0.3.6.0 (ADR-064) ; questions à valider dans CONFIDENTIALITE.md §8 |
| AB14 | Versions à quatre segments, paquets npm en SemVer, manifeste : ADR-054 |
| AB15 | Persistance par usage avec Azurite : ADR-031, ADR-034 et ADR-020 |
| AB16 | POC Azure en 0.3.2.x : ADR-066 |
| AB17 | Règles Git de CLAUDE.md confirmées ; actions Azure toujours soumises à autorisation |
| AB18 | `docs/` destiné à être versionné ; `*.zip` et le dossier temporaire exclus par `.gitignore` |

Précisions complémentaires du propriétaire, également intégrées : paquet unique = ZIP déployable (ADR-035), bootstrap = démarrage du frontend (ADR-041), OpenAPI enrichie à chaque lot (ADR-040), expiration de session sans perte de saisie ni persistance durable (ADR-065).

## 2. Documents modifiés et principales modifications

### Dans `docs/`

- **adr/ARCHITECTURE_DECISIONS.md** : registre restructuré (voir section 3).
- **architecture/DATA_MODEL.md** : réécrit. Il décrit les deux tables, les limites, le protocole de transactions et de concurrence, la sauvegarde cohérente par lecture optimiste et l'import.
- **architecture/API_SPECIFICATION.md** :
  - `/settings` devient une seule ressource, plus `/settings/pricing` pour enregistrer la rubrique Tarification en une fois ;
  - une seule version (ETag) couvre toute la configuration, et chaque réservation a son ETag ;
  - création idempotente (identifiant fourni par le client) ;
  - champ `warnings` pour les avertissements non bloquants.
- **architecture/APPLICATION_ARCHITECTURE.md** : contenu de `shared`, persistance par usage, mode de construction et commandes.
- **architecture/HLD.md, LLD.md** : point d'accès `/health`, liste des vérifications du POC.
- **architecture/SECURITY.md, MONITORING.md** : identités autorisées, traçabilité, effet du plafond d'ingestion.
- **architecture/COST_ESTIMATION.md** : coût du POC ajouté.
- **deployment/INFRASTRUCTURE_DEPLOYMENT.md, APPLICATION_DEPLOYMENT.md** : autorisation obligatoire, nomenclature fixée par le propriétaire, versions à quatre segments.
- **operations/BACKUP_RESTORE.md, OPERATIONS_GUIDE.md** : restauration idempotente et reprenable, anonymisation et sauvegardes.
- **ANALYSE_0.3.0.md** : décisions finales (§9), nouveaux arbitrages (§10), points techniques (§11).

### À la racine

- **ROADMAP.md** : roadmap fusionnée en source unique, avec pour chaque lot l'objectif, le périmètre, les prérequis, les livrables, les critères, les tests et la clôture. Ajout du lot en cours 0.3.0.0 et d'une entrée au journal.
- **PROJECT.md** : état au 14 décembre, « Architecture cible » réécrite, décisions AB01 à AB18 enregistrées, B1 amendée, hors-périmètre complété.
- **AGENTS.md** : phase en cours, règles du backend et d'Azure, dépendances prévues à valider lot par lot, règles de pureté de `shared`, versions.
- **CLAUDE.md** : renvois vers `docs/`, règles Git confirmées, actions Azure soumises à autorisation.
- **CONFIDENTIALITE.md** : exigences alignées sur AB09, AB10 et AB13 ; personnes ayant accès aux données décidées ; nouvelle §8 sur l'anonymisation, à valider.
- **TECHNICAL_AUDIT.md** : plan de clôture d'AUD-06, avec les mêmes identifiants AUD.
- **DEPLOYMENT.md** : mention d'Azure Static Web Apps remplacée.
- **QUALITE.md** : stratégie de tests du backend.
- **README.md** : le titre indiquait V0.2.8.1, corrigé en V0.2.9.7.
- **`.gitignore`** : `*.zip` et `/MonPtiSejour-Architecture/`.
- **BACKEND_ROADMAP.md, README-INTEGRATION.md** : un bandeau « remplacé » ajouté en tête ; ils n'ont pas été supprimés.

## 3. ADR amendés, remplacés ou ajoutés

Chaque ADR comporte désormais un statut, le contexte, la décision, la justification, les conséquences et les points à vérifier.

- **Remplacé :** ADR-015 (quatre tables), par ADR-061.
- **Amendés :**
  - données et stockage : 016, 017, 018, 020, 023, 025 ;
  - organisation du code et API : 028, 030, 035, 039, 040, 041 ;
  - authentification, tests et exploitation : 007, 031, 034, 043, 048 ;
  - versions : 054.
- **« Validée — POC »** (hypothèse technique à confirmer) : 005, 008, 009, 013, 014, 045, 052, 065.
- **Ajoutés :**
  - 061 : deux tables ;
  - 062 : versements intégrés à la réservation ;
  - 063 : traçabilité technique ;
  - 064 : anonymisation ;
  - 065 : expiration de session ;
  - 066 : POC Azure ;
  - 067 et 068 : « Proposée », liés aux arbitrages AB19 et AB20.

## 4. Roadmap backend consolidée

Elle suit le découpage retenu par le propriétaire, dans ROADMAP.md, section « Phase backend » :

| Version | Périmètre |
|---|---|
| 0.2.9.7 | Recette fonctionnelle finale (prérequis) |
| 0.3.0.0 | Analyse, arbitrages et consolidation documentaire |
| 0.3.1.0 | Restructuration npm Workspaces |
| 0.3.2.0 | Backend Foundation |
| 0.3.2.x | POC Azure |
| 0.3.3.0 | Data Persistence |
| 0.3.4.0 | Reservation Management |
| 0.3.5.0 | Revenues & Assets |
| 0.3.6.0 | Backup, Observability & Privacy |
| 0.4.1.0 à 0.4.6.0 | Intégration du frontend et suppression du LocalStorage métier |
| 0.9.x | Production Readiness |
| 1.0.0.0 | General Availability |

S'y ajoutent des critères communs à chaque lot. L'ancien tableau « Après stabilisation » est marqué comme remplacé, pas supprimé.

## 5. Incohérences restantes à arbitrer

| # | Question | Recommandation | Avant le lot |
|---|---|---|---|
| AB19 | Supprimer une plateforme ou une option touche la table Configuration, alors que la vérification « utilisée » lit la table Planning. Aucune transaction ne couvre les deux : deux processus simultanés pourraient tous deux réussir. | Suppression logique : l'élément est marqué supprimé, devient invisible, mais reste là pour que les réservations qui le citent restent lisibles. Alternative : un verrou global par bail sur un blob. | 0.3.3.0 |
| AB20 | Le mode maintenance persistant, la version du schéma et le journal de restauration n'ont aucune ligne dans le modèle validé. | Ajouter une ligne `SYSTEM` dans la partition `CONFIGURATION`. | 0.3.3.0 |
| AB21 | Une sauvegarde au format 7 peut contenir jusqu'à 100 versements par réservation, contre 50 désormais. Abaisser la limite à 50 touchera aussi le prototype local jusqu'en 0.4.6.0. | Refuser l'import avec un message détaillé, sans tronquer ; ce cas est improbable. | 0.3.3.0 |
| AB22 | CONFIDENTIALITE.md exige des sauvegardes locales « chiffrées ou supprimées », mais l'architecture garde un export manuel JSON non chiffré. | Garder l'export avec un avertissement explicite et modifier l'exigence. | 0.3.6.0 |

Autres points à confirmer :

- **Identifiants en double :** les arbitrages AB01 à AB22 portent les mêmes identifiants que les décisions fonctionnelles A1 à A14 de PROJECT.md. Une note de lecture a été ajoutée dans les documents concernés ; un renommage (par exemple AB1 à AB22) reste possible.
- **Choix de conception à confirmer :** la configuration (paramètres, plateformes, options) est protégée par une seule version (l'ETag du marqueur `CONFIG_VERSION`), et non par un ETag par ressource. C'est ce qui permet d'enregistrer la rubrique Tarification en une seule transaction.

## 6. Points techniques encore à valider

Ils sont détaillés dans [ANALYSE_0.3.0.md](ANALYSE_0.3.0.md) §11 et dans LLD.md.

- **POC Azure :** Node 24 sur B1 ; Easy Auth avec UAMI, MFA et réponse 401 ; ZIP Deploy via Entra ; paquet construit sous Windows exécuté sous Linux ; `Microsoft.Storage.Global` ; France South ; OpenTelemetry.
- **Lot 0.3.1.0 :** versions SemVer des paquets et origine de la version affichée (aujourd'hui écrite en dur dans `App.tsx`).
- **Lot 0.3.3.0 :** installation d'Azurite sous Windows.
- **Exploitation :** plafond d'ingestion d'Application Insights face à la traçabilité ; politique de sécurité du contenu (Helmet).
- **Du ressort des propriétaires :** obligations légales de conservation des montants.

## 7. Prérequis avant la V0.3.1.0

1. Recette de V0.2.9.7 par le propriétaire et clôture de la phase 0.2.9.x.
2. Validation du lot 0.3.0.0 par le propriétaire, puis commit documentaire.
3. Sort des fichiers `BACKEND_ROADMAP.md` et `README-INTEGRATION.md` (suppression proposée avant le commit).
4. Accord explicite du propriétaire pour démarrer 0.3.1.0.

Les arbitrages AB19 à AB22 ne bloquent pas 0.3.1.0.

## 8. Contrôles de cohérence documentaire

- **Termes abandonnés** (`/cancel`, statut annulé, quatre tables, sections de paramètres, entités de versement, version « 1.0.0 », Static Web Apps, isolement par hébergement) : il ne reste que des mentions historiques ou volontaires, comme ADR-015 remplacée ou la décision A8 rappelée.
- **Registre des ADR :** l'index et les sections concordent pour les 68 ADR, et aucune référence ne pointe vers un ADR inexistant.
- **Git :** `git status` ne montre que des fichiers Markdown, `.gitignore` et des fichiers non suivis. L'archive ZIP est désormais ignorée.
- **Fins de ligne :** CLAUDE.md est en CRLF dans la copie de travail. `.gitattributes` le convertira en LF au commit ; rien n'a été changé à ce sujet.

## 9. Confirmation

Aucune modification du code source, de `package.json`, de `package-lock.json` ni des fichiers de configuration (`git status` vide sur `src`, `scripts` et les fichiers de configuration). Aucune installation, aucune version modifiée, aucune ressource Azure touchée, aucun commit ni push.

Le lot 0.3.0.0 n'est pas clôturé avant la validation finale du propriétaire. La V0.3.1.0 ne démarre qu'avec son autorisation explicite.

## 10. Finalisation (14 décembre 2026)

### Arbitrages AB19 à AB22 intégrés

- **AB19, suppression logique** (ADR-067 validée) : trois états (Active, Désactivée, Supprimée), comportement fonctionnel inchangé, sans verrou distribué ; mécanisme complémentaire contre la création concurrente d'une réservation et tests à deux processus en 0.3.3.0 et 0.3.4.0. Intégré dans DATA_MODEL, API_SPECIFICATION, ROADMAP, AGENTS et PROJECT.
- **AB20, entité `SYSTEM`** (ADR-068 validée) : propre ETag, non modifiable par le frontend, jamais écrasée par une restauration, maintenance respectée après redémarrage. Intégré dans DATA_MODEL, API_SPECIFICATION, BACKUP_RESTORE et SECURITY.
- **AB21, 50 versements** (ADR-062, 023 et 043 amendées) : borne propre au backend, refus d'import explicite sans troncature, fichier entier validé d'abord ; limite du prototype inchangée jusqu'en 0.4.3.0.
- **AB22, export non chiffré** (ADR-069 ajoutée) : avertissement validé avant le téléchargement, `Cache-Control: no-store`. Intégré dans CONFIDENTIALITE, SECURITY, BACKUP_RESTORE, API_SPECIFICATION et TECHNICAL_AUDIT.
- **Concurrence** : modèle à quatre contrôles validé (ADR-018 et 039 amendées, DATA_MODEL).

### Renommage et organisation

- Arbitrages A1 à A22 renommés AB01 à AB22 dans tous les documents, avec correspondance rappelée dans le registre des ADR, PROJECT.md, ROADMAP.md, AGENTS.md et les deux rapports. Les décisions fonctionnelles (A1 à A14, B…) et les identifiants ADR sont inchangés.
- Rapports déplacés dans `docs/analysis/`, liens mis à jour.
- `BACKEND_ROADMAP.md` et `README-INTEGRATION.md` supprimés après vérification. Contenu repris :
  - lots et critères de sortie : ROADMAP.md ;
  - règles de version, de dépendances et de commit : AGENTS.md et CLAUDE.md ;
  - « points ouverts du LLD bloquants pour la production » : LLD.md ;
  - comparaison au code et soumission des écarts : AGENTS.md et ce rapport.
- V0.3.1.0 : principes de restructuration purement technique rappelés dans ROADMAP.md et AGENTS.md.

### Points reportés aux lots d'implémentation

| Lot | Points |
|---|---|
| 0.3.1.0 | Résolution des dépendances entre paquets, versions SemVer et manifeste, mode de construction du backend, origine de la version affichée |
| 0.3.2.x (POC) | Node 24 sur B1, Easy Auth avec UAMI, MFA, 401, ZIP Deploy Entra, paquet Linux, Storage Global, France South, OpenTelemetry |
| 0.3.3.0 | Représentation des états, mécanisme complémentaire de la suppression logique, éléments supprimés et limites, modèle de `SYSTEM`, emplacement de la borne de 50 versements, Azurite sous Windows, ETag HTTP et Azure |
| 0.3.4.0 | Tests de création concurrente d'une réservation référençant un élément en cours de suppression |
| 0.3.6.0 | Transitions de `SYSTEM` pendant la restauration et la reprise, règles d'anonymisation (à valider), plafond d'ingestion et traçabilité |
| 0.4.3.0 et 0.4.5.0 | Harmonisation de la limite de versements du frontend ; avertissement d'export dans l'interface |
