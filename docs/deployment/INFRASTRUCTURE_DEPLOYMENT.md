# Infrastructure Deployment

Mise à jour : 14 décembre 2026. Provisionnement manuel par le portail Azure (ADR-010, ADR-051) : ni Terraform, ni Bicep, ni pipeline CI/CD, ni environnement de développement Azure permanent. **Aucune ressource n'est créée, modifiée ou supprimée sans l'autorisation explicite du propriétaire, qui définit la nomenclature.** Aucune procédure n'a encore été testée.

## Ordre de provisionnement (cible 0.9.x, préfiguré par le POC 0.3.2.x)

1. Groupe de ressources et budget (notifications à 50, 80 et 100 %).
2. VNet et sous-réseau délégué ; point de terminaison de service `Microsoft.Storage.Global`.
3. Compte de stockage métier (France Central) : tables `Configuration` et `Planning`, conteneur privé `assets`, protections (réseau, HTTPS, TLS 1.2, sans accès anonyme ni clé partagée).
4. Compte de stockage de sauvegarde (France South) : conteneur privé, suppression réversible, versionnement, verrou `CanNotDelete`, cycle de vie.
5. Deux UAMI et affectations RBAC minimales.
6. Log Analytics, Application Insights, Action Group.
7. Plan App Service Linux B1 et Web App : VNet Integration, App Settings, HTTPS uniquement, Always On, Node 24.
8. Inscription d'application et application d'entreprise Entra : affectation obligatoire des deux propriétaires, MFA, Easy Auth fédérée, exclusion de `/api/v1/health`.
9. Déploiement du paquet, initialisation idempotente (ADR-056), recette.

Désactiver l'authentification de base SCM et FTP dès que le déploiement par Entra est validé. Prévoir une identité opérateur pour créer tables et conteneurs si le runtime n'en a pas le droit.

## POC (lot 0.3.2.x, ADR-066)

Sous-ensemble temporaire de ces ressources, sans donnée réelle, pour vérifier les points de LLD.md. Chaque création, modification et suppression est soumise à l'autorisation du propriétaire. Les ressources sont supprimées à la fin du POC sauf décision contraire ; le POC n'est pas un environnement de développement permanent.

## Inventaire

Documenter les valeurs effectives (noms, identifiants, régions, plages d'adresses, rôles, paramètres) sans secret, dans un inventaire tenu à jour (OPERATIONS_GUIDE.md). Vérifier tous les points ouverts de LLD.md avant la production.
