# Analyse préparatoire du backend — lot 0.3.0

Date : 14 décembre 2026. Statut : **arbitrages AB01 à AB22 rendus le 14 décembre 2026 et intégrés à la documentation ; lot V0.3.0.0 validé par le propriétaire le 14 décembre 2026**. Aucune modification du code ni des dépendances n'a été faite pendant ce lot.

Les sections 1 à 8 conservent l'analyse initiale telle qu'elle a été soumise ; les décisions finales sont dans les sections 9 et 10. Les arbitrages, d'abord numérotés A1 à A22, ont été renommés AB01 à AB22 le 14 décembre 2026 (AB01 = ancien A1) pour les distinguer des décisions fonctionnelles A1 à A14 de PROJECT.md.

Périmètre lu : les 13 documents de `docs/`, `BACKEND_ROADMAP.md` et `README-INTEGRATION.md`, confrontés au code du dépôt (commit 78070dd, version 0.2.9.7) : `finance.ts`, `settings.ts`, `domain.ts`, `validation.ts`, `dataContent.ts`, `limits.ts`, `ids.ts`, `backup.ts`, `repositories/`, `hooks/useAppData.ts`, `components/LogoPicker.tsx`, `scripts/test-browser.mjs` et `CONFIDENTIALITE.md`.

## Synthèse

- **Les choix d'infrastructure sont cohérents et proportionnés au besoin mono-hébergement** : App Service B1, Express, Easy Auth, Table Storage, monolithe modulaire, npm Workspaces. Ils ne sont pas remis en cause.
- **Le modèle de données et l'API contredisent plusieurs décisions déjà validées** :
  - l'API prévoit un statut « annulée », écarté par la décision A8 ;
  - les versements sont rangés dans la réservation, alors que la décision B1 prévoit une entité par versement ;
  - le registre exclut tout journal d'audit (ADR-022), alors que CONFIDENTIALITE.md exige de journaliser les accès et les modifications ;
  - l'anonymisation à 24 mois, décidée le 6 décembre 2026, n'apparaît dans aucun document d'architecture.
- **Le chantier le plus lourd est le 0.4.x, pas le backend.** Le frontend lit et enregistre aujourd'hui ses données d'un seul bloc et de façon synchrone ; l'API prévue fonctionne ressource par ressource, de façon asynchrone, avec un contrôle de version par élément. Les tests navigateur et le mode démonstration dépendent du LocalStorage.
- **Prérequis non rempli** : la recette de V0.2.9.7 est en attente. La roadmap backend exige elle-même la validation de la phase 0.2.9.x avant de commencer.

## 1. État des documents reçus

- **Les 60 ADR ne sont que des intitulés d'une ligne**, sans contexte, alternatives, conséquences ni statut par ligne. Seul l'en-tête du registre précise que les ADR 015 à 020, 024 et 025 sont « à confirmer sur code » et que les ADR 008, 013 et 014 sont à vérifier techniquement. La confrontation au code porte donc légitimement sur ces ADR.
- **Intitulés ambigus** :
  - ADR-035 « Package unique » : un seul ZIP déployable, ou un seul paquet npm, ce qui contredirait ADR-026 ?
  - ADR-041 « Bootstrap » : le point d'accès `/bootstrap`, ou l'initialisation déjà couverte par ADR-056 ?
  - ADR-018 et ADR-042 regroupent chacun deux décisions.
- **Fichiers en double ou temporaires** : `MonPtiSejour-Architecture.zip` reprend le contenu de `docs/` ; le dossier `MonPtiSejour-Architecture/` est vide. Ils ne doivent pas être versionnés.

## 2. Incohérences relevées

### 2.1 Majeures (à trancher avant d'implémenter)

