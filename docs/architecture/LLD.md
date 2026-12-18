# Low Level Design

Mise à jour : 18 décembre 2026 (V0.9.0.0). **Nomenclature des ressources définie par le propriétaire** (inventaire : OPERATIONS_GUIDE.md). Aucune ressource n'est créée ni modifiée sans son autorisation explicite (ADR-051, ADR-066).

## Ressources

- **Groupe de ressources** : un seul, avec budget.
- **Réseau** : VNet en France Central en 10.100.0.0/24, et sous-réseau d'intégration en 10.100.0.0/28 (décision du propriétaire du 18 décembre 2026, ADR-008 : suffisant pour B1 à une instance). Délégation `Microsoft.Web/serverFarms`, point de terminaison de service `Microsoft.Storage.Global`, DNS Azure. Pas de NSG ni d'UDR spécifiques.
- **App Service** : plan Linux B1 (une instance), Always On, HTTPS uniquement, TLS 1.2 minimum, Node 24 LTS (à confirmer), VNet Integration, App Settings (APPLICATION_ARCHITECTURE.md). Authentification de base SCM et FTP désactivée si le déploiement par Entra est validé.
- **Stockage métier (France Central)** :
  - compte GPv2 Standard LRS ;
  - tables `Configuration` et `Planning` ;
  - conteneur privé `assets` ;
  - accès limité au sous-réseau, HTTPS uniquement, TLS 1.2 ;
  - accès anonyme et clés partagées désactivés.
- **Stockage de sauvegarde (North Europe : France South indisponible sur l'abonnement de production, ADR-009)** : compte GPv2 Standard LRS, niveau Hot, mêmes protections réseau ; suppression réversible, versionnement, verrou `CanNotDelete`, cycle de vie (BACKUP_RESTORE.md).
- **Identités** : UAMI d'authentification (fédération Easy Auth, sans rôle Azure) et UAMI du backend, unique pour les deux comptes (Storage Table Data Contributor et Storage Blob Data Contributor sur le compte métier ; Storage Blob Data Contributor sur le compte de sauvegarde, décision D4 de V0.9.0.0 ; Monitoring Metrics Publisher sur Application Insights pour l'ingestion par Entra). Le runtime n'a jamais le rôle Contributor de gestion.
- **Entra ID** :
  - Easy Auth en mode « anonyme autorisé », `/api/v1/health` exclu ; le backend refuse les requêtes sans identité (401) et redirige les pages HTML vers la connexion (ADR-007, ADR-065) ; Easy Auth configuré avant le premier déploiement du code ;
  - inscription d'application mono-locataire ;
  - application d'entreprise avec affectation obligatoire des deux propriétaires ;
  - authentification multifacteur par les paramètres de sécurité par défaut, ou par accès conditionnel si la licence du locataire le permet et si c'est nécessaire.
- **Supervision** : Application Insights basé sur un espace de travail, Log Analytics en France Central, Action Group par e-mail (destinataire unique, schéma d'alerte commun, nom de la ressource dans chaque notification), paramètre de diagnostic `AppServiceConsoleLogs` vers Log Analytics, budget du groupe de ressources (créé par le propriétaire).

## Points à vérifier au POC (lot 0.3.2.x)

Résultats (14 décembre 2026) : `docs/analysis/POC_0.3.2.x.md`. Confirmés : Node 24, fédération Easy Auth par UAMI, en-têtes d'identité non falsifiables, exclusion de la santé, déploiement Entra sans authentification de base, paquet Windows sous Linux, VNet Integration et `Microsoft.Storage.Global` (deux comptes, entre régions), télémétrie (après correctif). Écarts arbitrés par le propriétaire le 15 décembre 2026 : 302 au lieu de 401 sur `/api` (Easy Auth en « anonyme autorisé », ADR-007 et ADR-065), France South indisponible dans l'abonnement de bac à sable (vérification sur l'abonnement de production, repli North Europe, ADR-009) ; provisionnement par Azure CLI autorisé (ADR-051) ; déploiement par un compte de service dédié (ADR-052). Non vérifiés : refus d'un utilisateur non affecté, MFA, renouvellement de session.

- Node.js 24 disponible sur App Service Linux B1.
- Easy Auth fédérée par UAMI ; authentification et MFA effectives ; refus d'un utilisateur non affecté.
- Réponse 401 (et non redirection) sur `/api`, renouvellement de session, exclusion de `/api/v1/health`.
- Déploiement ZIP par Azure CLI avec Entra, sans authentification de base.
- Paquet construit sous Windows exécuté sous Linux : dépendances natives, démarrage, aucun lien symbolique.
- VNet Integration, point de terminaison `Microsoft.Storage.Global`, accès aux deux comptes par l'UAMI, refus depuis un réseau non autorisé.
- Disponibilité de France South dans la souscription.
- Instrumentation Application Insights (OpenTelemetry dans le paquet).

## Points à résoudre avant la production

Ces points ouverts sont **bloquants pour la mise en production**. État au 18 décembre 2026 (V0.9.0.0) entre parenthèses.

- Valider la plage d'adresses, les noms, les portées RBAC et les permissions d'initialisation (plage, noms et rôles décidés ; tables et conteneurs créés par Azure Resource Manager au provisionnement, l'initialisation de l'application restant idempotente).
- Disponibilité de France South et quotas App Service sur l'abonnement de production (France South indisponible, North Europe retenue ; B1 proposé en France Central, quota confirmé à la création).
- Compte de service de déploiement (décidé : principal de service à secret temporaire, ADR-052 ; rôles effectifs vérifiés en phase B).
- Refus d'un utilisateur non affecté et MFA sur le locataire des propriétaires.
- Vérifier les coûts régionaux, les licences Entra, les alertes et les limites de rétention et de plafond.
- Mécanismes détaillés de la suppression logique et de l'intégrité des références (AB19, 0.3.3.0 et 0.3.4.0), modèle de l'entité `SYSTEM` (AB20), cohérence des sauvegardes, reprise de restauration et ordonnanceur durable : conception dans DATA_MODEL.md et BACKUP_RESTORE.md, tests avec Azurite puis Azure.
- Rôle de sauvegarde sans suppression et risque d'écrasement (décision D4 de V0.9.0.0 : Storage Blob Data Contributor, compensé par la suppression réversible et le versionnement).
