# AGENTS.md — Instructions permanentes

## Mission et sources de vérité
MonPtiSéjour est une application de gestion de réservations d'hébergements. Lire `PROJECT.md`, `TECHNICAL_AUDIT.md`, `ROADMAP.md`, `README.md`, `QUALITE.md`, `DEPLOYMENT.md`, `CONFIDENTIALITE.md` et `REVENUE_SPECIFICATION.md` avant toute intervention significative. Le code et les tests du dépôt priment pour les faits techniques ; les décisions validées par le propriétaire priment pour le périmètre. Signaler les contradictions plutôt que les résoudre silencieusement.

## Contraintes impératives
- Phase actuelle : évolution V0.2.9.x « Tarification et revenus » (REVENUE_SPECIFICATION.md, décisions dans PROJECT.md), après la stabilisation V0.2.8.x validée le 6 décembre 2026 ; backend 0.3.x ensuite. Le gel fonctionnel et graphique est levé uniquement pour ce périmètre, lot par lot ; hors de ce périmètre : aucune nouvelle fonctionnalité ni refonte graphique sans accord explicite. Les corrections nécessaires d'accessibilité et de fiabilité sont documentées.
- Préserver les données existantes, la clé LocalStorage, les anciennes sauvegardes et les parcours validés. Toute migration doit être explicite, testée et non destructive ; ne jamais effacer les données pour corriger une erreur.
- React, TypeScript strict, Vite, CSS existant ; privilégier les composants mutualisés. Pas de Redux, framework UI, backend ou nouvelle dépendance sans justification et validation du périmètre.
- Node.js 24.9.0 et npm 11.6.0 de référence. Windows PowerShell doit rester compatible. Pas de CI/CD pour le moment ; déploiement Azure manuel ultérieur.
- Interface en français, responsive desktop/mobile. Identité du produit indépendante de celle de l'hébergement. Conserver les thèmes et les comportements des badges, filtres et calendrier (filtres en listes déroulantes depuis V0.2.9.5, décision du propriétaire).
- Ne pas introduire de secrets, données voyageurs réelles, sauvegardes privées ou fichiers .env sensibles dans Git. Ne pas envoyer de données personnelles à des services externes.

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
`npm run format` modifie les fichiers ; l'utiliser dans le périmètre prévu. `npm run check` exécute Vitest (dont les 100 assertions historiques migrées dans `src/historical/`) et le build. `npm run quality` ajoute les contrôles de formatage et lint. Les assertions historiques sont migrées dans `src/historical/` (V0.2.8.6) : ne pas les modifier sans justification. `npm run test:browser` (Chrome/Edge requis) est à exécuter pour tout changement d'interface. Aucun résultat supposé en cas de blocage réseau ou environnemental.

## Conventions
Prettier : 2 espaces, largeur cible 100, guillemets simples, points-virgules, virgules finales. Respecter la configuration réelle du dépôt. Noms techniques explicites, composants PascalCase, fonctions camelCase. Pas de `any` ou de contournement TypeScript injustifié. Liens externes HTTP(S) validés, nouvel onglet et `noopener noreferrer`. Les filtres et bandes du calendrier gardent leurs actions propres.

## Versionnement et validation
Référence fonctionnelle V0.2.7.10 ; V0.2.8.0 validée ; V0.2.8.1 validée ; V0.2.8.2 validée ; V0.2.8.3 validée ; V0.2.8.4 validée ; V0.2.8.5 validée ; V0.2.8.6 validée : stabilisation terminée ; évolution V0.2.9.x en cours (V0.2.9.0 à V0.2.9.4 validées ; V0.2.9.5 harmonisation des filtres réalisée, recette en attente ; ne pas commencer V0.2.9.6 sans accord), chaque lot validé avant le suivant. Les versions à quatre segments sont la convention actuelle du projet, pas une promesse de compatibilité SemVer standard : vérifier la compatibilité des outils avant changement. Ne pas incrémenter une version ou créer un tag sans accord. Chaque lot doit être validé avant le suivant. Les tests navigateur et la recette utilisateur restent distincts des tests unitaires. Ne pas présenter le prototype local comme prêt à traiter des données réelles en production.
