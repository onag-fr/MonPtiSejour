# Registre des décisions d'architecture (ADR)

Mise à jour : 14 décembre 2026 (lot 0.3.0.0, arbitrages AB01 à AB22 du propriétaire, voir `docs/analysis/ANALYSE_0.3.0.md` et `docs/analysis/ANALYSE_0.3.0.0.md`). Mise à jour du 15 décembre 2026 : réalisations de V0.3.3.0 (ADR-018, 031, 056, 067, 068) ; résultats du POC Azure (`docs/analysis/POC_0.3.2.x.md`) et décisions du propriétaire qui en découlent (ADR-005, 007, 008, 009, 013, 014, 045, 051, 052, 065, 066). Les identifiants existants sont conservés ; une décision devenue obsolète est marquée « Remplacée » ou « Amendée », jamais supprimée.

**Statuts**

- **Validée** : décision retenue par le propriétaire.
- **Validée — POC** : décision retenue reposant sur une hypothèse technique à confirmer par le POC Azure (lot 0.3.2.x) ; elle peut être revue si le POC l'infirme. Plus aucune ADR dans cet état depuis le 15 décembre 2026 : « Validée (POC confirmé) » signale une hypothèse confirmée par le POC.
- **Amendée** : décision retenue, modifiée ou précisée le 14 décembre 2026 ; la référence de l'arbitrage est indiquée.
- **Remplacée** : décision abandonnée au profit d'une autre ADR.
- **Proposée** : à arbitrer par le propriétaire avant le lot indiqué (aucune ADR dans cet état au 14 décembre 2026).

Les décisions fonctionnelles (A1 à A14, B1 à B8, C1 à C8, R, V, H, I, E) restent dans `PROJECT.md` ; ce registre ne traite que l'architecture. **Convention des identifiants** (décision du 14 décembre 2026) :

| Préfixe | Responsabilité |
|---|---|
| A, B (et C, R, V, H, I, E) | Décisions fonctionnelles (PROJECT.md) |
| AB | Arbitrages de conception du backend (`docs/analysis/`) |
| ADR | Décisions d'architecture (ce registre) |

Les arbitrages AB01 à AB22 portaient d'abord les identifiants A1 à A22 (AB01 = ancien A1, AB22 = ancien A22). Dans ce registre, une référence comme « (AB08) » désigne un arbitrage du backend ; une décision fonctionnelle est citée explicitement, par exemple « décision A8 de PROJECT.md ».

## Index

| ID | Titre | Statut |
|---|---|---|
| ADR-001 | Azure Table Storage | Validée |
| ADR-002 | Environnement de production unique | Validée |
| ADR-003 | Déploiement manuel sans CI/CD | Validée |
| ADR-004 | Région France Central | Validée |
| ADR-005 | App Service Linux B1 | Validée (POC confirmé) |
| ADR-006 | Express | Validée |
| ADR-007 | Easy Auth Entra ID mono-locataire | Amendée (AB10, POC) |
| ADR-008 | VNet Integration et point de terminaison Storage Global | Validée (AB11, POC confirmé) |
| ADR-009 | Sauvegardes dédiées en France South | Amendée (AB11, POC) |
| ADR-010 | Pas d'infrastructure as code | Validée |
| ADR-011 | Dépôt unique | Validée |
| ADR-012 | Monolithe modulaire | Validée |
| ADR-013 | Node.js 24 LTS | Validée (POC confirmé) |
| ADR-014 | Deux identités managées (UAMI) | Validée (POC confirmé) |
| ADR-015 | Quatre tables | Remplacée par ADR-061 (AB03) |
| ADR-016 | Partitions fixes | Amendée (AB03) |
| ADR-017 | Identifiants UUID | Amendée (AB05) |
| ADR-018 | ETags, marqueurs de version et transactions | Amendée (AB08, AB20, contrôle de concurrence validé) |
| ADR-019 | Instantané financier | Validée |
| ADR-020 | Repository Pattern | Amendée (AB15) |
| ADR-021 | Mono-hébergement et mono-locataire | Validée |
| ADR-022 | Pas d'audit métier | Validée, complétée par ADR-063 (AB09) |
| ADR-023 | Production initialisée à vide (greenfield) | Amendée (AB05, AB21) |
| ADR-024 | Revenus calculés à la demande | Validée (AB07) |
| ADR-025 | Versionnement du schéma | Amendée (AB05) |
| ADR-026 | npm Workspaces | Validée |
| ADR-027 | Paquets frontend, backend et shared | Validée |
| ADR-028 | Modules par domaine | Amendée (AB03) |
| ADR-029 | Règles métier partagées | Validée (AB06) |
| ADR-030 | Zod | Amendée (AB06) |
| ADR-031 | Azurite | Amendée (AB15) |
| ADR-032 | Identité locale simulée | Validée |
| ADR-033 | Configuration technique séparée | Validée |
| ADR-034 | Vitest, Supertest et Azurite | Amendée (AB15) |
| ADR-035 | Paquet déployable unique | Amendée (précision ; construction décidée en V0.3.2.0) |
| ADR-036 | REST JSON | Validée |
| ADR-037 | Préfixe /api/v1 | Validée |
| ADR-038 | Erreurs RFC 9457 | Validée |
| ADR-039 | ETag et If-Match | Amendée (AB08, contrôle de concurrence validé) |
| ADR-040 | OpenAPI 3.1 | Amendée (précision) |
| ADR-041 | Bootstrap du frontend | Amendée (précision) |
| ADR-042 | Helmet et protection CSRF | Validée |
| ADR-043 | Maintenance et sauvegarde avant restauration | Amendée (AB08, AB20, AB21) |
| ADR-044 | Application Insights basé sur un espace de travail | Validée |
| ADR-045 | OpenTelemetry | Validée (POC confirmé après correctif) |
| ADR-046 | Journaux JSON | Validée |
| ADR-047 | Rétention de 30 jours | Validée (AB09) |
| ADR-048 | Health check | Amendée (AB12) |
| ADR-049 | Alertes par e-mail | Validée |
| ADR-050 | Budget Cost Management | Validée |
| ADR-051 | Provisionnement par le portail Azure ou Azure CLI | Amendée (POC) |
| ADR-052 | ZIP Deploy par Azure CLI | Amendée (POC) |
| ADR-053 | Scripts PowerShell | Validée |
| ADR-054 | Versions, paquets et tags | Amendée (AB14) |
| ADR-055 | Retour arrière par paquet | Validée |
| ADR-056 | Initialisation idempotente du stockage | Validée |
| ADR-057 | Migrations versionnées | Validée |
| ADR-058 | Coût cible 20 € HT par mois | Validée |
| ADR-059 | Seuil de surveillance 25 € HT | Validée |
| ADR-060 | Revue des coûts à J+30 | Validée |
| ADR-061 | Deux tables : Configuration et Planning | Validée (AB03), amendée (AB19, AB20) |
| ADR-062 | Versements intégrés à la réservation | Validée (AB04), amendée (AB21) |
| ADR-063 | Traçabilité technique dans Application Insights | Validée (AB09) |
| ADR-064 | Anonymisation à 24 mois | Validée sur le principe (AB13), règles à valider |
| ADR-065 | Saisie préservée à l'expiration de session | Amendée (POC) |
| ADR-066 | POC Azure anticipé | Validée (AB16), réalisé |
| ADR-067 | Suppression logique et intégrité des références | Validée (AB19) |
| ADR-068 | Entité SYSTEM (état technique durable) | Validée (AB20) |
| ADR-069 | Export manuel des sauvegardes non chiffré | Validée (AB22) |
| ADR-070 | Checklists de préparation : opérations ciblées sans If-Match | Validée (V0.9.2.0, arbitrage P3) |
| ADR-071 | Tâches de l'hébergement : une entité par tâche, coche sans If-Match, empreinte dans /bootstrap | Validée (V0.9.3.0, arbitrages T1, T4, T17) |

## 1. Hébergement et infrastructure

### ADR-001 — Azure Table Storage · Validée
- **Contexte** : persistance managée pour deux utilisateurs, moins de 200 réservations par an, budget d'environ 20 € HT par mois.
- **Décision** : Azure Table Storage pour les données métier ; Azure Blob Storage pour le logo et les sauvegardes.
- **Justification** : coût quasi nul, aucun serveur de base de données à administrer, modèle préparé dès V0.2.9.0 (`tableStorageModel.ts`).
- **Conséquences** : ni jointure ni transaction entre tables ou partitions ; limites de 1 Mio par entité, 64 Kio par propriété, 252 propriétés, 100 opérations et 4 Mio par transaction.
- **À vérifier** : —

### ADR-002 — Environnement de production unique · Validée
- **Contexte** : usage privé, budget contraint.
- **Décision** : un seul environnement Azure (production). Développement, démonstration et tests en local (Azurite).
- **Justification** : un environnement permanent supplémentaire doublerait le coût sans bénéfice proportionné.
- **Conséquences** : la recette Azure se fait en 0.9.x sans données réelles ; le POC (ADR-066) est temporaire et n'est pas un environnement de développement permanent.
- **À vérifier** : —

