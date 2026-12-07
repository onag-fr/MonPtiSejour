# QUALITE.md — Outillage et contrôles

Socle mis en place en V0.2.8.0 et complété pendant la stabilisation (jusqu'à V0.2.8.6).

## Installation sur le poste de développement

Node 24.9.0 / npm 11.6.0 (versions de référence). Le fichier `package-lock.json` est versionné : utiliser `npm ci` pour toute installation. `npm install` est réservé à une modification volontaire des dépendances.

```powershell
npm ci
npm run quality
npm audit
npm audit --omit=dev
```

Sous Windows, arrêter `npm run dev` (et tout `vite preview`) avant `npm ci` : un serveur en cours verrouille `esbuild.exe` et l'installation s'interrompt avec EPERM, laissant `node_modules` incomplet (relancer `npm ci` une fois le serveur arrêté).

`npm run format` réécrit les fichiers ; `npm run format:check` vérifie sans modifier. Ne pas utiliser `npm audit fix --force` sans analyser les changements.

## Tests navigateur (depuis V0.2.8.4)

Sans dépendance supplémentaire : Chrome ou Edge installé sur le poste, piloté en mode headless par le protocole DevTools (variable `CHROME_PATH` si le navigateur n'est pas trouvé). Profil temporaire vide : uniquement les données de démonstration.

Mode démonstration (depuis V0.2.8.5) : `npm run dev:demo` lance l'application avec les données fictives et l'horloge simulée, dans un stockage distinct des données réelles. `npm run dev` et `npm run build` produisent toujours l'application normale (installation vide, horloge réelle de l'hébergement). Les tests navigateur utilisent le build de démonstration (`dist-demo/`) et vérifient aussi le mode normal.

```powershell
npm run test:browser                                    # builds normal et démonstration + test de fumée (navigation, historique, protection, enregistrement, modes)
npm run styles:capture -- <fichier.json>                # build + capture du rendu réel de 38 vues (bureau, mobile, impression)
npm run styles:compare -- <avant.json> <après.json>     # liste chaque différence de style, position ou texte
npm run perf                                            # builds + temps de chargement et de changement de page (100, 1 000, 5 000 réservations) et taille du bundle
npm run test:coverage                                   # couverture des modules métier (seuil 90 % par fichier ; inclus dans npm run check)
```

Option `-- <fichier.json> --remove "<sélecteur>"` de `styles:capture` : retire des éléments avant la mesure (par exemple un bandeau ajouté) pour vérifier que le reste est inchangé. `styles:capture` et `styles:compare` servent à prouver qu'une réorganisation CSS ne change rien, ou à lister exactement ce qu'une correction visuelle modifie. Ces commandes ne font pas partie de `npm run quality` (navigateur requis) ; les exécuter pour tout changement d'interface. Elles ne remplacent pas la recette manuelle.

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
| Vitest | 5.1.2 | 302 tests (V0.2.9.6), dont les 100 assertions historiques migrées (`src/historical/`) |
| @vitest/coverage-v8 | 5.1.2 | seuil de 90 % par fichier sur les modules métier, validation et persistance (`vitest.config.ts`) |
| axe-core | 4.14.1 | audit d'accessibilité WCAG 2.1 A/AA des 13 pages dans `npm run test:browser` |

La série ESLint 9.x (y compris 9.39.5) est marquée non supportée par npm ; la migration vers ESLint 10 a été testée sans modification de la configuration.

## État des contrôles (6 décembre 2026, fin de stabilisation V0.2.8.6, poste Windows, Node 24.9.0, npm 11.6.0)

| Commande | Résultat |
|---|---|
| `npm ci` | réussi depuis le lockfile (installation reproductible) |
| `npm run format:check` | conforme |
| `npm run lint` | 0 erreur, 0 avertissement |
| `npm run typecheck` | réussi |
| `npm run check` | 192 tests Vitest (dont 100 assertions historiques), couverture ≥ 90 % par fichier (domaine 100 %, branches 97 % au total), build réussi |
| `npm run test:browser` | 37/37 contrôles (navigation, historique, protection, parcours complets, deux onglets, modes normal/démonstration, clavier, axe-core sans violation sur 13 pages) |
| `npm audit` / `npm audit --omit=dev` | 0 vulnérabilité |

Mesures (`npm run perf`, médiane de 5) :

| Réservations | Chargement initial | Calendrier | Réservations | Accueil |
|---|---|---|---|---|
| 100 | 53 ms | 31 ms | 41 ms | 51 ms |
| 1 000 | 254 ms | 34 ms | 296 ms | 320 ms |
| 5 000 | 1 173 ms | 52 ms | 1 447 ms | 1 490 ms |

Bundle du build normal (V0.2.8.6) : JavaScript 403 Ko (127 Ko compressé), CSS 29 Ko (6 Ko compressé).

Mesures V0.2.9.4 (7 décembre 2026, `npm run perf`, médiane de 5, réservations générées avec tarification complète et versements) :

| Réservations | Chargement initial | Calendrier | Réservations | Accueil | Revenus |
|---|---|---|---|---|---|
| 100 | 67 ms | 34 ms | 71 ms | 65 ms | 31 ms |
| 1 000 | 576 ms | 50 ms | 495 ms | 610 ms | 29 ms |
| 5 000 | 2 018 ms | 92 ms | 2 637 ms | 3 014 ms | 65 ms |

Les temps de chargement, de la liste et de l'Accueil sont plus élevés que ceux de V0.2.8.6 sur ce poste ce jour-là. Une mesure comparative de la version précédente (c3f2d28, sans menu Revenus) dans les mêmes conditions donne les mêmes valeurs (5 000 réservations : 2 169 / 2 899 / 3 058 ms), de même qu'une mesure sans données financières : l'écart vient de l'environnement de mesure ou de lots antérieurs, pas de V0.2.9.4. Mesures V0.2.9.6 (7 décembre 2026, mêmes conditions de données) : 5 000 réservations : chargement 1 284 ms, Calendrier 37 ms, Réservations 1 638 ms, Accueil 1 646 ms, Revenus 71 ms (1 000 : 281 / 36 / 321 / 347 / 37 ms ; 100 : 53 / 33 / 50 / 66 / 34 ms), soit le niveau de V0.2.8.6 : l'écart mesuré en V0.2.9.4 venait de l'environnement de mesure. Bundle V0.2.9.6 : JavaScript 474 Ko (147 Ko compressé), CSS 36 Ko (7,8 Ko compressé). Bundle V0.2.9.4 : JavaScript 465 Ko (145 Ko compressé), CSS 34 Ko (7,5 Ko compressé). Avertissement de build connu et sans effet : directives `"use client"` de React Router ignorées par Rollup.

Historique V0.2.8.0 : neutralité du formatage vérifiée sur le bundle de production (5 séparations de nœuds texte JSX, 26 espaces dans des propriétés personnalisées CSS, aucune différence de logique).

## Validation

V0.2.8.0 validée le 5 décembre 2026 (3c22bcc, a350d93). Lots suivants : voir ROADMAP.md.
