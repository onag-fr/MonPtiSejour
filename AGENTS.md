# AGENTS.md — Instructions permanentes

## Mission et sources de vérité
MonPtiSéjour est une application de gestion de réservations d'hébergements. Lire `PROJECT.md`, `TECHNICAL_AUDIT.md`, `ROADMAP.md`, `README.md`, `QUALITE.md`, `DEPLOYMENT.md`, `CONFIDENTIALITE.md` et `REVENUE_SPECIFICATION.md` avant toute intervention significative ; pour le backend, lire aussi `docs/adr/ARCHITECTURE_DECISIONS.md`, `docs/analysis/ANALYSE_0.3.0.md` et les documents de `docs/` concernés par le lot. Le code et les tests du dépôt priment pour les faits techniques ; les décisions validées par le propriétaire priment pour le périmètre. Signaler les contradictions plutôt que les résoudre silencieusement.

## Contraintes impératives
- Phase actuelle : fin de l'évolution V0.2.9.x « Tarification et revenus » (recette de V0.2.9.7 en attente) et préparation du backend 0.3.x (lot documentaire V0.3.0.0 validé le 14 décembre 2026). Le backend est approuvé dans le périmètre de `docs/` et de la section « Phase backend » de ROADMAP.md, lot par lot ; aucune implémentation avant la recette de V0.2.9.7 et l'accord explicite de démarrage de V0.3.1.0. Hors de ce périmètre : aucune nouvelle fonctionnalité ni refonte graphique sans accord explicite. Les corrections nécessaires d'accessibilité et de fiabilité sont documentées.
- Backend : strictement mono-hébergement et mono-locataire, deux propriétaires, un seul niveau d'autorisation. Respecter les ADR ; une ADR « Validée — POC » ou « Proposée » n'est pas un acquis. Toute nouvelle contradiction structurante est soumise au propriétaire, jamais tranchée seul. Identifiants : A et B (et C, R, V, H, I, E) = décisions fonctionnelles (PROJECT.md) ; AB = arbitrages de conception du backend (`docs/analysis/`, AB01 à AB22, anciennement A1 à A22) ; ADR = décisions d'architecture.
- Persistance backend : suppression logique des plateformes et options (Active, Désactivée, Supprimée) sans changer les règles métier, et jamais considérée comme seule garantie contre les écritures concurrentes (ADR-067) ; entité `SYSTEM` jamais modifiable par le frontend ni écrasée par une restauration (ADR-068) ; contrôle de concurrence : ETag global de `CONFIG_VERSION`, ETag de chaque réservation, `SCHEDULE_VERSION`, ETag de `SYSTEM` (ADR-018) ; 50 versements au plus côté backend, import refusé sans troncature au-delà (ADR-062).
- Azure : aucune création, modification ou suppression de ressource, aucune commande `az` en écriture, aucun déploiement sans autorisation explicite du propriétaire, qui définit la nomenclature. Ni Terraform ou autre IaC, ni pipeline CI/CD, ni environnement Azure de développement permanent. Les tests n'utilisent jamais les ressources de production.
- Préserver les données existantes, la clé LocalStorage, les anciennes sauvegardes et les parcours validés. Toute migration doit être explicite, testée et non destructive ; ne jamais effacer les données pour corriger une erreur.
- React, TypeScript strict, Vite, CSS existant ; privilégier les composants mutualisés. Pas de Redux ni de framework UI. Nouvelle dépendance uniquement après justification et validation du propriétaire au démarrage du lot concerné ; dépendances prévues par les ADR, à valider lot par lot : Express 5, Zod, Helmet, @azure/data-tables, @azure/storage-blob, @azure/identity, @azure/monitor-opentelemetry, Supertest, Azurite.
- Organisation cible (à partir de V0.3.1.0) : npm Workspaces `frontend/`, `backend/`, `shared/`, lockfile unique. `shared` n'importe ni React, ni le DOM, ni Express, ni Azure, ni les modules Node. Les règles métier, validations (invariants, avertissements, AUD-14), migrations et calculs financiers et fiscaux existants sont mutualisés dans `shared`, jamais réimplémentés (ni dans Zod, ni dans le backend). Le backend fait autorité. V0.3.1.0 est une restructuration purement technique : aucun changement fonctionnel, graphique, de règle métier, de calcul financier ni de limite fonctionnelle ; LocalStorage, mode démonstration et tests existants préservés et comparés avant et après ; aucun développement backend anticipé.
- Node.js 24.9.0 et npm 11.6.0 de référence. Windows PowerShell doit rester compatible. Pas de CI/CD pour le moment ; déploiement Azure manuel ultérieur.
- Interface en français, responsive desktop/mobile. Identité du produit indépendante de celle de l'hébergement. Conserver les thèmes et les comportements des badges, filtres et calendrier (filtres en listes déroulantes depuis V0.2.9.5, décision du propriétaire).
- Ne pas introduire de secrets, chaînes de connexion, données voyageurs réelles, sauvegardes privées, données Azurite ou fichiers .env sensibles dans Git. Ne pas envoyer de données personnelles à des services externes ; aucune donnée personnelle, montant, jeton ou secret dans les journaux et la télémétrie.

