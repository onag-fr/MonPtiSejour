# Compte rendu du POC Azure — V0.3.2.x

Date : 14 décembre 2026. Statut : **réalisé ; décisions du propriétaire rendues le 15 décembre 2026 (section 8)**. Référence : ADR-066 (AB16), section « Lot en cours : V0.3.2.x » de ROADMAP.md, points à vérifier de `docs/architecture/LLD.md`.

## 1. Synthèse

Les hypothèses structurantes de l'architecture sont confirmées : Node 24 sur App Service Linux B1, paquet construit sous Windows et exécuté sous Linux, déploiement ZIP par Entra sans authentification de base, Easy Auth fédérée par une identité managée sans secret, accès aux deux comptes de stockage par identité managée, VNet Integration et `Microsoft.Storage.Global` (y compris entre régions), télémétrie OpenTelemetry filtrée.

Trois points demandent une décision du propriétaire (section 5) :

1. **ADR-065** : Easy Auth redirige (302) les appels `/api` d'un navigateur non connecté au lieu de répondre 401 ; une configuration alternative, testée, donne le 401 attendu.
2. **ADR-009** : France South n'accepte pas de comptes de stockage dans l'abonnement de bac à sable ; West Europe non plus ; North Europe utilisée pour le POC.
3. **ADR-051** : le POC a été provisionné par Azure CLI (plan validé le 14 décembre 2026), alors que l'ADR prévoit le portail.

Deux points n'ont pas pu être vérifiés : le refus d'un utilisateur non affecté et la MFA (section 4).

## 2. Contexte et périmètre

- Abonnement de bac à sable « ICM SBX », groupe de ressources `sbx-poc-icm-amo-002` fourni par le propriétaire (expiration le 13 janvier 2027), locataire Entra de bac à sable : les résultats Entra et MFA ne sont que partiellement transposables au locataire des propriétaires.
- Nomenclature du bac à sable : `sbx-<région>-<type>-mps-001`.
- Code déployé : V0.3.2.0 et phase 0 du POC (télémétrie, route de diagnostic `GET /api/v1/poc/storage` active seulement si `POC_DIAGNOSTICS=true`), puis correctif de télémétrie c391aa9. Aucune donnée réelle, aucune donnée métier.
- Exécution phase par phase par Azure CLI 2.87, chaque phase présentée (commandes comprises) et autorisée par le propriétaire avant exécution.
- Une tentative antérieure non documentée (VNet, compte de stockage, deux UAMI) a été trouvée dans le groupe et supprimée par le propriétaire avant la reprise.

## 3. Résultats par point de LLD.md

