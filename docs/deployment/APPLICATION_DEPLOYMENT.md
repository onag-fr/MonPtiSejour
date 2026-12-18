# Application Deployment

Mise à jour : 14 décembre 2026 (arbitrage AB14 ; ADR-003, 035, 052 à 055). Windows PowerShell, Azure CLI authentifié par Entra ID, aucun pipeline.

## Construction du paquet

Scripts proposés : `Build-Package.ps1`, `Deploy-Application.ps1`, `Test-Deployment.ps1` (squelette au POC 0.3.2.x, version finale en 0.9.x).

1. `npm ci`, `npm audit`, `npm run quality`, tests navigateur, puis build.
2. Paquet unique : un ZIP autonome pour Linux, sans lien symbolique de l'espace de travail, contenant :
   - le frontend compilé dans `public/` ;
   - `server/server.js` : backend, `shared` et dépendances d'exécution regroupés par Vite (sans `node_modules`) ;
   - `package.json` (`npm start`).
3. Manifeste `manifest.json` : application, version du produit, `schemaVersion`, commit Git, copie de travail modifiée ou non (`gitDirty`), date de construction.

En place depuis 0.3.2.0 : `scripts/Build-Package.ps1` (`npm run package`, Windows PowerShell 5.1 et PowerShell 7 ; script en UTF-8 avec BOM) produit `artifacts/MonPtiSejour-v<version>.zip`, entrées en `/` (lisibles sous Linux), puis l'extrait et démarre réellement son serveur (`-Verify`). Un paquet construit depuis une copie de travail modifiée est signalé (`gitDirty`) : ne déployer qu'un paquet construit depuis un commit. Exécution sous Linux confirmée au POC 0.3.2.x. Depuis V0.9.0.0 : `scripts/Deploy-Application.ps1` et `scripts/Test-Deployment.ps1` (ADR-053, procédure dans OPERATIONS_GUIDE.md).

## Versions (AB14, ADR-054)

- Version du produit à quatre segments (0.3.1.0, 1.0.0.0), portée par le manifeste et affichée dans l'interface.
- Versions SemVer valides pour les paquets npm (`package.json`).
- Paquet nommé `MonPtiSejour-v<version>.zip` (par exemple `MonPtiSejour-v1.0.0.0.zip`), jamais versionné dans Git.
- Incrément de version et tag Git uniquement avec l'accord du propriétaire.

## Déploiement

```powershell
az webapp deploy --resource-group $ResourceGroup --name $AppServiceName --src-path $PackagePath --type zip
```

Le déploiement est effectué avec un compte de service créé à cet effet, jamais avec le compte personnel d'un propriétaire (ADR-052, décision du 15 décembre 2026) : principal de service `mps-id-deploy-001` à secret temporaire, session Azure CLI ouverte par le propriétaire (V0.9.0.0) ; authentification de base SCM et FTP désactivée. `Deploy-Application.ps1` refuse de déployer si l'abonnement ou le locataire diffèrent, si le paquet est `gitDirty`, si HTTPS uniquement ou Easy Auth (« anonyme autorisé ») ne sont pas actifs. Validé au POC 0.3.2.x (`docs/analysis/POC_0.3.2.x.md`).

Avant le déploiement :

- sauvegarde manuelle vérifiée ;
- vérification de la souscription et de la cible ;
- conservation du ZIP précédent ;
- confirmation manuelle.

Aucun déploiement sans l'accord du propriétaire.

Tests de fumée après le déploiement : santé, connexion avec MFA, lecture et écriture contrôlées, logo, statut des sauvegardes, absence de données personnelles dans la télémétrie.

## Interruption et retour arrière

B1 n'a pas d'emplacement de déploiement : interruption acceptée. Retour arrière par redéploiement du paquet précédent, uniquement si le schéma est compatible ; une restauration de données est une opération distincte, confirmée, jamais automatique.

## Initialisation et migrations

Initialisation idempotente sans donnée fictive (ADR-056) ; migrations versionnées explicites, précédées d'une sauvegarde vérifiée (ADR-057).