### ADR-003 — Déploiement manuel sans CI/CD · Validée
- **Contexte** : un seul mainteneur, déploiements rares.
- **Décision** : construction et déploiement manuels depuis le poste Windows, par scripts PowerShell (ADR-053).
- **Justification** : simplicité, aucun secret de pipeline à gérer.
- **Conséquences** : les contrôles qualité sont exécutés localement avant chaque paquet ; aucun pipeline n'est introduit.
- **À vérifier** : —

### ADR-004 — Région France Central · Validée
- **Contexte** : décision des propriétaires du 6 décembre 2026 (CONFIDENTIALITE.md).
- **Décision** : toutes les ressources métier en France Central ; seules les sauvegardes sont en France South (ADR-009).
- **Justification** : localisation des données en France.
- **Conséquences** : coûts régionaux à vérifier.
- **À vérifier** : —

### ADR-005 — App Service Linux B1 · Validée (POC confirmé)
- **Contexte** : faible trafic, budget contraint.
- **Décision** : un plan App Service Linux B1, une instance, Always On, HTTPS uniquement, TLS 1.2 minimum ; Express sert le frontend compilé et l'API sur la même origine.
- **Justification** : coût maîtrisé (environ 12 à 15 € HT par mois), Easy Auth et VNet Integration disponibles.
- **Conséquences** : pas de haute disponibilité ni d'emplacement de déploiement ; interruption acceptée pendant un déploiement ; un chevauchement bref de deux processus reste possible au redémarrage (pris en compte par ADR-018).
- **À vérifier** : quotas App Service de l'abonnement de production (le bac à sable n'autorisait qu'une instance B1 ; B2 et S1 à 0).
- **POC (14 décembre 2026)** : Always On, VNet Integration et Node 24 confirmés sur B1 (`docs/analysis/POC_0.3.2.x.md`).

### ADR-006 — Express · Validée
- **Contexte** : API REST simple, équipe réduite.
- **Décision** : Express 5 en TypeScript.
- **Justification** : écosystème mature, faible abstraction, compatible avec un monolithe modulaire.
- **Conséquences** : pas de NestJS ni d'ORM. Dépendance à valider au démarrage du lot 0.3.2.0.
- **À vérifier** : —

### ADR-007 — Easy Auth Entra ID mono-locataire · Amendée (AB10, POC)
- **Contexte** : deux propriétaires, aucun besoin de gestion des comptes.
- **Décision** : Easy Auth d'App Service avec Microsoft Entra ID, application mono-locataire, affectation obligatoire des utilisateurs à l'application d'entreprise. Un seul niveau d'autorisation. Le backend vérifie en plus que l'identifiant d'objet Entra de l'utilisateur figure dans une liste de deux identités autorisées (paramètre d'application, non secret). Authentification multifacteur obligatoire, par les mécanismes Entra gratuits s'ils suffisent (paramètres de sécurité par défaut), sinon par accès conditionnel selon la licence du locataire.
- **Justification** : aucune bibliothèque d'authentification dans l'application (pas de MSAL), aucune table d'utilisateurs, défense en profondeur côté serveur.
- **Conséquences** : pas d'interface de gestion des comptes ; l'identité est lue uniquement dans les en-têtes injectés par la plateforme, jamais fournie par le client.
- **Amendement (décision du propriétaire du 15 décembre 2026, POC)** : Easy Auth en mode « anonyme autorisé » (`AllowAnonymous`), `/api/v1/health` exclu. Le backend refuse toute requête `/api` sans identité autorisée (401 RFC 9457, 403 hors liste) et redirige lui-même les pages HTML vers `/.auth/login/aad` (à réaliser en 0.4.1.0, en même temps que le passage du réglage). Easy Auth n'est activé qu'avant le premier déploiement du code (aucune fenêtre où les en-têtes d'identité seraient acceptés sans plateforme).
- **POC** : fédération par UAMI sans secret confirmée ; en-têtes `X-MS-CLIENT-PRINCIPAL-*` forgés écartés par la plateforme dans les deux modes ; mode redirection : 302 sur `/api` pour un navigateur (403 avec `X-Requested-With`), d'où l'amendement.
- **V0.4.1.0** : redirection des pages sans session vers `/.auth/login/aad` par le backend, avec retour à l'adresse demandée (chemins locaux seulement) ; `/api` toujours 401 ; fichiers statiques servis sans session (aucune donnée).
- **V0.9.0.0 (18 décembre 2026)** : Easy Auth v2 fédéré par `mps-fc-id-auth-001`, sans secret ; redirection réelle vers Microsoft Entra ID vérifiée (tests de fumée). Durcissement demandé par le propriétaire : politique d'autorisation par défaut limitée à l'application `mps-id-sso-001` (`allowedApplications`) et aux deux propriétaires (`allowedPrincipals.identities`) ; restriction au locataire assurée par l'émetteur propre au locataire (la propriété `allowedTenants` n'existe pas dans `authsettingsV2`). Conséquence : un propriétaire ajouté ou remplacé doit l'être dans Easy Auth **et** dans `ALLOWED_USER_OBJECT_IDS` (OPERATIONS_GUIDE.md).
- **Protection anti-CSRF d'Easy Auth (constat de recette du 18 décembre 2026)** : Easy Auth rejette par un 403 vide tout POST authentifié par le cookie de session venant d'un navigateur dont l'origine n'est ni dans `login.allowedExternalRedirectUrls` ni dans les origines CORS d'App Service. L'adresse publique de l'application figure donc dans ces deux listes, en plus de `PUBLIC_ORIGIN` (contrôle anti-CSRF du backend) et de l'adresse de redirection de l'inscription d'application ; tout domaine personnalisé doit être ajouté aux quatre (OPERATIONS_GUIDE.md).
- **À vérifier** : refus d'un utilisateur non affecté et MFA effective, sur le locataire des propriétaires (recette de V0.9.0.0).

### ADR-008 — VNet Integration et point de terminaison Storage Global · Validée (AB11, POC confirmé)
- **Contexte** : les comptes de stockage ne doivent pas être ouverts à tous les réseaux ; le compte de sauvegarde est dans une autre région.
- **Décision** : VNet Integration de l'App Service sur un sous-réseau délégué, point de terminaison de service `Microsoft.Storage.Global`, règles réseau des comptes limitées à ce sous-réseau. Ni point de terminaison privé, ni NAT, ni pare-feu, ni DNS privé.
- **Justification** : isolement réseau sans coût fixe supplémentaire ; Storage Global couvre l'accès entre régions.
- **Conséquences** : les opérations d'administration depuis le poste exigent une identité opérateur et une règle réseau temporaire documentée.
- **POC (14 décembre 2026)** : accès par l'UAMI aux deux comptes confirmé, y compris entre régions (France Central et North Europe) ; accès direct depuis le poste refusé par les règles réseau ; comptes sans contournement (`bypass None`) ni ouverture publique.
- **V0.9.0.0 (décision du propriétaire du 18 décembre 2026)** : VNet `mps-fc-vnet-001` en 10.100.0.0/24, sous-réseau d'intégration `mps-fc-snet-app-001` en **10.100.0.0/28** (au lieu du /26 proposé) : minimum admis par Azure lorsque le sous-réseau est créé avant l'intégration, 11 adresses utilisables, suffisant pour un plan B1 à une instance ; une montée en nombre d'instances ou de plan pourrait manquer d'adresses (limite acceptée).
- **À vérifier** : —

### ADR-009 — Sauvegardes dédiées en France South · Amendée (AB11, POC)
- **Contexte** : protection contre une suppression ou une corruption logique, et contre un incident régional.
- **Décision** : compte de stockage de sauvegarde dédié en France South, séparé du compte métier ; séparation régionale volontaire.
- **Justification** : isolement logique et géographique des sauvegardes.
- **Conséquences** : dépend d'ADR-008 ; revue uniquement si une contrainte technique ou une restriction de souscription empêche le déploiement en France South.
- **POC** : France South n'accepte pas de comptes de stockage dans l'abonnement de bac à sable, West Europe non plus (« not accepting new customers ») ; North Europe utilisée, accès inter-régions confirmé.
- **Amendement (décision du propriétaire du 15 décembre 2026)** : France South reste la cible ; sa disponibilité est vérifiée sur l'abonnement de production avant 0.9.x ; à défaut, région de repli North Europe (validée techniquement au POC).
- **V0.9.0.0 (18 décembre 2026)** : France South indisponible pour les comptes de stockage sur l'abonnement de production (validation Azure Resource Manager sans création : `LocationNotAvailableForResourceType`, région à accès restreint) ; repli **North Europe** retenu par le propriétaire, compte `mpsnestappbackup001` créé en phase C (accès par `Microsoft.Storage.Global` depuis le sous-réseau de France Central).
- **À vérifier** : —

### ADR-010 — Pas d'infrastructure as code · Validée
- **Contexte** : infrastructure réduite et stable.
- **Décision** : ni Terraform, ni Bicep, ni pipeline ; provisionnement manuel par le portail (ADR-051).
- **Justification** : coût d'apprentissage et de maintenance disproportionné.
- **Conséquences** : inventaire des ressources et de leur configuration tenu à jour sans secret (OPERATIONS_GUIDE.md).
- **À vérifier** : —