| Point | Résultat | Preuve |
|---|---|---|
| Node 24 sur App Service Linux B1 | **Confirmé** | Runtime `NODE\|24-lts` (support annoncé jusqu'en avril 2028) ; application démarrée sur le plan B1. |
| Easy Auth fédérée par UAMI | **Confirmé** | Inscription d'application sans secret client ; information d'identification fédérée faisant confiance à `sbx-fc-id-mps-auth-001` ; paramètre `OVERRIDE_USE_MI_FIC_ASSERTION_CLIENTID` ; connexion réussie par le propriétaire. |
| Authentification et affectation | **Confirmé** pour l'utilisateur affecté | Affectation obligatoire ; seul le compte du propriétaire affecté ; connexion, application et `/api/v1/me` vérifiés dans le navigateur. |
| Refus d'un utilisateur non affecté | **Non vérifié** | Aucun second compte disponible dans le locataire de bac à sable. |
| MFA | **Non vérifié** | État des paramètres de sécurité par défaut du locataire illisible avec les droits du propriétaire (Graph : droits insuffisants). |
| En-têtes d'identité non falsifiables | **Confirmé** | En-têtes `X-MS-CLIENT-PRINCIPAL-*` forgés : 401 dans les deux modes d'Easy Auth testés (la plateforme les écarte). |
| Réponse 401 sur `/api` | **Écart** | Mode « redirection » : 302 vers la connexion pour un navigateur (403 avec `X-Requested-With`). Mode « anonyme autorisé » : 401 RFC 9457 du backend. Voir 5.1. |
| Exclusion de `/api/v1/health` | **Confirmé** | 200 sans session, réponse minimale `{"status":"ok"}`. |
| Renouvellement de session | **Non vérifié** | Magasin de jetons activé ; `/.auth/refresh` à vérifier lors de l'intégration (V0.4.1.0). |
| Déploiement ZIP par Entra sans authentification de base | **Confirmé** | Stratégies `scm` et `ftp` à `allow=false` avant le déploiement ; `az webapp deploy --type zip` réussi deux fois. |
| Paquet Windows exécuté sous Linux | **Confirmé** | Paquet de 30 Mo (dont la distribution de télémétrie dans `node_modules`) démarré, frontend et API servis. |
| VNet Integration et `Microsoft.Storage.Global` | **Confirmé** | Diagnostic de stockage : 12 contrôles réussis en 6,6 s (tables et blobs du compte métier en France Central, blobs du compte de sauvegarde en North Europe), par l'UAMI de données. |
| Refus depuis un réseau non autorisé | **Confirmé (très probable)** | Accès direct aux deux comptes depuis le poste refusé par les règles réseau ; le compte du poste n'ayant aucun rôle de données, la cause réseau n'est pas isolée. |
| Disponibilité de France South | **Infirmé (bac à sable)** | France South absente des régions du fournisseur `Microsoft.Storage` pour l'abonnement ; West Europe refusée (« not accepting new customers ») ; North Europe utilisée. Voir 5.2. |
| Instrumentation Application Insights | **Confirmé après correctif** | Voir 3.1. |

### 3.1 Télémétrie

- **Défaut trouvé et corrigé** (c391aa9) : seuls les compteurs de performance arrivaient. En module ES, l'instrumentation HTTP d'OpenTelemetry (crochet CommonJS) ne s'installait jamais. Correctif : chargement de `node:http` et `node:https` par `require` après l'activation ; l'état est journalisé au démarrage (`httpInstrumented`) et contrôlé par le test du serveur compilé. Ce défaut n'était détectable que sur Azure : le POC a rempli son rôle.
- Requêtes entrantes tracées sans échantillonnage.
- **Filtrage confirmé (AB09, GHSA-3v2p-hm54-8qcq)** : requêtes `/api/v1/health?test=secret…&token=…` enregistrées avec la seule adresse sans paramètres ; aucune occurrence des paramètres de test dans les requêtes, dépendances, traces et exceptions ; propriétés sans donnée personnelle.
- Constats : le volet Application Insights de la Web App affiche « not supported for your app's runtime configuration » (auto-instrumentation du portail, non utilisée : télémétrie intégrée au paquet, ADR-045). Les requêtes envoyées juste après le redéploiement n'ont pas été tracées (cause non établie ; les suivantes le sont) : à surveiller.
- Ingestion par la clé de la chaîne de connexion (paramètre d'application, jamais versionné) : l'authentification Entra de l'ingestion demanderait une modification du code (identifiant de l'UAMI passé à la distribution) et le rôle Monitoring Metrics Publisher.
- Application Insights a créé automatiquement une règle « Failure Anomalies » et un groupe d'actions « Application Insights Smart Detection » qui notifie les rôles Monitoring Contributor et Monitoring Reader de l'abonnement. Dans un abonnement partagé, des tiers pourraient être notifiés : à désactiver ou supprimer (au plus tard au nettoyage).

### 3.2 Sécurité de la Web App

HTTPS uniquement, TLS 1.2, FTP désactivé, authentification de base SCM et FTP désactivée, Always On, VNet Integration (trafic applicatif routé par le VNet), deux UAMI attachées, aucun rôle de gestion pour les identités. Paramètres d'application sans secret, hormis la chaîne de connexion d'Application Insights.

Pendant les phases 3 et 4, une restriction d'accès par adresse a protégé l'application contre la falsification des en-têtes d'identité tant qu'Easy Auth n'était pas actif. Elle a dû être élargie à un bloc /24 de l'opérateur mobile du propriétaire (proxy d'entreprise à adresses changeantes, puis NAT d'opérateur), puis retirée après activation d'Easy Auth. **Enseignement pour 0.9.x** : activer Easy Auth avant le premier déploiement du code, ce qui supprime cette fenêtre.

## 4. Points non vérifiés

- **Refus d'un utilisateur non affecté** : à vérifier sur le locataire des propriétaires (0.9.x), ou au POC si un compte de test est créé.
- **MFA** : à vérifier sur le locataire des propriétaires (paramètres de sécurité par défaut ou accès conditionnel), avant toute donnée réelle.
- **Renouvellement de session** : à vérifier en V0.4.1.0 avec le client API.

## 5. Décisions demandées au propriétaire

### 5.1 Réponse 401 sur `/api` (ADR-065, ADR-007)

Easy Auth ne peut pas distinguer `/api` des pages : en mode « redirection », un `fetch` du frontend reçoit une redirection vers la connexion, inexploitable pour préserver la saisie.

| Option | Description | Conséquences |
|---|---|---|
| **A (recommandée)** | Easy Auth en « anonyme autorisé » (`AllowAnonymous`) ; le backend refuse toute requête sans identité (401 RFC 9457, déjà en place) et redirige lui-même les pages HTML vers `/.auth/login/aad`. | Testée au POC : 401 sur `/api`, en-têtes forgés écartés. La protection repose sur le backend (liste autorisée, déjà testée) ; petite évolution du backend (redirection des pages) à prévoir en V0.4.1.0. |
| B | Conserver la redirection ; le client API traite la redirection et le 403 comme une session expirée. | Pas de 401 exploitable, détection fragile (redirection opaque pour `fetch`) ; contredit ADR-065. |

### 5.2 Région des sauvegardes (ADR-009, AB11)

France South n'accepte pas de comptes de stockage dans l'abonnement de bac à sable. AB11 prévoit une revue seulement en cas d'impossibilité technique ou de restriction de souscription : **vérifier la disponibilité de France South sur l'abonnement de production** avant 0.9.x ; à défaut, choisir une région de repli (North Europe validée techniquement au POC). L'accès inter-régions par `Microsoft.Storage.Global` est confirmé quelle que soit la région.

### 5.3 Mode de provisionnement (ADR-051)

Le POC a été exécuté par Azure CLI, commandes présentées et autorisées phase par phase. ADR-051 prévoit le portail. Proposition : autoriser Azure CLI (commandes documentées, sans IaC ni pipeline, ADR-010 inchangée) pour 0.9.x, ce qui rend la procédure reproductible et vérifiable.

### 5.4 Autres constats pour la production

- Quotas App Service : le bac à sable n'autorisait qu'une instance B1 (B2 et S1 à 0) ; vérifier les quotas de l'abonnement de production.
- Verrou `CanNotDelete` et cycle de vie du compte de sauvegarde : non posés au POC (fin du POC, V0.3.6.0).
- Rôle de sauvegarde sans droit de suppression : non créé (rôle personnalisé), point ouvert de LLD.md.
- Azure CLI sous Git Bash : imposer `MSYS_NO_PATHCONV=1` (identifiants de ressources altérés sinon) ; l'extension `application-insights` n'est pas nécessaire (API Azure Resource Manager).

## 6. Inventaire (sans secret)

Groupe `sbx-poc-icm-amo-002`, abonnement « ICM SBX » :

| Ressource | Nom | Région | Paramètres principaux |
|---|---|---|---|
| Réseau virtuel | `sbx-fc-vnet-mps-001` | France Central | 10.100.0.0/24 ; sous-réseau `sbx-fc-snet-mps-001` 10.100.0.0/26, délégation `Microsoft.Web/serverFarms`, `Microsoft.Storage.Global` |
| Stockage métier | `sbxfcstmps001` | France Central | GPv2 LRS, HTTPS, TLS 1.2, sans accès anonyme ni clé partagée, refus par défaut sauf sous-réseau, sans contournement ; tables `Configuration`, `Planning` ; conteneur privé `assets` |
| Stockage de sauvegarde | `sbxnestmps001` | North Europe | Mêmes protections, niveau Hot ; conteneur privé `backups` ; suppression réversible 7 jours, versionnement |
| Identité managée | `sbx-fc-id-mps-data-001` | France Central | Storage Table Data Contributor et Storage Blob Data Contributor (métier), Storage Blob Data Contributor (sauvegarde) |
| Identité managée | `sbx-fc-id-mps-auth-001` | France Central | Aucun rôle ; sujet de la fédération Easy Auth |
| Plan App Service | `sbx-fc-asp-mps-001` | France Central | Linux B1, une instance |
| Web App | `sbx-fc-app-mps-001` | France Central | Node 24 LTS, Easy Auth (redirection, santé exclue), VNet Integration, deux UAMI |
| Log Analytics | `sbx-fc-log-mps-001` | France Central | Rétention 30 jours |
| Application Insights | `sbx-fc-appi-mps-001` | France Central | Basé sur l'espace de travail, rétention 30 jours |
| Règle d'alerte (automatique) | `Failure Anomalies - sbx-fc-appi-mps-001` | Globale | Créée par Application Insights |
| Groupe d'actions (automatique) | `Application Insights Smart Detection` | Globale | Notifie les rôles de supervision de l'abonnement |
| Inscription d'application Entra | `sbx-fc-app-mps-001` | Locataire de bac à sable | Mono-locataire, affectation obligatoire, fédération par `sbx-fc-id-mps-auth-001` |

Coût : plan B1 facturé à l'heure (environ 12 € HT par mois au prorata) ; stockage, réseau et supervision négligeables au volume du POC. Coût réel à relever dans Cost Management avant la suppression.

## 7. Clôture du POC (sur accord du propriétaire)

1. ~~Validation de ce compte rendu et décisions 5.1 à 5.3~~ (15 décembre 2026, section 8).
2. ~~Mise à jour des ADR concernées et de LLD.md selon les décisions~~ (15 décembre 2026).
3. ~~Retrait de la route de diagnostic (`pocDiagnostics.ts`, `azureStorageProbe.ts`, configuration `POC_DIAGNOSTICS`), commit séparé~~ (15 décembre 2026, 6d53a18).
4. ~~Suppression des ressources du groupe `sbx-poc-icm-amo-002` et de l'inscription d'application, chacune autorisée ; relevé du coût réel~~ (15 décembre 2026 : groupe supprimé avec toutes ses ressources, à la demande du propriétaire ; espace Log Analytics supprimé définitivement ; inscription d'application supprimée, récupérable 30 jours ; coût constaté d'environ 0,13 € HT avant suppression, relevé partiel).

## 8. Décisions du propriétaire (15 décembre 2026)

- **5.1** : option A retenue. Easy Auth en mode « anonyme autorisé » ; le backend répond 401 sur `/api` et redirige les pages HTML vers la connexion (réalisation en 0.4.1.0) ; Easy Auth actif avant le premier déploiement du code (ADR-007, ADR-065).
- **5.2** : France South reste la cible ; disponibilité vérifiée sur l'abonnement de production avant 0.9.x, repli North Europe (ADR-009).
- **5.3** : Azure CLI autorisée pour le provisionnement, commandes présentées et autorisées, sans IaC (ADR-051).
- **Déploiement** : effectué avec un compte de service créé à cet effet, jamais avec le compte personnel d'un propriétaire (ADR-052) ; nature du compte, protection de ses identifiants et rôle minimal à définir en 0.9.x.
- **Application Insights** : règle « Failure Anomalies » et groupe d'actions « Smart Detection » créés automatiquement acceptés (pas d'action).