| # | Contradiction | Sources | Recommandation |
|---|---|---|---|
| I1 | `POST /reservations/:id/cancel`, champ « statut », « suppression définitive uniquement si annulée » | API_SPECIFICATION, DATA_MODEL ↔ décisions A8 et B8 (pas de statut annulée, suppression confirmée signalant les versements) | Confirmer A8 : retirer `/cancel` et le statut stocké. Le filtre `status` de l'API désigne alors le statut calculé (À venir, En cours, Terminées). |
| I2 | Versements rangés dans la réservation | DATA_MODEL ↔ décision B1 et `tableStorageModel.ts` (une entité par versement) | Les ranger dans la réservation : un seul contrôle de version, plus simple. **Mais** au pire cas actuel (100 versements, libellés de 200 caractères), le JSON atteint environ 32 100 caractères et dépasse la limite de 32 000 caractères (64 Kio) par propriété. Réduire une limite (par exemple 50 versements) ou découper la propriété. |
| I3 | Partition fixe par domaine, quatre tables, paramètres découpés en six lignes | ADR-015 et ADR-016 ↔ PROJECT.md (« une entité par objet dans la partition de l'hébergement ») et `tableStorageModel.ts` (une partition, préfixes de clé de ligne) | Voir l'arbitrage AB03. Les modèles ne concordent pas ; la correspondance données ↔ entités du code de préparation devra être réécrite. |
| I4 | La rubrique Tarification enregistre en une fois les plateformes (taux, TVA, collecteur), les tarifs par défaut, les règles de taxe et le suivi des versements | Code ↔ un contrôle de version par ressource réparti sur trois tables | Une transaction Table Storage ne couvre qu'une même table et une même partition. Avec quatre tables, l'enregistrement de cette rubrique ne peut pas être atomique (voir AB03). |
| I5 | « Greenfield, aucune reprise » ↔ `POST /backups/import` ↔ ROADMAP.md 0.4.x « migration » ↔ CONFIDENTIALITE.md « purge du stockage local après migration » | DATA_MODEL, API_SPECIFICATION, ROADMAP.md, CONFIDENTIALITE.md | Voir AB05. |
| I6 | « Pas d'audit métier » (ADR-022) ↔ « accès et modifications journalisés » | CONFIDENTIALITE.md §5 (exigence de clôture d'AUD-06) | Voir AB09. |
| I7 | Anonymisation à 24 mois et droits des personnes (recherche, export, suppression des données d'un voyageur) absents | CONFIDENTIALITE.md (décision du 6 décembre 2026) ↔ tous les documents d'architecture | À ajouter à la roadmap (voir AB13). |
| I8 | Authentification multifacteur exigée ↔ absente de SECURITY.md | CONFIDENTIALITE.md §5 | Préciser le moyen : paramètres de sécurité par défaut d'Entra (gratuits) ou accès conditionnel (licence Entra ID P1). |

### 2.2 Mineures

- **Versions** : « 1.0.0.0 » dans BACKEND_ROADMAP.md et APPLICATION_DEPLOYMENT.md, « 1.0.0 » dans ROADMAP.md.
- **Commits** : BACKEND_ROADMAP.md indique « aucun commit/push sans autorisation », alors que CLAUDE.md autorise les commits et le push en avance rapide après contrôles réussis (décision du 5 décembre 2026).
- **Identifiants** : ADR-017 impose des UUID, mais les plateformes initiales ont pour identifiants `'Airbnb'`, `'Booking'` et `'Direct'`, et les anciens identifiants numériques ont été convertis en texte (AUD-12).
- **Paramètres** : les sections de l'API (`general`, `booking`, `pricing`, `tourist-tax`, `branding`) ne correspondent pas aux huit rubriques de l'interface ; l'emplacement du réglage `trackPayments` n'est pas défini.
- **Supervision** : une alerte de disponibilité externe à 5 minutes suppose une sonde capable de passer Easy Auth, alors que SECURITY.md laisse ce point « à arbitrer ».
- **Isolation** : CONFIDENTIALITE.md et PROJECT.md parlent d'« isolement par hébergement », ADR-021 retient le mono-hébergement. Cohérent sur le fond, textes à aligner.
- **Logo** : pas d'incohérence réelle. Le code limite le fichier à 2 Mo (PNG, JPEG, WebP), comme SECURITY.md ; les « 3 Mo » cités ailleurs correspondent à l'image encodée en base64.
- **Déploiement** : DEPLOYMENT.md cite encore Azure Static Web Apps, rendu obsolète par ADR-005.

## 3. Architecture cible et code actuel

| Sujet | Code actuel | Cible | Écart |
|---|---|---|---|
| Accès aux données | `DataRepository` synchrone, enregistrement de tout l'état, révision globale | API REST asynchrone par ressource, ETag par élément | **Fort** : `useAppData.saveBookings(liste complète)`, les rubriques des paramètres et la restauration sont à réécrire en 0.4.x. L'interface du dépôt n'est pas réutilisable telle quelle. |
| Validation | `validation.ts` (361 lignes) : invariants bloquants, règles métier en avertissement, règles configurables appliquées aux seuls éléments modifiés (AUD-14) | Zod (ADR-030) | Risque de règles en double. L'API ne prévoit ni avertissements non bloquants (par exemple le temps de préparation) ni le comportement AUD-14. |
| Créations | `newId()` génère l'UUID côté client | Idempotence « à définir » | Solution simple : le client fournit l'UUID ; un doublon est rejeté ou renvoie l'existant. |
| Revenus | Calculés dans le navigateur (`revenue.ts`, fonctions pures) | Points d'accès `/revenues/*` | Le calcul est déjà partageable (voir AB07). |
| Horloge | `clock.ts` : fuseau Europe/Paris, indépendant de l'appareil | Fuseau Europe/Paris, serveur en UTC | Réutilisable tel quel. |
| Sauvegarde | JSON avec `schemaVersion` 7, migrations des formats 1 à 7 testées | JSON versionné avec manifeste | Prolonger la même lignée de formats (8 et suivants) : un seul format, migrations et validation réutilisées. |
| Démonstration et tests navigateur | LocalStorage (`npm run dev:demo`, 54 contrôles, 44 vues de styles, mesures de performance) | « Aucun LocalStorage métier » | Aucune stratégie prévue (voir AB15). |

## 4. Éléments réutilisables

- **Vers `shared/` sans modification** (aucun usage du DOM, de React ni de Node, vérifié par leurs imports et par recherche des API du navigateur) : `money`, `finance`, `revenue`, `clock`, `ids`, `limits`, `domain`, `settings` (types, valeurs initiales, validateurs), `validation`, `migrations`, `dataContent`, `colors`.
- **À adapter** :
  - `repositories/tableStorageModel.ts` : conserver `keyErrors`, `entityErrors` et `TABLE_LIMITS`, réécrire la correspondance données ↔ entités selon le modèle retenu ;
  - `backup.ts` : séparer le téléchargement (propre au navigateur) de l'analyse (partageable) ;
  - `DataError` (`dataContent.ts`) : sa propriété de constructeur n'est pas acceptée par l'exécution TypeScript native de Node.
- **Restent dans le frontend** : `pricingForm`, `sectionExport`, `revenueExport` (les CSV restent générés dans le navigateur), `app/paths`, les composants, `useUnsavedChangesGuard`, et le bandeau de conflit, à généraliser aux réponses 412.
- **Tests** :
  - les 315 tests Vitest, dont les 100 assertions historiques, suivent `shared` ;
  - `compatibility.test.ts` (formats 1 à 7) sert de base à l'import côté serveur ;
  - le banc navigateur maison (protocole DevTools, axe-core, comparaison des styles, mesures) est réutilisable, mais devra viser frontend, backend et Azurite.

## 5. Impacts des npm Workspaces

1. **Déplacements** : `src/`, `index.html`, `scripts/` et les configurations passent dans `frontend/`, avec `git mv`, dans un commit séparé. À mettre à jour : chemins de couverture de `vitest.config.ts`, scripts Prettier et ESLint, chemins `dist/` et `dist-demo/` des scripts navigateur, section « Architecture actuelle » de PROJECT.md, QUALITE.md.
2. **Pureté de `shared` imposée par le compilateur** : `tsconfig` sans bibliothèque DOM ni types Node, règle ESLint interdisant d'y importer React, Express, Azure ou des modules `node:`.
3. **Consommation de `shared` en TypeScript source** : Vite le gère directement. Le backend a besoin d'une étape de build ; recommandation : Vite en mode SSR (déjà installé), plutôt que l'exécution native de Node, qui exige des imports avec extension et refuse certaines syntaxes.
4. **Numéro de version** : `"0.2.9.7"` n'est pas une version SemVer valide ; npm pourrait ne pas résoudre la dépendance entre paquets de l'espace de travail. Recommandation : versions techniques valides pour les paquets, version du produit portée ailleurs (manifeste). À vérifier dès 0.3.1.
5. **ZIP Linux sans liens symboliques** : regrouper le code du backend et de `shared` en un seul fichier, en gardant les dépendances d'exécution hors du regroupement, car l'instrumentation OpenTelemetry ne fonctionne pas sur du code regroupé. Les dépendances prévues sont en JavaScript pur : un paquet construit sous Windows est en principe portable, à prouver tôt.
6. **Critère de sortie de 0.3.1** : aucun changement fonctionnel, même nombre de tests, 54/54 contrôles navigateur, 44 vues de styles identiques, bundle comparé avant/après.

## 6. Risques techniques et points à valider

| Risque | Gravité | Atténuation |
|---|---|---|
| Passage du frontend à l'API asynchrone (0.4.x) | Élevée | Découper 0.4.x ; couche client API gérant les réponses 412 et 409. |
| Session Easy Auth expirée pendant une saisie : redirection au lieu d'un 401, perte du formulaire | Élevée | Tester 401 ou redirection sur `/api` dès le premier essai Azure ; conserver la saisie avant de relancer la connexion. |
| Coordination des écritures entre tables, cohérence des sauvegardes, restauration partielle | Moyenne | Instance B1 unique : verrou dans le processus pour les écritures, la sauvegarde et la restauration, marqueurs de version en filet de sécurité. Option à étudier : restaurer dans des tables d'une nouvelle « génération », puis basculer un pointeur atomique, au lieu d'un journal de reprise. |
| Faisabilité Azure (ADR-008, 009, 013, 014) découverte seulement en 0.9.x | Moyenne | Essai Azure à vide tôt (voir §7). |
| Taille des versements rangés dans la réservation | Moyenne | Ajuster une limite (I2). |
| Surface des dépendances (Express, Zod, @azure/*, OpenTelemetry, Helmet, Supertest, Azurite) | Moyenne | Liste explicite approuvée ; `npm audit` à chaque lot. |
| Politique de sécurité du contenu (Helmet) et couleurs en attributs `style` ou logo en data URL | Faible | Vérifier par les tests navigateur. |

**Points ouverts du LLD**, bloquants pour la production : disponibilité de France South et de Node 24 sous Linux, fédération Easy Auth via identité managée, déploiement ZIP via Entra sans authentification de base, point de terminaison `Microsoft.Storage.Global`, licences Entra, ordonnanceur durable.

## 7. Analyse de la roadmap backend

L'ordre proposé est sain : workspaces, squelette, persistance, réservations, revenus, sauvegarde. Ajustements proposés :

1. **Prérequis explicite** : validation de V0.2.9.7 et clôture de la phase 0.2.9.x.
2. **Essai Azure à vide après 0.3.2**, avec le squelette Express et aucune donnée : Easy Auth fédérée, Node 24, déploiement ZIP via Entra, réseau vers le stockage, comportement 401. Coût de quelques euros (B1 facturé à l'heure). Sinon, les ADR « à vérifier » ne seraient testés qu'en 0.9.x.
3. **0.3.2** : journaux JSON et filtrage des données personnelles dès ce lot ; OpenAPI rédigée au fil des lots.
4. **0.3.6** : ajouter le traitement d'anonymisation à 24 mois et l'ordonnanceur, et le cas échéant les droits des personnes.
5. **Découper 0.4.x** : client API asynchrone et conflits ; migration des pages ; sauvegarde et import depuis l'interface ; tests navigateur contre le backend et Azurite ; purge du LocalStorage.

Si l'arbitrage AB07 est retenu, 0.3.5 se réduit aux assets.

## 8. Modifications proposées aux fichiers de référence (non appliquées)

- **AGENTS.md** : phase 0.3.x et lot courant ; levée de l'interdit « pas de backend » pour ce périmètre ; liste des dépendances backend approuvées ; règles de pureté de `shared` ; commandes de l'espace de travail ; aucune création ni modification de ressource Azure, aucune commande `az` en écriture, sans accord explicite ; jamais de chaîne de connexion ni de données réelles dans Git ; `docs/` ajouté aux sources de vérité.
- **CLAUDE.md** : références `@docs/...` (environ 17 Ko au total) ; confirmation ou restriction de l'autorisation de commit pendant le backend ; actions Azure soumises à autorisation ; contrôles exécutés à la racine de l'espace de travail.
- **PROJECT.md** : section « Architecture cible » réécrite en résumé avec renvoi à `docs/` ; modèle Table Storage mis à jour selon AB03 et AB04 ; « isolation par hébergement » remplacée par mono-hébergement ; section de décisions backend numérotées (D1…) pour les arbitrages ci-dessous.
- **ROADMAP.md** : tableau 0.3.x ajusté (§7), lot courant 0.3.0 ; critères communs du backend (tests d'API, Azurite, concurrence, `npm audit`) ; convention de version unique ; entrée au journal ; fusion de `BACKEND_ROADMAP.md`, puis archivage.
- **Autres** : CONFIDENTIALITE.md (I6 à I8), DEPLOYMENT.md (Static Web Apps obsolète), TECHNICAL_AUDIT.md (plan de clôture d'AUD-06), `.gitignore` (archive ZIP).

## 9. Arbitrages et décisions finales (14 décembre 2026)

| # | Question | Recommandation initiale | Décision du propriétaire |
|---|---|---|---|
| AB01 | Valider V0.2.9.7 avant 0.3.x ? | Oui, prérequis. | **Validé** : recette de V0.2.9.7 et clôture de V0.2.9.x avant toute implémentation du backend. |
| AB02 | Statut « annulée » ? | Confirmer A8 de PROJECT.md. | **Validé** : aucun statut « Annulée », suppression définitive confirmée, information sur les versements, statuts calculés ; `/cancel` retiré. |
| AB03 | Modèle de stockage | Deux agrégats, deux tables. | **Validé** : tables Configuration (`SETTINGS`, `PLATFORM_<id>`, `OPTION_<id>`, `CONFIG_VERSION`) et Planning (`RESERVATION_<id>`, `SCHEDULE_VERSION`) ; paramètres en une entité ; limites des transactions respectées. ADR-061. |
| AB04 | Versements | Dans la réservation, limite ajustée. | **Validé** : JSON dans la réservation, 50 au plus, libellés de 200 caractères, ETag de la réservation, taille sérialisée validée. ADR-062, B1 amendée. |
| AB05 | Greenfield ou import | Import explicite au format 7. | **Validé avec précisions** : greenfield, sans migration automatique ni reprise des données de test ; import manuel conservé, format 7 si proportionné ; identifiants historiques valides conservés, UUID pour les nouvelles entités hors identifiants prédéfinis ; aucune réservation fictive en production. |
| AB06 | Rôle de Zod | Contrats uniquement. | **Validé** : contrats d'échange ; invariants, avertissements, AUD-14 et calculs dans `shared` ; backend faisant autorité. |
| AB07 | Points d'accès de revenus | Les reporter. | **Non retenu** : `summary`, `monthly`, `platforms` et `details` conservés, calculés par `shared`, sans table. |
| AB08 | Coordination des écritures | Mutex et marqueurs. | **Validé avec garanties** : mutex, ETags, `SCHEDULE_VERSION`, `CONFIG_VERSION`, transactions atomiques, maintenance persistante ; le mutex n'est jamais la seule garantie. Conception : DATA_MODEL.md, ADR-018 ; voir AB19 et AB20. |
| AB09 | Journalisation | Journaux techniques sans donnée personnelle. | **Validé avec précisions** : traçabilité technique dans Application Insights (identifiant Entra, opération, ressource, date, résultat, corrélation), rétention 30 jours, non échantillonnée ; ni table d'audit, ni consultation, ni historique. ADR-063. |
| AB10 | Accès aux données | Deux propriétaires, rôle unique. | **Validé** : deux propriétaires, un seul niveau, sans référentiel ni gestion des comptes, Easy Auth, affectation explicite, vérification par le backend, MFA (mécanismes gratuits si suffisants). |
| AB11 | Sauvegarde en France South ? | Possible repli en France Central. | **Décision initiale maintenue** : France South, `Microsoft.Storage.Global` ; revue seulement en cas d'impossibilité technique ou de restriction de souscription. |
| AB12 | Sonde publique | `/health` minimal. | **Validé** : `/health` public minimal, sans information sensible ; sauvegarde indisponible sans effet sur la disponibilité. |
| AB13 | Anonymisation | En 0.3.6. | **Validé** : en 0.3.6.0, idempotente et reprenable ; règles à préciser et valider avant implémentation (CONFIDENTIALITE.md, section 8). ADR-064. |
| AB14 | Format de version | À choisir. | **Validé** : quatre segments pour le produit, SemVer pour les paquets npm, manifeste applicatif. |
| AB15 | Démo et tests navigateur | Adaptateur local ou Azurite. | **Azurite retenu** : développement, démonstration, intégration et tests navigateur ; dépôt en mémoire pour les tests unitaires ; LocalStorage métier retiré en 0.4.x. |
| AB16 | POC Azure | Oui, après 0.3.2. | **Validé** : POC après 0.3.2.0, temporaire, chaque action Azure soumise à autorisation. ADR-066. |
| AB17 | Commits pendant le backend | Règle de CLAUDE.md ou restriction. | **Validé** : règles de CLAUDE.md conservées ; actions Azure et opérations destructives soumises à autorisation ; lot 0.3.0.0 sans commit avant validation. |
| AB18 | Intégration de `docs/` | Versionner `docs/`. | **Validé** : Markdown versionné ; ZIP et répertoires temporaires exclus (`.gitignore`), sans suppression des fichiers locaux. |

Précisions complémentaires du propriétaire, intégrées :

- application strictement mono-hébergement et mono-locataire ;
- « paquet unique » = ZIP déployable (ADR-035) ;
- bootstrap = démarrage du frontend (ADR-041) ;
- OpenAPI enrichie à chaque lot (ADR-040) ;
- expiration de session sans perte silencieuse de saisie ni persistance durable (ADR-065) ;
- suppressions de plateformes et d'options protégées contre les écritures concurrentes (AB19) ;
- dépendances justifiées et validées ;
- nomenclature Azure définie par le propriétaire ;
- ni Terraform, ni CI/CD, ni environnement Azure de développement permanent ;
- calculs financiers et tests existants préservés.

## 10. Arbitrages complémentaires et décisions (14 décembre 2026)

Contradictions apparues en intégrant les décisions, soumises puis arbitrées par le propriétaire le même jour.

| # | Constat | Recommandation | Décision du propriétaire |
|---|---|---|---|
| AB19 | Une suppression de plateforme ou d'option (table Configuration) et une création de réservation l'utilisant (table Planning) ne peuvent pas être couvertes par une même transaction. | Suppression logique ; alternative : verrou global par bail sur un blob. | **Validé** : suppression logique, trois états (Active, Désactivée, Supprimée), sans verrou distribué ; comportement fonctionnel inchangé ; la suppression logique ne suffit pas seule contre la création concurrente, mécanisme complémentaire et tests en 0.3.3.0 et 0.3.4.0. ADR-067 validée. |
| AB20 | Le mode maintenance persistant, la version du schéma et le journal de restauration n'avaient pas d'emplacement. | Ligne `SYSTEM` dans la partition `CONFIGURATION`. | **Validé** : entité `SYSTEM` avec son ETag (schéma, maintenance avec motif et date, identifiant, état et reprise d'une restauration, date de modification), non modifiable par le frontend, jamais écrasée par une restauration. ADR-068 validée. |
| AB21 | Le format 7 accepte 100 versements par réservation, contre 50 côté backend. | Refus détaillé de l'import, limite appliquée en 0.3.3.0. | **Validé avec précision** : refus explicite, sans troncature, taille sérialisée contrôlée, fichier entier validé avant toute modification ; **limite du prototype inchangée** (0.3.1.0 purement technique), borne propre au backend, harmonisation du frontend en 0.4.x. |
| AB22 | Exigence « sauvegardes locales chiffrées ou supprimées » contre l'export manuel non chiffré. | Export conservé avec avertissement. | **Validé** : export JSON non chiffré conservé, pas de chiffrement applicatif, avertissement explicite avant le téléchargement, réponses non mises en cache ; sauvegardes automatiques chiffrées au repos. ADR-069 ajoutée. |

Autres décisions du même jour :

- **Identifiants** : les arbitrages A1 à A22 deviennent AB01 à AB22 (AB = arbitrages de conception du backend ; A et B = décisions fonctionnelles ; ADR = décisions d'architecture).
- **Concurrence** : modèle validé (ETag global de `CONFIG_VERSION`, ETag de la réservation, `SCHEDULE_VERSION`, ETag de `SYSTEM`).
- **Documentation** : rapports déplacés dans `docs/analysis/` ; `BACKEND_ROADMAP.md` et `README-INTEGRATION.md` supprimés après vérification de la reprise de leur contenu.

## 11. Points techniques restant à valider

- **POC (0.3.2.x)** : Node 24 sur B1 ; Easy Auth fédérée par UAMI, MFA, 401 sur `/api`, exclusion de `/health` ; ZIP Deploy par Entra ; paquet Windows vers Linux ; VNet Integration et Storage Global ; accès aux deux comptes ; France South ; OpenTelemetry dans le paquet.
- **0.3.1.0** : résolution des dépendances entre paquets npm, correspondance entre version SemVer des paquets et version du produit, mode de construction du backend (Vite en mode SSR proposé), source de la version affichée (aujourd'hui écrite dans `App.tsx`).
- **0.3.3.0** : installation d'Azurite sous Windows (paquet npm ou conteneur) et isolation des données de démonstration et de test ; correspondance entre ETag HTTP et ETag Azure.
- **Supervision** : le plafond quotidien d'ingestion (0,1 Go) interrompt aussi les événements de traçabilité une fois atteint ; niveau à confirmer à J+30.
- **Sécurité** : politique de sécurité du contenu compatible avec l'interface ; licence Entra si les paramètres de sécurité par défaut ne suffisent pas ; rôle de sauvegarde sans suppression et risque d'écrasement.
- **Conservation** : obligations légales de conservation des montants (à vérifier par les propriétaires).