### ADR-013 — Node.js 24 LTS · Validée (POC confirmé)
- **Contexte** : le projet utilise Node 24.9.0 et npm 11.6.0.
- **Décision** : Node.js 24 LTS en local et sur App Service.
- **Justification** : une seule version d'exécution.
- **Conséquences** : la contrainte `engines` actuelle (`>=24 <25`) reste valable.
- **POC (14 décembre 2026)** : runtime `NODE|24-lts` disponible sur App Service Linux (support annoncé jusqu'en avril 2028) ; paquet construit sous Windows exécuté sous Linux.
- **À vérifier** : —

### ADR-014 — Deux identités managées (UAMI) · Validée (POC confirmé)
- **Contexte** : pas de secret dans la configuration.
- **Décision** : une UAMI pour la fédération Easy Auth, une UAMI pour l'accès du backend aux données, sélectionnée explicitement par son identifiant client.
- **Justification** : séparation des rôles, aucune clé de stockage ni secret client.
- **Conséquences** : rôles RBAC minimaux (Storage Table Data Contributor, Storage Blob Data Contributor) aux portées nécessaires ; clés partagées des comptes désactivées.
- **POC (14 décembre 2026)** : fédération Easy Auth par l'UAMI d'authentification et accès aux deux comptes par l'UAMI de données confirmés, sans secret.
- **V0.9.0.0 (décisions du propriétaire du 18 décembre 2026)** : UAMI de données `mps-fc-id-app-001`, unique pour les deux comptes de stockage (le backend n'utilise qu'un identifiant, `AZURE_CLIENT_ID`) et pour l'ingestion de la télémétrie (Monitoring Metrics Publisher, décision D3) ; UAMI d'authentification `mps-fc-id-auth-001`, créée en phase D, sans rôle Azure. Rôle sur le compte de sauvegarde : Storage Blob Data Contributor, qui permet la suppression (décision D4) ; risque compensé par la suppression réversible et le versionnement (30 jours). Aucun rôle personnalisé.
- **À vérifier** : —

### ADR-066 — POC Azure anticipé · Validée (AB16)
- **Contexte** : plusieurs ADR reposent sur des hypothèses non testées (005, 007, 008, 009, 013, 014, 045, 052).
- **Décision** : POC Azure temporaire après le lot 0.3.2.0, avant la persistance, avec le squelette du backend et aucune donnée réelle.
- **Justification** : découvrir tôt une impossibilité plutôt qu'en 0.9.x.
- **Conséquences** : coût de quelques euros (B1 facturé à l'heure) ; ressources créées, modifiées et supprimées uniquement avec l'autorisation explicite du propriétaire, selon sa nomenclature ; pas un environnement permanent.
- **À vérifier** : —
- **Réalisation** : POC exécuté le 14 décembre 2026 dans un abonnement de bac à sable ; compte rendu `docs/analysis/POC_0.3.2.x.md` ; décisions du propriétaire du 15 décembre 2026 reportées dans ADR-007, ADR-009, ADR-051, ADR-052 et ADR-065.

## 2. Organisation du code

### ADR-011 — Dépôt unique · Validée
- **Contexte** : frontend existant et backend à créer.
- **Décision** : un seul dépôt Git pour le frontend, le backend, le code partagé et la documentation.
- **Justification** : un seul historique, contrats et règles partagés sans publication de paquets.
- **Conséquences** : un seul lockfile (ADR-026).
- **À vérifier** : —

### ADR-012 — Monolithe modulaire · Validée
- **Contexte** : deux utilisateurs, un seul domaine.
- **Décision** : un seul processus Node servant l'API et le frontend, découpé en modules par domaine (ADR-028).
- **Justification** : simplicité de déploiement et d'exploitation.
- **Conséquences** : pas de microservice ni de file de messages.
- **À vérifier** : —

### ADR-026 — npm Workspaces · Validée
- **Contexte** : partager le code métier entre frontend et backend.
- **Décision** : npm Workspaces avec un lockfile unique à la racine.
- **Justification** : outil natif, aucune dépendance supplémentaire (pas de Nx).
- **Conséquences** : déplacement des sources en 0.3.1.0 ; versions SemVer valides pour les paquets (ADR-054) ; liens symboliques à éliminer du paquet déployé (ADR-035).
- **À vérifier** : résolution des dépendances entre paquets et build sous Windows (0.3.1.0).

### ADR-027 — Paquets frontend, backend et shared · Validée
- **Contexte** : séparation des responsabilités.
- **Décision** : trois paquets : `frontend/` (React, Vite), `backend/` (Express), `shared/` (types, règles métier, calculs, contrats).
- **Justification** : une seule implémentation des règles métier.
- **Conséquences** : `shared` n'importe ni React, ni le DOM, ni Express, ni Azure, ni les modules Node ; imposé par sa configuration TypeScript et par ESLint.
- **À vérifier** : —

### ADR-028 — Modules par domaine · Amendée (AB03)
- **Contexte** : organisation du backend.
- **Décision** : modules `configuration` (paramètres, plateformes, options), `reservations`, `revenues`, `assets`, `backups`, `privacy` (anonymisation), `system` (santé, identité, bootstrap, maintenance). Chaque module a ses routes, contrôleurs, services, interfaces de dépôt, implémentations et correspondances d'entités.
- **Justification** : alignement sur les deux agrégats de stockage (ADR-061).
- **Conséquences** : les contrôleurs n'accèdent jamais directement à Azure.
- **À vérifier** : —

### ADR-029 — Règles métier partagées · Validée (AB06)
- **Contexte** : le frontend contient des règles validées et testées (315 tests, dont 100 assertions historiques).
- **Décision** : les invariants bloquants, avertissements non bloquants, règles historiques d'AUD-14, calculs financiers et fiscaux, migrations et limites sont déplacés dans `shared` et réutilisés tels quels par le backend.
- **Justification** : une seule source de vérité, acquis préservés.
- **Conséquences** : le backend reste l'autorité finale ; le frontend ne calcule qu'en prévisualisation.
- **À vérifier** : —

### ADR-030 — Zod · Amendée (AB06)
- **Contexte** : `validation.ts` contient déjà les règles métier.
- **Décision** : Zod sert uniquement à la validation structurelle des contrats d'échange de l'API (corps, paramètres, réponses) et, si utile, à la génération de l'OpenAPI. Les règles métier ne sont jamais réimplémentées dans Zod.
- **Justification** : éviter deux implémentations divergentes.
- **Conséquences** : dépendance à valider au lot 0.3.2.0.
- **À vérifier** : —

### ADR-033 — Configuration technique séparée · Validée
- **Contexte** : distinguer paramètres techniques et paramètres métier.
- **Décision** : paramètres techniques dans les App Settings (`NODE_ENV`, `PORT`, `AUTH_MODE`, `AZURE_CLIENT_ID`, noms des comptes, `ALLOWED_USER_OBJECT_IDS`, `BACKUP_ENABLED`, `BACKUP_SCHEDULE`, `BACKUP_TIMEZONE`, `LOG_LEVEL`) ; paramètres métier dans la table Configuration.
- **Justification** : pas de redéploiement pour un changement métier, pas de secret dans le code.
- **Conséquences** : démarrage refusé si la configuration de production est incohérente.
- **À vérifier** : —

### ADR-035 — Paquet déployable unique · Amendée (précision du 14 décembre 2026)
- **Contexte** : intitulé ambigu (« Package unique »).
- **Décision** : un seul ZIP déployable contenant le frontend compilé et le backend compilé. Ce n'est pas un paquet npm unique : le dépôt garde trois paquets (ADR-027).
- **Justification** : un déploiement atomique de l'application.
- **Conséquences** : ZIP autonome pour Linux, sans lien symbolique. Construction décidée par le propriétaire le 14 décembre 2026 (V0.3.2.0) : Vite en mode SSR regroupe le backend, `shared` et les dépendances d'exécution (Express, Helmet, Zod) en un seul `server/server.js`, sans `node_modules` ; versions issues du lockfile. Seules les dépendances qui ne supportent pas le regroupement (instrumentation OpenTelemetry, ADR-045) seront installées à part. Paquet : `scripts/Build-Package.ps1` (`npm run package`).
- **À vérifier** : exécution sous Linux (POC) ; traitement d'OpenTelemetry (POC ou 0.3.6.0).

## 3. Données et intégrité

### ADR-015 — Quatre tables · Remplacée par ADR-061 (AB03)
- **Contexte** : proposition initiale (Reservations, Platforms, Options, Settings).
- **Décision** : abandonnée le 14 décembre 2026.
- **Justification** : une transaction Table Storage ne couvre qu'une table et une partition ; la rubrique Tarification enregistre en une fois les paramètres et les taux des plateformes.
- **Conséquences** : voir ADR-061.
- **À vérifier** : —

### ADR-016 — Partitions fixes · Amendée (AB03)
- **Contexte** : mono-hébergement (ADR-021).
- **Décision** : deux partitions fixes : `CONFIGURATION` (table Configuration) et `PLANNING` (table Planning).
- **Justification** : chaque agrégat tient dans une partition, condition des transactions atomiques.
- **Conséquences** : pas d'isolation multi-hébergement ; une commercialisation éventuelle exigerait une migration.
- **À vérifier** : —

### ADR-017 — Identifiants UUID · Amendée (AB05)
- **Contexte** : le frontend génère déjà des UUID v4 (`newId()`), mais les plateformes initiales ont des identifiants prédéfinis.
- **Décision** : UUID pour toute nouvelle entité ; identifiants prédéfinis conservés (`Airbnb`, `Booking`, `Direct`) ; identifiants historiques valides conservés lors d'un import. Le client fournit l'UUID à la création, ce qui rend la création idempotente.
- **Justification** : compatibilité avec les données et sauvegardes existantes (AUD-12).
- **Conséquences** : tout identifiant respecte les contraintes des clés Table Storage et la limite de 64 caractères.
- **À vérifier** : —

### ADR-018 — ETags, marqueurs de version et transactions · Amendée (AB08, AB20, contrôle de concurrence validé)
- **Contexte** : modifications concurrentes de deux utilisateurs ; chevauchement possible de deux processus au redémarrage.
- **Décision** : toute modification d'un agrégat est une transaction de la partition qui inclut la mise à jour conditionnelle (If-Match) de son marqueur de version : `SCHEDULE_VERSION` pour le planning, `CONFIG_VERSION` pour la configuration. Le contrôle des chevauchements de réservations lit le marqueur, vérifie toutes les réservations puis écrit ; un marqueur modifié entre-temps fait échouer la transaction, qui est relue, revalidée et rejouée un nombre limité de fois. Un mutex applicatif sérialise les écritures du processus pour limiter ces nouvelles tentatives, sans jamais être la seule garantie. Un mode maintenance persistant (entité `SYSTEM`, ADR-068) bloque les écritures pendant une restauration (ADR-043).

  Modèle validé le 14 décembre 2026 :

  | Périmètre | Contrôle de concurrence |
  |---|---|
  | Configuration globale (paramètres, plateformes, options) | ETag de `CONFIG_VERSION`, mis à jour dans la même transaction que toute modification |
  | Réservation individuelle | ETag de l'entité de réservation |
  | Intégrité du planning | ETag de `SCHEDULE_VERSION` |
  | État technique | ETag de `SYSTEM` |

  Garanties attendues : refus des modifications fondées sur une version obsolète, aucun écrasement silencieux, atomicité des modifications de configuration, intégrité du planning, respect du mode maintenance, cohérence suffisante entre les deux tables (ADR-067).
- **Justification** : garanties valables entre processus, sans mécanisme distribué supplémentaire.
- **Conséquences** : l'ETag d'une réservation contrôle les conflits de l'utilisateur ; le marqueur sérialise les écritures du planning. Une sauvegarde cohérente se fait par lecture optimiste : relire les deux marqueurs après la lecture des données et recommencer s'ils ont changé. Les références entre les deux tables relèvent d'ADR-067.
- **Réalisation (V0.3.3.0, configuration)** : chaque écriture lit l'instantané sous mutex, refuse en maintenance (503), compare la version fournie par le client (compteur de `CONFIG_VERSION`, ETag HTTP `"<n>"`) puis écrit en une transaction conditionnée par l'ETag Azure du marqueur ; un conflit entre la lecture et la transaction donne 412, sans nouvelle tentative (la version du client est alors périmée). Vérifié par un test à deux processus contre Azurite (`npm run concurrency`).
- **À vérifier** : mécanismes du planning (`SCHEDULE_VERSION`, nouvelles tentatives) et tests de concurrence des réservations (lot 0.3.4.0).

### ADR-019 — Instantané financier · Validée
- **Contexte** : décisions A6, C3 et 12.3 de la spécification des revenus.
- **Décision** : chaque réservation conserve l'instantané des tarifs, taux et règles fiscales utilisés ; un changement des paramètres ne recalcule jamais une réservation existante.
- **Justification** : historique fiable.
- **Conséquences** : le backend applique les mêmes fonctions partagées que le frontend.
- **À vérifier** : —

### ADR-020 — Repository Pattern · Amendée (AB15)
- **Contexte** : l'interface frontend `DataRepository` (AUD-10) lit et enregistre toutes les données d'un seul bloc.
- **Décision** : dépôts backend par agrégat (Configuration, Planning) avec deux implémentations : Azure Table Storage (Azurite en local) et mémoire (tests unitaires). Le frontend accède aux données par un client API asynchrone ; l'interface `DataRepository` actuelle n'est pas réutilisée telle quelle.
- **Justification** : tests rapides et indépendants du stockage.
- **Conséquences** : le dépôt LocalStorage est retiré progressivement en 0.4.x.
- **À vérifier** : —

### ADR-021 — Mono-hébergement et mono-locataire · Validée
- **Contexte** : un seul hébergement, deux propriétaires, un locataire Entra.
- **Décision** : application strictement mono-hébergement et mono-locataire.
- **Justification** : besoin réel ; la commercialisation n'est pas engagée.
- **Conséquences** : pas d'isolation par hébergement ; l'exigence correspondante de CONFIDENTIALITE.md est satisfaite par l'isolement de l'instance.
- **À vérifier** : —

### ADR-022 — Pas d'audit métier · Validée, complétée par ADR-063 (AB09)
- **Contexte** : besoin de traçabilité limité.
- **Décision** : ni table d'audit, ni interface de consultation, ni historique détaillé des modifications, ni versionnement métier des réservations.
- **Justification** : proportionnalité.
- **Conséquences** : la traçabilité technique est assurée par Application Insights (ADR-063).
- **À vérifier** : —

### ADR-023 — Production initialisée à vide (greenfield) · Amendée (AB05, AB21)
- **Contexte** : le prototype LocalStorage contient des données de test.
- **Décision** : production initialisée à vide (ADR-056), sans réservation fictive ; aucune migration automatique du LocalStorage ni reprise des données de test. L'import manuel d'un fichier de sauvegarde est conservé, avec compatibilité du format 7 si elle reste d'une complexité proportionnée.
- **Justification** : point de départ propre, sans perdre un moyen de reprise explicite.
- **Conséquences** : l'import réutilise les migrations et validations existantes (`compatibility.test.ts`). Règles d'import (AB21) : le fichier entier est validé avant toute modification des données existantes ; une réservation de plus de 50 versements ou une propriété dont la taille sérialisée dépasse les limites du service entraîne le refus de l'import, avec un message identifiant la cause ; aucune troncature ni suppression automatique.
- **À vérifier** : —

### ADR-025 — Versionnement du schéma · Amendée (AB05)
- **Contexte** : le frontend a des formats de données 1 à 7 (`migrations.ts`).
- **Décision** : `schemaVersion` sur chaque entité et dans chaque sauvegarde ; le format des sauvegardes du serveur prolonge la lignée existante (format 8 et suivants) afin de réutiliser migrations et validation.
- **Justification** : un seul format de sauvegarde, anciennes sauvegardes importables.
- **Conséquences** : toute évolution du format est une migration explicite et testée (ADR-057).
- **Amendement (V0.3.6.0, décision D2 du 17 décembre 2026)** : les sauvegardes du serveur restent au format 7, complété d'une section `server` facultative (plateformes et options supprimées, dates d'anonymisation, versions des marqueurs), pour ne pas faire migrer les données du navigateur avant l'intégration ; le format 8 est reporté en 0.4.5.0. Les entités du serveur portent `schemaVersion` 8.
- **À vérifier** : —

### ADR-061 — Deux tables : Configuration et Planning · Validée (AB03), amendée (AB19, AB20)
- **Contexte** : les opérations atomiques de l'application portent soit sur la configuration, soit sur le planning.
- **Décision** : table `Configuration`, partition `CONFIGURATION` : lignes `SETTINGS`, `PLATFORM_<id>`, `OPTION_<id>`, `CONFIG_VERSION` et `SYSTEM` (ADR-068). Les plateformes et options supprimées restent présentes (suppression logique, ADR-067). Table `Planning`, partition `PLANNING` : lignes `RESERVATION_<id>`, `SCHEDULE_VERSION`. Les paramètres sont regroupés dans une seule entité, sous réserve des limites du service ; la réservation contient ses données financières et ses versements.
- **Justification** : respect des frontières transactionnelles (une table, une partition).
- **Conséquences** : une transaction est limitée à 100 opérations et 4 Mio ; les modifications portent sur une plateforme ou une option à la fois, sauf la rubrique Tarification (au plus 50 plateformes, les paramètres et le marqueur). Modèle détaillé : DATA_MODEL.md. Remplace ADR-015.
- **À vérifier** : —

### ADR-062 — Versements intégrés à la réservation · Validée (AB04), amendée (AB21)
- **Contexte** : la décision B1 prévoyait une entité par versement.
- **Décision** : versements stockés dans une propriété JSON de l'entité de réservation ; 50 versements au plus par réservation, libellés de 200 caractères au plus ; contrôle de concurrence par l'ETag de la réservation ; taille réellement sérialisée validée avant écriture (64 Kio par propriété, 1 Mio par entité).
- **Justification** : un seul ETag, aucune entité orpheline.
- **Conséquences** : amende B1 (PROJECT.md). La limite de 50 s'applique au backend dès les lots concernés (0.3.3.0 et 0.3.4.0), par une borne propre au backend ; la limite actuelle du prototype (100, `LIMITS.payments`) reste inchangée jusqu'à son harmonisation pendant la phase 0.4.x (lot 0.4.3.0). **V0.4.3.0** : saisie limitée à 50 dans les deux modes (`MAX_PAYMENTS` de `shared`, commun au serveur) ; borne de lecture de 100 conservée jusqu'en 0.4.6 (décision D7). Import d'une sauvegarde au format 7 de plus de 50 versements : refusé (ADR-023).
- **À vérifier** : emplacement de la borne propre au backend (0.3.3.0).

### ADR-067 — Suppression logique et intégrité des références · Validée (AB19)
- **Contexte** : une plateforme ou une option utilisée ne peut pas être supprimée. La vérification lit la table Planning et la suppression écrit la table Configuration : aucune transaction ne couvre les deux, et deux processus simultanés pourraient supprimer un élément pendant qu'une réservation qui l'utilise est créée.
- **Décision** : trois états techniques pour les plateformes et les options :
  - **Active** : disponible pour les nouvelles réservations ;
  - **Désactivée** : indisponible pour les nouvelles réservations, visible dans les paramètres et l'historique ;
  - **Supprimée** : invisible dans les paramètres, indisponible pour les nouvelles réservations, conservée techniquement pour l'intégrité des références.

  Le comportement fonctionnel actuel est inchangé : un élément utilisé ne peut normalement pas être supprimé mais peut être désactivé ; une suppression autorisée par l'interface devient une suppression logique côté backend ; les réservations historiques restent consultables. La suppression logique est une protection technique, pas une modification des règles métier. Pas de verrou distribué dédié.
- **Justification** : aucune référence ne peut pointer vers un élément physiquement absent.
- **Conséquences** :
  - La suppression logique **ne suffit pas seule** contre la création concurrente d'une réservation référençant un élément en cours de suppression : un mécanisme complémentaire est défini et testé dans les lots 0.3.3.0 et 0.3.4.0.
  - Mécanisme en place (V0.3.3.0 et V0.3.4.0), sans verrou distribué : double vérification après écriture. Après une suppression logique, le backend relit le planning ; après la création ou la modification d'une réservation, il relit l'état des éléments référencés. Si l'un des deux constate une référence vers un élément supprimé, l'élément repasse à l'état Désactivée.
  - Les éléments supprimés figurent dans les sauvegardes. Leur prise en compte dans les limites (50 plateformes, 100 options) est à préciser en 0.3.3.0.
  - Le prototype actuel (suppression physique dans le LocalStorage) est inchangé jusqu'à la phase 0.4.x.
- **Réalisation (V0.3.3.0)** : propriété `state` (`active`, `disabled`, `deleted`) des entités ; éléments supprimés jamais renvoyés, identifiant non réutilisable, nom de nouveau disponible ; limites de 50 plateformes et 100 options hors éléments supprimés, 500 éléments stockés au plus par type (décision D2 du 15 décembre 2026). Première moitié du mécanisme complémentaire : relecture du planning après la suppression, remise à l'état Désactivée et 409 `IN_USE` en cas de référence (testée, y compris à deux processus pour le refus d'une suppression).
- **À vérifier** : rien. Seconde moitié en place en V0.3.4.0, testée unitairement (suppression simulée pendant l'écriture) et entre deux processus sur Azurite (`npm run concurrency`, cinq tours sans réservation référençant une plateforme supprimée ; dans ces tours, la création a toujours précédé la suppression).

### ADR-068 — Entité SYSTEM (état technique durable) · Validée (AB20)
- **Contexte** : le mode maintenance persistant (AB08), la version du schéma et l'état d'une restauration doivent être stockés de façon durable.
- **Décision** : entité technique `SYSTEM` dans la table `Configuration`, partition `CONFIGURATION`, avec son propre ETag. Elle porte notamment :
  - la version du schéma de données ;
  - le mode maintenance persistant, avec son motif et sa date d'activation ;
  - l'identifiant et l'état d'une opération de restauration ;
  - les informations nécessaires à la reprise d'une restauration interrompue ;
  - la date de dernière modification.

  Elle n'est jamais modifiable directement depuis le frontend : seul l'état de maintenance est exposé en lecture (réponses 503, bootstrap). Une restauration n'écrase jamais les informations techniques nécessaires à sa propre exécution ou à sa reprise (l'entité `SYSTEM` n'est pas restaurée depuis la sauvegarde). Le mode maintenance est respecté par les opérations concurrentes, y compris après un redémarrage du processus.
- **Justification** : réutilise une partition existante. En activant la maintenance, la restauration met aussi à jour les deux marqueurs, ce qui fait échouer toute écriture lancée avant l'activation (ADR-018).
- **Conséquences** : chaque écriture vérifie l'état système.
- **Réalisation (V0.3.3.0)** : propriétés `schemaVersion` (8), `maintenanceEnabled`, `maintenanceReason`, `maintenanceSince`, `updatedAt` ; créée par l'initialisation ; toute écriture de configuration refusée en maintenance (503 `MAINTENANCE`), état exposé par `/bootstrap` ; l'écriture de `SYSTEM` met aussi à jour `CONFIG_VERSION` (aucun point d'accès).
- **À vérifier** : propriétés et transitions de la restauration, mise à jour de `SCHEDULE_VERSION` à l'activation de la maintenance (lot 0.3.6.0).

## 4. API

### ADR-024 — Revenus calculés à la demande · Validée (AB07)
- **Contexte** : les calculs de revenus existent dans `revenue.ts`.
- **Décision** : points d'accès `GET /api/v1/revenues/summary`, `/monthly`, `/platforms` et `/details`, calculés à la demande par les fonctions partagées ; aucune table de revenus.
- **Justification** : le backend fait autorité ; aucun calcul en double.
- **Conséquences** : les exports CSV, l'impression et le partage restent produits dans le navigateur à partir des réponses de l'API. En place depuis V0.3.5.0, parité exacte avec les fonctions de `shared` vérifiée par les tests ; suivi des versements désactivé : champs d'encaissement absents et mode Encaissements refusé (409).
- **À vérifier** : —

### ADR-036 — REST JSON · Validée
- **Contexte** : client unique (frontend React).
- **Décision** : API REST, JSON en camelCase, ressources nommées en anglais.
- **Justification** : simplicité, cohérence avec les adresses du frontend.
- **Conséquences** : pas de GraphQL ni de pagination initiale.
- **À vérifier** : —

### ADR-037 — Préfixe /api/v1 · Validée
- **Contexte** : frontend et API sur la même origine.
- **Décision** : toutes les routes d'API sous `/api/v1` ; le reste sert le frontend (retour sur `index.html`).
- **Justification** : séparation claire, versionnement possible.
- **Conséquences** : la réécriture vers `index.html` exclut `/api`.
- **À vérifier** : —

### ADR-038 — Erreurs RFC 9457 · Validée
- **Contexte** : erreurs exploitables par l'interface en français.
- **Décision** : `application/problem+json` avec `type`, `title`, `status`, `detail`, `code`, `traceId` et, en cas de chevauchement, `conflicts`. L'interface traduit le `code`.
- **Justification** : format standard, aucun détail technique sensible.
- **Conséquences** : catalogue de codes tenu dans l'OpenAPI.
- **À vérifier** : —

### ADR-039 — ETag et If-Match · Amendée (AB08, contrôle de concurrence validé)
- **Contexte** : contrôle optimiste de concurrence.
- **Décision** : If-Match obligatoire sur toute modification ou suppression (428 si absent, 412 si périmé, 409 pour un conflit métier). La version de la configuration (ETag global de `CONFIG_VERSION`) protège les modifications des paramètres, plateformes et options ; l'ETag de l'entité protège chaque réservation ; `SCHEDULE_VERSION` et `SYSTEM` sont des contrôles internes au serveur, jamais fournis par le client (modèle complet dans ADR-018). Pas de joker `*`.
- **Justification** : une configuration modifiée rarement mais en plusieurs entités ; des réservations indépendantes.
- **Conséquences** : les ETags sont opaques pour le client ; le serveur préserve l'ETag du client lors de ses nouvelles tentatives. Mise en œuvre : compteurs exposés en `"<n>"`, jamais l'ETag Azure (version de la configuration en V0.3.3.0, décision D3 ; révision de chaque réservation en V0.3.4.0, décision du 17 décembre 2026). La création d'une réservation n'exige pas If-Match (identifiant fourni par le client, création rejouée : 409).
- **À vérifier** : —

### ADR-040 — OpenAPI 3.1 · Amendée (précision)
- **Contexte** : contrat entre frontend et backend.
- **Décision** : description OpenAPI 3.1 enrichie à chaque lot, jamais publiée publiquement (pas de Swagger UI en production).
- **Justification** : documentation à jour sans grand chantier final.
- **Conséquences** : chaque lot livre sa partie de l'OpenAPI.
- **À vérifier** : —

### ADR-041 — Bootstrap du frontend · Amendée (précision)
- **Contexte** : intitulé ambigu.
- **Décision** : `GET /api/v1/bootstrap` fournit au frontend ce dont il a besoin au démarrage (configuration sans réservations, version de la configuration, utilisateur, version du produit, date et heure de l'hébergement). Ce n'est pas l'initialisation du stockage, couverte par ADR-056.
- **Justification** : un seul appel au démarrage.
- **Conséquences** : les réservations sont chargées par `GET /reservations`.
- **À vérifier** : —

### ADR-042 — Helmet et protection CSRF · Validée
- **Contexte** : session Easy Auth par cookie, même origine.
- **Décision** : en-têtes de sécurité par Helmet, avec une politique de sécurité du contenu adaptée à l'application ; écritures protégées par contrôle de l'en-tête `Origin` et par un en-tête personnalisé obligatoire ; pas de CORS.
- **Justification** : protection suffisante pour une application de même origine.
- **Conséquences** : la politique de sécurité du contenu est vérifiée par les tests navigateur (couleurs en style, logo).
- **À vérifier** : —

### ADR-065 — Saisie préservée à l'expiration de session · Amendée (POC)
- **Contexte** : une session expirée pendant une saisie ne doit pas entraîner de perte silencieuse.
- **Décision** : l'API répond 401 (jamais une redirection) ; le frontend conserve la saisie en mémoire, propose de se reconnecter sans quitter la page (fenêtre ou onglet de connexion), puis rejoue l'enregistrement. Aucune persistance durable de la saisie (ni LocalStorage, ni IndexedDB) ; un éventuel stockage de session est limité à l'onglet et effacé après usage.
- **Justification** : pas de perte de données sans réintroduire de stockage local de données personnelles.
- **Conséquences** : intégré au client API (0.4.1.0).
- **Amendement (décision du propriétaire du 15 décembre 2026, POC)** : le 401 est produit par le backend, Easy Auth étant en mode « anonyme autorisé » (ADR-007) ; Easy Auth en mode redirection répond 302 aux appels `/api` d'un navigateur. Configuration testée au POC : 401 RFC 9457 sur `/api`, en-têtes d'identité forgés écartés.
- **V0.4.1.0** : client API : sur 401, une tentative silencieuse de `/.auth/refresh` puis la requête rejouée une fois ; sinon bandeau « Votre session a expiré » (décision D4) avec reconnexion dans un nouvel onglet et « Réessayer » ; saisie conservée dans la page uniquement (vérifié par les tests navigateur en mode serveur, réponses simulées). Les enregistrements eux-mêmes passent par l'API à partir de 0.4.2.
- **V0.4.2.0** : enregistrement des paramètres refusé faute de session conservé en mémoire et rejoué par « Réessayer » une fois la session rétablie (décision D6) ; saisie conservée dans la page, rien d'écrit durablement (vérifié par les tests navigateur en mode serveur).
- **V0.4.3.0** : même rejeu pour l'enregistrement d'une réservation ; en mode serveur, plus aucune donnée métier dans le navigateur (vérifié par les tests navigateur en mode serveur).
- **À vérifier** : renouvellement de session réel (`/.auth/refresh`, magasin de jetons Easy Auth), sur Azure en 0.9.x.

## 5. Développement et tests

### ADR-031 — Azurite · Amendée (AB15)
- **Contexte** : aucun environnement Azure hors production.
- **Décision** : Azurite pour le développement local, la démonstration locale (données fictives) et les tests d'intégration et navigateur. Données de démonstration et de test isolées des données de développement ordinaires.
- **Justification** : comportement proche de Table et Blob Storage, sans coût ni ressource Azure.
- **Conséquences** : les tests n'utilisent jamais les ressources de production ; le mode démonstration conserve l'horloge simulée (AUD-04), refusée en production.
- **Réalisation (V0.3.3.0, option (a) du propriétaire)** : paquet npm `azurite` 3.38.0 (dépendance de développement, version exacte, exception de sécurité dans QUALITE.md), service de table seul sur 127.0.0.1:10002, **télémétrie d'Azurite toujours désactivée** ; `npm run azurite` (persistant dans `.azurite/`, exclu de Git), démarrage en mémoire par la mise en place globale de Vitest et par les tests du serveur compilé ; isolation par préfixe de tables.
- **À vérifier** : —

### ADR-032 — Identité locale simulée · Validée
- **Contexte** : Easy Auth n'existe pas en local.
- **Décision** : identité simulée strictement locale (`AUTH_MODE`), refus de démarrer en production avec ce mode.
- **Justification** : développement et tests sans Entra.
- **Conséquences** : testée en 0.3.2.0.
- **À vérifier** : —

### ADR-034 — Vitest, Supertest et Azurite · Amendée (AB15)
- **Contexte** : stratégie de tests du backend.
- **Décision** : tests unitaires Vitest avec dépôt en mémoire ; tests d'API par Supertest ; tests de dépôts, de concurrence et de restauration contre Azurite ; tests navigateur (banc maison actuel, axe-core) contre Express et Azurite. Playwright non retenu.
- **Justification** : réutilise l'outillage existant.
- **Conséquences** : Supertest et Azurite sont des dépendances à valider ; la couverture d'au moins 90 % par fichier s'applique à `shared` et aux services du backend.
- **À vérifier** : —

## 6. Sécurité, exploitation et coûts

### ADR-043 — Maintenance et sauvegarde avant restauration · Amendée (AB08, AB20, AB21)
- **Contexte** : Table Storage n'offre pas de transaction globale.
- **Décision** : une restauration se déroule ainsi :
  1. validation complète du fichier avant toute modification (refus en bloc, avec la cause, si une réservation dépasse 50 versements ou si une propriété dépasse les limites du service, sans troncature) ;
  2. résumé et confirmation explicite ;
  3. mode maintenance persistant (écritures refusées en 503) ;
  4. sauvegarde préalable vérifiée ;
  5. restauration idempotente : écriture du contenu, puis suppression des entités absentes de la sauvegarde ;
  6. contrôle d'intégrité ;
  7. levée de la maintenance.

  Après une interruption, l'application reste en maintenance et la restauration est reprise depuis le début, ce qui est sans risque puisqu'elle est idempotente. L'entité `SYSTEM` (identifiant, état et informations de reprise) n'est jamais écrasée par la restauration.
- **Justification** : aucun état partiel exposé, pas de journal complexe.
- **Conséquences** : dépend d'ADR-068 (état système).
- **Mise en œuvre (V0.3.6.0)** : confirmation par l'empreinte du fichier analysé ; état dans `SYSTEM` (`restoreJson`) ; reprise par la planification et au démarrage ; repli sur la sauvegarde préalable après trois échecs ; anonymisation avant la levée de la maintenance.
- **À vérifier** : interruption et redémarrage testés avec la mémoire et Azurite (V0.3.6.0, réussis) ; sur Azure en 0.9.x.

### ADR-044 — Application Insights basé sur un espace de travail · Validée
- **Contexte** : supervision du backend.
- **Décision** : Application Insights relié à un espace de travail Log Analytics en France Central.
- **Justification** : offre actuelle d'Azure.
- **Conséquences** : coût d'ingestion à surveiller.
- **À vérifier** : —

### ADR-045 — OpenTelemetry · Validée (POC confirmé après correctif)
- **Contexte** : instrumentation du backend.
- **Décision** : distribution Azure Monitor OpenTelemetry côté backend uniquement ; pas de SDK dans le frontend.
- **Justification** : instrumentation standard.
- **Conséquences** : l'instrumentation exige des dépendances non regroupées : exception au regroupement complet du backend (ADR-035), installée à part dans le paquet.
- **POC (14 décembre 2026)** : fonctionnement confirmé dans le paquet Linux après correctif (c391aa9 : en module ES, l'instrumentation des requêtes entrantes exige le chargement de `node:http` par `require` après l'activation ; contrôlé par le test du serveur compilé) ; requêtes tracées sans échantillonnage et sans paramètres d'adresse. Le volet Application Insights du portail (auto-instrumentation) ne s'applique pas et n'est pas utilisé. La règle « Failure Anomalies » et le groupe d'actions « Smart Detection » créés automatiquement sont acceptés par le propriétaire (15 décembre 2026).
- **V0.3.6.0** : option `APPLICATIONINSIGHTS_AUTHENTICATION=entra` (identité managée), réglage incohérent refusé au démarrage ; exception GHSA-3v2p-hm54-8qcq réexaminée et maintenue jusqu'en 0.9.x (aucune version corrigée de la distribution, décision D5).
- **À vérifier** : ingestion par Entra sur Azure (rôle de publication, 0.9.x).

### ADR-046 — Journaux JSON · Validée
- **Contexte** : exploitation et traçabilité.
- **Décision** : journaux structurés en JSON, niveau INFO en production, DEBUG en local.
- **Justification** : requêtes simples dans Log Analytics.
- **Conséquences** : filtrage des données personnelles (ADR-063).
- **À vérifier** : —

### ADR-047 — Rétention de 30 jours · Validée (AB09)
- **Contexte** : minimisation des données.
- **Décision** : rétention de 30 jours des journaux et de la télémétrie.
- **Justification** : coût et confidentialité.
- **Conséquences** : la traçabilité technique ne dépasse pas 30 jours.
- **À vérifier** : —

### ADR-048 — Health check · Amendée (AB12)
- **Contexte** : supervision de disponibilité derrière Easy Auth.
- **Décision** : point d'accès public minimal `/api/v1/health`, exclu d'Easy Auth, qui ne renvoie que l'état global (sans donnée métier ou personnelle, nom de ressource Azure, exception ni trace). Il vérifie le stockage métier ; l'indisponibilité du stockage de sauvegarde ne le rend pas indisponible. Les diagnostics détaillés restent accessibles par les mécanismes authentifiés ou Application Insights.
- **Justification** : sonde externe et Health Check d'App Service possibles.
- **Conséquences** : cette exclusion est le seul chemin public de l'API.
- **À vérifier** : exclusion de chemin Easy Auth (POC).

### ADR-049 — Alertes par e-mail · Validée
- **Contexte** : deux propriétaires.
- **Décision** : un Action Group avec notification par e-mail.
- **Justification** : suffisant et peu coûteux.
- **Conséquences** : seuils dans MONITORING.md.
- **À vérifier** : —

### ADR-050 — Budget Cost Management · Validée
- **Contexte** : maîtrise des coûts.
- **Décision** : budget sur le groupe de ressources avec notifications à 50, 80 et 100 %.
- **Justification** : alerte sans plafond bloquant.
- **Conséquences** : —
- **À vérifier** : —

### ADR-051 — Provisionnement par le portail Azure ou Azure CLI · Amendée (POC)
- **Contexte** : pas d'IaC (ADR-010).
- **Décision** : ressources créées par le portail, selon une nomenclature définie par le propriétaire, uniquement avec son autorisation explicite.
- **Amendement (décision du propriétaire du 15 décembre 2026)** : Azure CLI autorisée, comme au POC : commandes documentées, présentées et autorisées avant exécution, sans IaC ni pipeline (ADR-010 inchangée).
- **Justification** : simplicité ; Azure CLI rend la procédure reproductible et vérifiable.
- **Conséquences** : procédure et valeurs effectives documentées dans INFRASTRUCTURE_DEPLOYMENT.md. Sous Git Bash, `MSYS_NO_PATHCONV=1` est requis.
- **À vérifier** : —

### ADR-052 — ZIP Deploy par Azure CLI · Amendée (POC)
- **Contexte** : déploiement manuel.
- **Décision** : `az webapp deploy --type zip` avec une identité Entra, authentification de base SCM et FTP désactivée.
- **Amendement (décision du propriétaire du 15 décembre 2026)** : le déploiement est effectué avec un compte de service créé à cet effet, jamais avec le compte personnel d'un propriétaire.
- **Justification** : aucun secret de publication ; séparation entre administration et déploiement.
- **Conséquences** : script `Deploy-Application.ps1`.
- **POC (14 décembre 2026)** : déploiement Entra sans authentification de base confirmé (avec le compte du propriétaire dans le bac à sable).
- **V0.9.0.0 (décisions du propriétaire du 18 décembre 2026)** : principal de service `mps-id-deploy-001`, créé par le propriétaire, avec ses rôles limités au groupe de ressources `mps-fc-main-rg-001` ; il provisionne les ressources et déploie le code (le propriétaire crée en amont le groupe de ressources, les inscriptions d'application et l'UAMI d'authentification, et configure Entra). Authentification par **secret client temporaire** : la fédération d'identité de charge de travail suppose un émetteur de jetons (pipeline ou ressource Azure) exclu par ADR-010 et par l'absence d'environnement Azure permanent. Le secret est créé par le propriétaire avec une durée courte, jamais communiqué ni versionné : le propriétaire ouvre lui-même la session Azure CLI (`az login --service-principal`) ; à la fin de chaque intervention, `az logout` et suppression du secret. Un premier secret, exposé dans une conversation, a été supprimé par le propriétaire le 18 décembre 2026 avant tout usage.
- **Phase B de V0.9.0.0** : rôles effectifs Contributor et Role Based Access Control Administrator, limités au groupe de ressources ; attribution RBAC sans condition (le principal peut attribuer tout rôle dans le groupe, risque limité par la durée de vie du secret) ; aucun droit de verrou (`Microsoft.Authorization/*/Write` exclu de Contributor) : verrou posé par le propriétaire (D5).
- **À vérifier** : —

### ADR-053 — Scripts PowerShell · Validée
- **Contexte** : poste Windows.
- **Décision** : `Build-Package.ps1`, `Deploy-Application.ps1`, `Test-Deployment.ps1`.
- **Justification** : compatibilité Windows PowerShell exigée par AGENTS.md.
- **Conséquences** : scripts créés en 0.9.x (squelette au POC).
- **V0.9.0.0 (complément du 18 décembre 2026, décision du propriétaire)** : `Sync-PlatformSettings.ps1` aligne les réglages de la plateforme (origines CORS, redirections et identités d'Easy Auth) sur `PUBLIC_ORIGIN` et `ALLOWED_USER_OBJECT_IDS` (écarts affichés, confirmation, relecture ; `-Check` sans modification) ; `Deploy-Application.ps1` l'appelle en `-Check` avant tout envoi et ne suit plus le démarrage par Azure CLI (`--track-status false`, faux négatif constaté au premier déploiement). Limite : l'application d'un écart n'a pas été exercée (plateforme déjà alignée).
- **V0.9.0.0** : `Deploy-Application.ps1` (session, abonnement et locataire attendus, paquet sans `gitDirty`, HTTPS uniquement et Easy Auth en « anonyme autorisé » vérifiés avant tout envoi, confirmation, journal local `artifacts/deployments.log`, tests de fumée) et `Test-Deployment.ps1` (requêtes anonymes : santé, en-têtes, HTTPS, 401, en-têtes forgés, redirection des pages, Easy Auth ; option `-Local` pour vérifier le script contre le serveur local). Compatibles Windows PowerShell 5.1 et PowerShell 7.
- **À vérifier** : —

### ADR-054 — Versions, paquets et tags · Amendée (AB14)
- **Contexte** : le produit utilise des versions à quatre segments, non conformes à SemVer.
- **Décision** : version du produit à quatre segments (0.3.0.0, 0.3.1.0, 1.0.0.0), portée par un manifeste applicatif ; versions SemVer valides pour les paquets npm ; paquet `MonPtiSejour-v<version>.zip` ; tags Git et incréments de version uniquement avec l'accord du propriétaire.
- **Justification** : convention du projet préservée, outils npm compatibles.
- **Conséquences** : le numéro affiché dans l'interface (aujourd'hui écrit dans `App.tsx`) proviendra du manifeste (0.3.1.0).
- **À vérifier** : —

### ADR-055 — Retour arrière par paquet · Validée
- **Contexte** : pas d'emplacement de déploiement sur B1.
- **Décision** : redéployer le ZIP précédent si le schéma est compatible ; restauration des données distincte, jamais automatique.
- **Justification** : simple et réversible.
- **Conséquences** : conserver le paquet précédent.
- **À vérifier** : —

### ADR-056 — Initialisation idempotente du stockage · Validée
- **Contexte** : production à vide (ADR-023).
- **Décision** : création idempotente des tables et conteneurs, des paramètres initiaux (`defaults` de `shared`), des plateformes prédéfinies et des marqueurs ; aucune réservation fictive.
- **Justification** : relance sans risque.
- **Conséquences** : permissions d'initialisation éventuellement portées par une identité opérateur.
- **Réalisation (V0.3.3.0, décision D4)** : au démarrage du serveur, en arrière-plan avec nouvelles tentatives (1 s à 30 s) ; santé et configuration en 503 jusqu'au succès. Paramètres, plateformes prédéfinies et `CONFIG_VERSION` en une seule transaction ; vérifiée à deux processus contre Azurite. Création des tables par l'identité managée de données à confirmer sur Azure (0.9.x), sinon identité opérateur.
- **À vérifier** : —

### ADR-057 — Migrations versionnées · Validée
- **Contexte** : évolution du schéma.
- **Décision** : migrations explicites, testées, précédées d'une sauvegarde vérifiée.
- **Justification** : continuité d'AUD-13.
- **Conséquences** : —
- **À vérifier** : —

### ADR-058 — Coût cible 20 € HT par mois · Validée
- **Contexte** : usage privé.
- **Décision** : cible de 20 € HT par mois (240 € par an).
- **Justification** : estimation de 13,20 à 22,50 € HT (COST_ESTIMATION.md).
- **Conséquences** : —
- **À vérifier** : prix régionaux.

### ADR-059 — Seuil de surveillance 25 € HT · Validée
- **Contexte** : maîtrise des coûts.
- **Décision** : seuil de surveillance de 25 € HT par mois.
- **Justification** : marge sur la cible.
- **Conséquences** : —
- **À vérifier** : —

### ADR-060 — Revue des coûts à J+30 · Validée
- **Contexte** : estimations non vérifiées.
- **Décision** : revue des coûts réels 30 jours après la mise en service.
- **Justification** : ajuster le plafond d'ingestion et les alertes.
- **Conséquences** : —
- **À vérifier** : —

### ADR-063 — Traçabilité technique dans Application Insights · Validée (AB09)
- **Contexte** : CONFIDENTIALITE.md exige que les accès et modifications soient journalisés ; ADR-022 exclut l'audit métier.
- **Décision** : événements de traçabilité pour les opérations sensibles (écritures, suppressions, imports, restaurations, sauvegardes manuelles, téléchargements de sauvegarde, anonymisation, refus d'accès), contenant l'identifiant d'objet Entra de l'utilisateur, le type d'opération, l'identifiant technique de la ressource, la date et l'heure, le résultat et l'identifiant de corrélation. Jamais de contenu de réservation, de nom de voyageur, de montant, de jeton ni de secret. Les identifiants des utilisateurs sont traités comme des données personnelles pseudonymisées. Rétention de 30 jours ; ces événements ne sont pas volontairement écartés par l'échantillonnage.
- **Justification** : traçabilité technique proportionnée, sans table d'audit.
- **Conséquences** : filtrage des adresses, exceptions et dépendances ; échantillonnage désactivé pour ces événements.
- **À vérifier** : effet du plafond quotidien d'ingestion sur ces événements (MONITORING.md).

### ADR-064 — Anonymisation à 24 mois · Validée (AB13, règles D3 et D4 du 17 décembre 2026)
- **Contexte** : décision du 6 décembre 2026 (CONFIDENTIALITE.md).
- **Décision** : traitement d'anonymisation dans le lot 0.3.6.0, idempotent et repris après interruption. Les règles détaillées doivent être validées avant leur implémentation définitive : point de départ du délai, champs concernés, notes et champs libres, données financières conservées, obligations légales, droits des personnes, effet sur les sauvegardes, réapparition après restauration.
- **Justification** : conformité aux décisions de conservation.
- **Règles validées (17 décembre 2026)** : 24 mois après la date de départ ; nom remplacé, référence, notes et libellés des versements effacés, mode d'accueil réinitialisé, motif d'un remboursement remplacé ; dates, plateforme, composition, véhicules, options, tarification et montants conservés ; date d'anonymisation interne ; anonymisation anticipée sur demande (`POST /reservations/:id/anonymize`, D4). En place depuis V0.3.6.0.
- **Conséquences** : le traitement s'exécute aussi après chaque restauration ou import, avant la levée de la maintenance (BACKUP_RESTORE.md).
- **À vérifier** : obligations légales de conservation (comptables, fiscales, taxe de séjour), par les propriétaires.

### ADR-069 — Export manuel des sauvegardes non chiffré · Validée (AB22)
- **Contexte** : CONFIDENTIALITE.md exigeait des sauvegardes locales « chiffrées ou supprimées au profit du serveur ».
- **Décision** : l'export manuel des sauvegardes au format JSON non chiffré est conservé, sans chiffrement applicatif pour le moment. Un avertissement explicite est présenté avant le téléchargement : « Ce fichier de sauvegarde peut contenir des données personnelles et financières. Il n'est pas chiffré. Veillez à le conserver dans un emplacement sécurisé et à le supprimer lorsqu'il n'est plus nécessaire. » Les réponses de téléchargement interdisent toute mise en cache (`Cache-Control: no-store`). Les sauvegardes automatiques sont chiffrées au repos par Azure Storage.
- **Justification** : la sauvegarde manuelle reste un moyen de reprise simple ; risque accepté par les propriétaires.
- **Conséquences** : exigence de CONFIDENTIALITE.md amendée ; avertissement intégré à l'interface des sauvegardes (lot 0.4.5.0) ; téléchargement tracé (ADR-063).
- **V0.4.5.0** : avertissement présenté, avec confirmation, avant chaque téléchargement d'une sauvegarde, dans les deux modes (export du navigateur en mode local, sauvegardes du serveur en mode `api`) ; vérifié par les tests navigateur.
- **À vérifier** : —

### ADR-070 — Checklists de préparation : opérations ciblées sans If-Match · Validée (V0.9.2.0, arbitrage P3)
- **Contexte** : la préparation de l'hébergement (V0.9.2.0, `docs/analysis/ANALYSE_0.9.2.0.md`) se fait souvent à deux, sur deux smartphones. Avec la convention d'ADR-039 (If-Match sur toute modification), un If-Match sur la checklist entière ferait échouer par 412 la case cochée par le second propriétaire.
- **Décision** : la checklist d'une réservation est une entité `CHECKLIST_<id>` de la partition `PLANNING`, avec son propre ETag, sans effet sur la révision de la réservation ni sur `SCHEDULE_VERSION` (P1). Ses modifications sont des opérations ciblées par tâche (`POST`, `PATCH`, `DELETE /reservations/:id/checklist/tasks[/:taskId]`), **sans If-Match** : le serveur lit l'entité, applique l'opération par la fonction pure `applyOperation` de `shared`, puis remplace l'entité en conditionnant l'écriture par l'ETag lu, et recommence en cas de conflit (5 tentatives). Valeurs absolues (`done: true/false`), ajout avec un identifiant fourni par le client, suppression sans effet si déjà faite : opérations idempotentes. Initialisation (`POST /reservations/:id/checklist`) par création conditionnelle, dans la même transaction qu'une réécriture à l'identique de la réservation conditionnée par son ETag (aucune checklist orpheline). Suppression de la checklist dans la transaction qui supprime ou anonymise la réservation.
- **Justification** : deux opérations sur des tâches différentes se composent toujours, sans perte, même entre deux processus ; sur une même tâche, la dernière l'emporte, comportement attendu pour une case à cocher.
- **Conséquences** : écart limité à ces quatre opérations, déclaré dans `openapi.test.ts` ; la checklist par défaut (`CHECKLIST_TEMPLATE`, partition `CONFIGURATION`) suit la convention (If-Match `CONFIG_VERSION`, `PUT /settings/preparation`). Vérifié par les tests unitaires, Supertest et deux processus sur Azurite (`npm run concurrency`).
- **À vérifier** : —

### ADR-071 — Tâches de l'hébergement : une entité par tâche, coche sans If-Match, empreinte dans /bootstrap · Validée (V0.9.3.0, arbitrages T1, T4, T17)
- **Contexte** : la gestion des tâches (V0.9.3.0, `docs/analysis/ANALYSE_0.9.3.0.md`) est une liste permanente, sans lien avec les réservations, utilisée sur deux appareils ; ses descriptions (5 000 caractères) et son volume (jusqu'à 1 000 tâches) excluent une entité JSON unique comme la checklist (32 000 caractères par propriété). Le badge du menu (T17) doit rester juste sur toutes les pages sans multiplier les requêtes.
- **Décision** : une entité `TASK_<id>` par tâche dans une partition `TASKS` de la table `Planning` (aucune nouvelle table ni ressource), chacune avec son ETag et une révision exposée en ETag `"<n>"` ; activation et catégories dans l'entité `TASK_SETTINGS` de la partition `CONFIGURATION` (`PUT /settings/tasks`, If-Match `CONFIG_VERSION`). Création avec l'identifiant du client, idempotente (même contenu : 200, sans doublon). **Coche et réouverture** (`POST /tasks/:id/complete`, `/reopen`) **sans If-Match** et idempotentes, appliquées à l'état le plus récent (remplacement conditionné par l'ETag lu, 5 tentatives) ; **fiche et suppression avec If-Match** (412 si la tâche a changé). Catégorie supprimée : référence ignorée (« Sans catégorie »), réécrite à la prochaine modification (T3). `/bootstrap` sert une **empreinte des tâches** calculée à la lecture (`open`, `total`, condensé FNV-1a des triplets identifiant, révision, date de modification), lue par projection en une requête : l'interface ne relit la liste que si elle diffère de l'empreinte de sa propre liste (T17-c).
- **Justification** : deux tâches différentes ne se gênent jamais ; une case cochée n'échoue pas à cause d'une autre case ; une saisie de texte n'écrase jamais en silence celle de l'autre appareil ; aucune requête périodique ni écriture de compteur supplémentaire.
- **Conséquences** : exceptions à If-Match déclarées dans `openapi.test.ts` (création, coche, réouverture) ; option de lecture par projection ajoutée à l'abstraction des partitions (contrat vérifié sur Azurite) ; une partition de plus dans les sauvegardes, la restauration et son contrôle d'intégrité. Vérifié par les tests unitaires, Supertest et deux processus sur Azurite (`npm run concurrency`).
- **À vérifier** : charge de l'empreinte observée en production (une requête projetée par contrôle et par onglet).