## Méthode de travail
1. Examiner `git status`, les sources et tests concernés ; préserver les modifications utilisateur non commitées.
2. Identifier le lot et les AUD concernés. Annoncer le plan, les risques et les décisions nécessaires ; ne pas élargir le lot sans accord.
3. Faire des changements ciblés, lisibles, sans refactorisation opportuniste. Séparer logique métier, présentation et persistance progressivement selon la roadmap. Préférer des fonctions pures et des paramètres explicites.
4. Ajouter des tests de régression pour chaque défaut corrigé. Ne jamais désactiver une règle de lint ou un test simplement pour obtenir un résultat vert. Justifier toute exception.
5. Vérifier le diff, exécuter les contrôles et mettre à jour ROADMAP.md, TECHNICAL_AUDIT.md et la documentation concernée. Ne déclarer un contrôle réussi que s'il a réellement été exécuté.
6. Fournir un bilan : fichiers modifiés, constats traités, commandes et résultats, risques restants, recette manuelle. Commits et push en avance rapide sur `origin/main` autorisés après contrôles réussis (décision du propriétaire du 5 décembre 2026, conditions détaillées dans CLAUDE.md). Ne pas forcer de push, réécrire un historique publié, réinitialiser ou supprimer des fichiers utilisateur sans autorisation explicite.

## Dépendances et qualité
Utiliser `npm ci` si le lockfile est présent et cohérent ; `npm install` uniquement pour créer ou modifier volontairement le verrouillage. Conserver `package-lock.json` dans Git. Examiner `npm audit` et `npm audit --omit=dev` avant toute correction ; pas de `npm audit fix --force` ni de mise à jour majeure aveugle. Vérifier la compatibilité des versions et des plugins.

Commandes actuelles :
```powershell
npm run format:check
npm run lint
npm run typecheck
npm run check
npm run quality
npm audit
npm audit --omit=dev
```
Ces commandes restent valables jusqu'à V0.3.1.0, qui les exécutera depuis la racine de l'espace de travail (voir `docs/architecture/APPLICATION_ARCHITECTURE.md`) ; la stratégie de tests du backend (dépôt en mémoire, Supertest, Azurite) est décrite dans QUALITE.md. `npm run format` modifie les fichiers ; l'utiliser dans le périmètre prévu. `npm run check` exécute Vitest (dont les 100 assertions historiques migrées dans `src/historical/`) et le build. `npm run quality` ajoute les contrôles de formatage et lint. Les assertions historiques sont migrées dans `src/historical/` (V0.2.8.6) : ne pas les modifier sans justification. `npm run test:browser` (Chrome/Edge requis) est à exécuter pour tout changement d'interface. Aucun résultat supposé en cas de blocage réseau ou environnemental.

## Conventions
Prettier : 2 espaces, largeur cible 100, guillemets simples, points-virgules, virgules finales. Respecter la configuration réelle du dépôt. Noms techniques explicites, composants PascalCase, fonctions camelCase. Pas de `any` ou de contournement TypeScript injustifié. Liens externes HTTP(S) validés, nouvel onglet et `noopener noreferrer`. Les filtres et bandes du calendrier gardent leurs actions propres.

## Versionnement et validation
Référence fonctionnelle V0.2.7.10 ; V0.2.8.0 validée ; V0.2.8.1 validée ; V0.2.8.2 validée ; V0.2.8.3 validée ; V0.2.8.4 validée ; V0.2.8.5 validée ; V0.2.8.6 validée : stabilisation terminée ; évolution V0.2.9.x en cours (V0.2.9.0 à V0.2.9.6 validées ; V0.2.9.7, recette finale, réalisée, recette en attente) ; V0.3.0.0 (analyse et consolidation documentaire du backend) validée le 14 décembre 2026 ; ne pas commencer V0.3.1.0 sans accord explicite. Chaque lot est validé avant le suivant. Versions du produit à quatre segments (0.3.0.0, 0.3.1.0, 1.0.0.0, décision AB14 du 14 décembre 2026), portées par un manifeste applicatif à partir de V0.3.1.0 ; les paquets npm utilisent des versions SemVer valides. Ne pas incrémenter une version ou créer un tag sans accord. Chaque lot doit être validé avant le suivant. Les tests navigateur et la recette utilisateur restent distincts des tests unitaires. Ne pas présenter le prototype local comme prêt à traiter des données réelles en production.
