# Application Deployment

Mise à jour : 14 décembre 2026 (arbitrage AB14 ; ADR-003, 035, 052 à 055). Windows PowerShell, Azure CLI authentifié par Entra ID, aucun pipeline.

## Construction du paquet

Scripts proposés : `Build-Package.ps1`, `Deploy-Application.ps1`, `Test-Deployment.ps1` (squelette au POC 0.3.2.x, version finale en 0.9.x).

1. `npm ci`, `npm audit`, `npm run quality`, tests navigateur, puis build.
2. Paquet unique : un ZIP autonome pour Linux, sans lien symbolique de l'espace de travail, contenant :
   - le frontend compilé dans `public/` ;
   - le backend et `shared` regroupés dans `server/` ;
   - les dépendances d'exécution compatibles Linux, installées hors regroupement.
3. Manifeste : application, version du produit, `schemaVersion`, commit Git, date de construction.

Le mode de construction et d'installation reproductible (Vite en mode SSR proposé, installation des dépendances de production) est arrêté en 0.3.2.0, avec le premier code du backend, et vérifié au POC.

## Versions (AB14, ADR-054)

- Version du produit à quatre segments (0.3.1.0, 1.0.0.0), portée par le manifeste et affichée dans l'interface.
- Versions SemVer valides pour les paquets npm (`package.json`).
- Paquet nommé `MonPtiSejour-v<version>.zip` (par exemple `MonPtiSejour-v1.0.0.0.zip`), jamais versionné dans Git.
- Incrément de version et tag Git uniquement avec l'accord du propriétaire.

## Déploiement

```powershell
az webapp deploy --resource-group $ResourceGroup --name $AppServiceName --src-path $PackagePath --type zip
```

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
