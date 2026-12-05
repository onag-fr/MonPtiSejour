# V0.2.8.0 — Socle de qualité (validation partielle)

Base : V0.2.7.10. Aucun changement fonctionnel ou de modèle de données prévu.

## Installation initiale sur le poste de développement

Node 24.9.0 / npm 11.6.0 (versions de référence).

```sh
npm install
npm run format
npm run lint
npm run check
npm audit
npm audit --omit=dev
npm run quality
```

Conserver le package-lock.json généré avec les sources. Pour les installations suivantes, utiliser `npm ci`. Ne pas considérer le lot validé tant que ces commandes et la recette visuelle ne sont pas réussies. Ne pas utiliser `npm audit fix --force` sans analyser les changements.

## État des contrôles

- AUD-07 : versions Node/npm déclarées, procédure documentée ; lockfile non généré (registre npm inaccessible).
- AUD-18 : première passe de formatage TypeScript avec le printer TypeScript, comparaison des sorties JavaScript normalisées avant/après cette passe ; configuration Prettier ajoutée. Le formatage Prettier complet (dont CSS et JSX) reste à exécuter.
- AUD-19 : suppression des imports inutilisés détectés et d'une constante inutilisée ; configuration ESLint TypeScript/React Hooks et scripts CommonJS ajoutée. ESLint non exécuté.
- Les cinq scripts de non-régression ont réussi après le nettoyage initial (100 assertions). Vérification finale ci-dessous.
- Vitest, build complet, audit npm et recette navigateur non exécutés : dépendances indisponibles.

Les versions des nouveaux outils sont proposées, non résolues dans cet environnement. Aucun fichier de verrouillage fictif n'est fourni. Le lot reste ouvert jusqu'à validation sur le poste de développement.
