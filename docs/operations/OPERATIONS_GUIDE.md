# Operations

Mise à jour : 20 décembre 2026 (smartphones : ne pas installer l'application).

## Contrôles courants

Santé (`/api/v1/health`), erreurs, sauvegarde récente, exécution de l'anonymisation, coûts et plafond d'ingestion. Revue des coûts à J+30.

## Incidents

- Vérifier Application Insights, l'identité (Easy Auth, UAMI), les règles réseau des comptes de stockage et les dépendances. Ne jamais ouvrir le stockage à tous les réseaux.
- Échec de sauvegarde : corriger, déclencher une sauvegarde manuelle, vérifier son intégrité.
- Échec de déploiement : redéployer le paquet précédent compatible avec le schéma ; une restauration de données est une opération distincte et confirmée.
- Application restée en maintenance (restauration interrompue) : la reprise est automatique à chaque tour de la planification (15 minutes) et au redémarrage ; après trois échecs, la sauvegarde préalable est restaurée. Si `restore_failed` persiste en phase `fallback`, corriger la cause (stockage, identité, réseau) puis redémarrer l'application ; ne jamais lever la maintenance à la main sans contrôle d'intégrité (BACKUP_RESTORE.md).
- Événements à suivre (journaux JSON, V0.3.6.0) : `backup_succeeded`, `backup_failed`, `backup_storage_error`, `restore_started`, `restore_resumed`, `restore_succeeded`, `restore_failed`, `maintenance_enabled`, `maintenance_disabled`, `anonymization_completed`, `job_failed` ; aucune donnée personnelle ni montant (nombres et identifiants techniques seuls).

## Smartphones : ne pas « installer » l'application

L'application ne déclare pas de manifeste d'application web : elle n'est pas prévue pour être installée. Le 18 décembre 2026, « Installer l'application » dans Chrome sur un Redmi Note 9 Pro (Android 12, MIUI) a pourtant généré une application web (`org.chromium.webapk.<identifiant>`) que le lanceur Xiaomi (`com.miui.home`) n'a pas su lire : icônes disparues, plantage en boucle (`DeadSystemException`, `AllAppsList.updatePackage`), téléphone normal en mode sans échec. Aucune donnée n'était en cause (elles restent sur le serveur).

- Consigne : ouvrir `https://monptisejour.fr` dans le navigateur ; pour l'écran d'accueil, widget « Favoris » de Chrome ou « Ajouter à l'écran d'accueil » → « Créer un raccourci », jamais « Installer ».
- Diagnostic : si le mode sans échec fonctionne, une application installée est en cause ; l'application web n'apparaissait pas dans la liste des applications du téléphone.
- Réparation (20 décembre 2026, avec l'accord du propriétaire) : débogage USB activé sur le téléphone, outil officiel Android SDK Platform-Tools sur le poste ; lecture seule d'abord (`adb shell pm list packages` filtré sur `webapk`, `adb shell dumpsys package <paquet>` pour la date d'installation, comparée à l'heure de l'incident), puis `adb shell pm uninstall <paquet>` ; redémarrage ; autorisations de débogage révoquées et débogage USB désactivé ensuite.

## Règles

- Tester périodiquement la restauration ; cadence à valider.
- Tenir l'inventaire des noms, identifiants et paramètres, sans secret.
- Aucune donnée réelle dans les journaux, la télémétrie ou Git.
- Toute création ou modification de ressource Azure est soumise à l'autorisation du propriétaire.

## Inventaire de production (V0.9.0.0)

Nomenclature définie par le propriétaire le 18 décembre 2026 ; ressources créées pendant V0.9.0.0, phase par phase, sur autorisation. Valeurs effectives (identifiants, paramètres) complétées au fil des phases, sans aucun secret. « Propriétaire » : ressource créée ou configurée par le propriétaire.

| Ressource | Nom | Région | Créée par | Remarques |
|---|---|---|---|---|
| Groupe de ressources | `mps-fc-main-rg-001` | France Central | Propriétaire | Budget créé par le propriétaire |
| Inscription d'application et application d'entreprise (SSO) | `mps-id-sso-001` | — | Propriétaire | Fédérée avec `mps-fc-id-auth-001`, affectation obligatoire des deux propriétaires, MFA (phase G) |
| Principal de service de déploiement | `mps-id-deploy-001` | — | Propriétaire | Secret temporaire, jamais versionné (ADR-052) |
| UAMI d'authentification | `mps-fc-id-auth-001` | France Central | V0.9.0.0 (phase D) | Sans rôle Azure |
| UAMI de l'application | `mps-fc-id-app-001` | France Central | V0.9.0.0 (phase D) | Deux comptes de stockage et télémétrie (ADR-014) |
| VNet | `mps-fc-vnet-001` | France Central | V0.9.0.0 (phase C) | 10.100.0.0/24 |
| Sous-réseau d'intégration | `mps-fc-snet-app-001` | France Central | V0.9.0.0 (phase C) | 10.100.0.0/28, délégation `Microsoft.Web/serverFarms`, `Microsoft.Storage.Global` |
| Compte de stockage métier | `mpsfcstapp001` | France Central | V0.9.0.0 (phase C) | Tables `Configuration`, `Planning` ; conteneur `assets` ; deux comptes : Standard LRS, HTTPS, TLS 1.2, sans accès anonyme ni clé partagée, réseau refusé sauf le sous-réseau, sans contournement |
| Compte de stockage de sauvegarde | `mpsnestappbackup001` | North Europe | V0.9.0.0 (phase C) | Repli d'ADR-009 (France South indisponible) ; conteneur `backups` ; suppression réversible 30 jours (blobs et conteneurs), versionnement ; cycle de vie : `daily/` 30 jours, `monthly/` 365 jours, `manual/`, `pre-restore/` et `import/` 90 jours, anciennes versions 30 jours |
| Verrou du compte de sauvegarde | `CanNotDelete` | — | Propriétaire | Décision D5 (le principal de service n'en a pas le droit) ; posé le 18 décembre 2026 |
| Espace Log Analytics | `mps-fc-law-001` | France Central | V0.9.0.0 (phase E) | Rétention 30 jours |
| Application Insights | `mps-fc-appins-001` | France Central | V0.9.0.0 (phase E) | Basé sur l'espace ; authentification locale désactivée ; plafond 0,1 Go par jour |
| Groupe d'actions | `mps-fc-ag-001` (nom court `mps-alertes`) | Global | V0.9.0.0 (phase E) | Un destinataire, par e-mail |
| Règles d'alerte | `mps-fc-alert-<objet>-001` | — | V0.9.0.0 (phases F et H) | availability, http5xx, cpu, memory, backup-failed, restore-failed, backup-missing (activée après la première sauvegarde de 3 h), ingestion (90 Mo sur 24 h) |
| Paramètre de diagnostic | `mps-fc-diag-app-001` | — | V0.9.0.0 (phases F et H) | `AppServiceConsoleLogs`, `AppServicePlatformLogs`, `AppServiceHTTPLogs`, `AppServiceAuthenticationLogs` vers `mps-fc-law-001` |
| Plan App Service | `mps-fc-asp-001` | France Central | V0.9.0.0 (phase F) | Linux B1 |
| Web App | `mps-fc-app-001` | France Central | V0.9.0.0 (phase F) | Node 24 LTS, `https://mps-fc-app-001.azurewebsites.net` et domaine `https://monptisejour.fr` (certificat ajouté par le propriétaire) |

## Adresse publique ou domaine personnalisé

Depuis le 18 décembre 2026, `PUBLIC_ORIGIN` et `ALLOWED_USER_OBJECT_IDS` sont la source unique : après leur modification, `scripts/Sync-PlatformSettings.ps1 -SubscriptionId <abonnement> -TenantId <locataire>` affiche les écarts et aligne les origines CORS, les redirections autorisées et les identités d'Easy Auth (`-Check` : vérification seule, faite aussi par `Deploy-Application.ps1`). Seule l'adresse de redirection Entra reste à ajouter à la main.

Toute adresse par laquelle les propriétaires ouvrent l'application (adresse `azurewebsites.net`, domaine personnalisé avec son certificat TLS) doit figurer à quatre endroits, sinon la connexion ou les écritures échouent : `PUBLIC_ORIGIN` (paramètres de l'application, contrôle anti-CSRF du backend, plusieurs adresses séparées par des virgules) ; origines CORS d'App Service ; « Allowed external redirect URLs » d'Easy Auth (`login.allowedExternalRedirectUrls`, sans quoi Easy Auth refuse toute création par un 403 vide, ADR-007) ; adresse de redirection `https://<adresse>/.auth/login/aad/callback` de `mps-id-sso-001` (Entra, par le propriétaire). Valeurs actuelles (18 décembre 2026) : `https://mps-fc-app-001.azurewebsites.net` et `https://monptisejour.fr` (certificat TLS lié en SNI par le propriétaire ; `www.monptisejour.fr` pointe vers l'application sans y être rattaché).

## Ajout ou remplacement d'un propriétaire

Trois endroits, dans cet ordre : affectation à l'application d'entreprise `mps-id-sso-001` (Entra) ; identité ajoutée à la politique d'autorisation d'Easy Auth (`authsettingsV2`, `defaultAuthorizationPolicy.allowedPrincipals.identities`) ; Object ID ajouté à `ALLOWED_USER_OBJECT_IDS` (paramètres de l'application, redémarrage). Retrait : dans l'ordre inverse. Deux identités au plus prévues (mono-locataire, deux propriétaires).

## Déploiement d'une version

1. Le propriétaire crée un secret de courte durée pour `mps-id-deploy-001` et ouvre lui-même la session : `az login --service-principal -u <client> -p <secret> --tenant <locataire>` (le secret n'est communiqué à personne).
2. `npm run package` depuis un commit (paquet sans `gitDirty`).
3. Sauvegarde manuelle vérifiée dans l'application (sauf premier déploiement).
4. `scripts/Deploy-Application.ps1 -SubscriptionId <abonnement> -TenantId <locataire>` : contrôles, confirmation, déploiement, tests de fumée (`scripts/Test-Deployment.ps1`).
5. `az logout`, puis suppression du secret dans Entra.

Précautions (V0.9.0.0) : ne pas déployer juste après un changement des paramètres de l'application (Kudu redémarre et peut répondre 502) ; l'application s'exécute depuis le paquet (`WEBSITE_RUN_FROM_PACKAGE=1`, démarrage `node server/server.js`) ; le démarrage complet prend environ deux minutes sur B1 : relancer `Test-Deployment.ps1` une fois « Site started » visible dans `AppServicePlatformLogs`, les tests lancés par le script pouvant encore toucher l'instance précédente.
