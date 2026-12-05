# V0.2.8.0 — Socle de qualité

Base : V0.2.7.10. Aucun changement fonctionnel ni de modèle de données.

## Installation sur le poste de développement

Node 24.9.0 / npm 11.6.0 (versions de référence). Le fichier `package-lock.json` est versionné : utiliser `npm ci` pour toute installation. `npm install` est réservé à une modification volontaire des dépendances.

```powershell
npm ci
npm run quality
npm audit
npm audit --omit=dev
```

`npm run format` réécrit les fichiers ; `npm run format:check` vérifie sans modifier. Ne pas utiliser `npm audit fix --force` sans analyser les changements.

## Fins de ligne

Le fichier `.gitattributes` impose LF dans le dépôt et la copie de travail (`* text=auto eol=lf`), y compris sous Windows avec `core.autocrlf=true`. Sans cette règle, un clone Windows produit des fichiers CRLF et `format:check` échoue.

## Outillage

| Outil | Version | Remarque |
|---|---|---|
| Prettier | 3.6.2 | `.prettierrc.json` : 2 espaces, largeur 100, guillemets simples, points-virgules, virgules finales |
| ESLint | 10.16.0 | configuration plate `eslint.config.mjs` inchangée |
| @eslint/js | 10.0.1 | |
| typescript-eslint | 8.74.0 | corrige les 7 vulnérabilités modérées (`minimatch`) des versions ≤ 8.72.2 |
| eslint-plugin-react-hooks | 7.1.1 | seules les règles `rules-of-hooks` et `exhaustive-deps` sont activées |
| Vitest | 5.1.2 | |

La série ESLint 9.x (y compris 9.39.5) est marquée non supportée par npm ; la migration vers ESLint 10 a été testée sans modification de la configuration.

## État des contrôles (5 décembre 2026, poste Windows, Node 24.9.0, npm 11.6.0)

| Commande | Résultat |
|---|---|
| `npm ci` | réussi, 230 paquets |
| `npm run format:check` | conforme |
| `npm run lint` | 0 erreur, 0 avertissement |
| `npm run typecheck` | réussi |
| `npm run check` | 100 assertions historiques (64 métier, 5 exports, 8 paramètres, 11 options, 12 URL), 6 tests Vitest, build réussi |
| `npm run quality` | réussi |
| `npm audit` / `npm audit --omit=dev` | 0 vulnérabilité |

Neutralité du formatage : bundle de production comparé avant/après `npm run format`. Différences limitées à 5 séparations de nœuds texte JSX (`{' '}`, texte affiché identique) et 26 espaces dans des valeurs de propriétés personnalisées CSS. Aucune différence de logique.

## Reste à valider

- Recette visuelle et fonctionnelle navigateur (desktop/mobile, thèmes, calendrier, paramètres, sauvegarde/restauration) par le propriétaire.
- Validation du lot et commits par le propriétaire.
