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

Sous Windows, lancer les commandes depuis un répertoire courant dont la lettre de lecteur est en majuscule (`C:\...`). Dans Git Bash, `cd /c/...` vers le dossier déjà courant ne corrige pas une casse minuscule héritée ; `cd /C/...` la corrige (cause réelle des échecs intermittents de V0.4.3 à V0.4.6, établie le 17 décembre 2026). Avec `c:\...` en minuscule (cas du terminal intégré de VS Code ou d'un `cd /d c:\...`), Vitest et Vite chargent certains modules en double : tous les tests échouent avec « Cannot read properties of undefined (reading 'config') » et l'application construite peut planter (« SettingsContext absent », react-router en double dans le bundle). Constaté et reproduit le 17 décembre 2026 (V0.4.3.0) ; contrôle : `node -e "console.log(process.cwd())"`, puis `cd C:\Users\...` dans PowerShell, qui rétablit la majuscule.

Sous Windows, arrêter `npm run dev` (et tout `vite preview`) avant `npm ci` : un serveur en cours verrouille `esbuild.exe` et l'installation s'interrompt avec EPERM, laissant `node_modules` incomplet (relancer `npm ci` une fois le serveur arrêté).

`npm run format` réécrit les fichiers ; `npm run format:check` vérifie sans modifier. Ne pas utiliser `npm audit fix --force` sans analyser les changements.

## Tests navigateur (depuis V0.2.8.4)

Sans dépendance supplémentaire : Chrome ou Edge installé sur le poste, piloté en mode headless par le protocole DevTools (variable `CHROME_PATH` si le navigateur n'est pas trouvé). Profil temporaire vide : uniquement les données de démonstration.

Mode démonstration (depuis V0.2.8.5 ; servi par le serveur depuis V0.4.6.0) : `npm run dev:demo` lance l'émulateur, le serveur (tables `demo`, heure simulée `SIMULATED_NOW`) et l'application ; les données fictives (`frontend/scripts/fixtures/demonstration.json`) sont importées au premier lancement (`-- --reset` pour les rétablir) ; depuis V0.4.6.1, l'heure se règle sur l'Accueil et déplace l'heure du serveur (`PUT /api/v1/demo/clock`, absent hors heure simulée). `npm run dev` lance l'environnement normal (installation vide, horloge réelle de l'hébergement). Les tests navigateur, la capture des styles et les mesures utilisent le backend Express compilé sur Azurite (`frontend/scripts/browser/cdp.mjs`, `startServer`).

```powershell
npm run test:browser                                    # builds + suite unique contre Express et Azurite (V0.4.6.0) : test-browser.mjs (démonstration et mode normal, 52 contrôles) puis test-browser-server.mjs (mode serveur, 63 contrôles)
npm run styles:capture -- <fichier.json>                # build + capture du rendu réel de 38 vues (bureau, mobile, impression)
npm run styles:compare -- <avant.json> <après.json>     # liste chaque différence de style, position ou texte
npm run perf                                            # builds + temps de chargement et de changement de page contre le serveur (100, 1 000, 5 000 réservations importées) et taille du bundle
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
| Vitest | 5.1.2 | 315 tests (V0.2.9.7, inchangés en V0.3.1.0), dont les 100 assertions historiques migrées (`frontend/src/historical/`) ; configuration unique `vitest.config.ts` à la racine pour tous les paquets |
| @vitest/coverage-v8 | 5.1.2 | seuil de 90 % par fichier sur les modules métier, validation et persistance (`vitest.config.ts`) |
| express / helmet / zod | 5.3.0 / 8.3.1 / 4.6.7 | backend (V0.3.2.0), versions exactes, regroupées dans `backend/dist/server.js` |
| supertest | 7.3.2 | tests d'API du backend (avec @types/supertest 7.2.1, @types/express 5.0.6, @types/node 24.19.5) |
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

Mesures V0.2.9.7 (7 décembre 2026, recette finale) : `npm run perf` écrit désormais les données au format 7 avec le suivi des versements activé (cas le plus coûteux) et mesure aussi les onglets Détail des revenus et Comparaison des plateformes. Le poste était très chargé ce jour-là : deux mesures successives d'une même version varient du simple au double (Accueil à 5 000 réservations de la référence 512f3b5 : 2 765 puis 7 105 ms). Mesures alternées référence (512f3b5, V0.2.9.6 avant le réglage) / état actuel, 5 000 réservations :

| Version | Chargement | Calendrier | Réservations | Accueil | Revenus | Détail | Comparaison |
|---|---|---|---|---|---|---|---|
| Référence (1) | 2 200 ms | 72 ms | 2 665 ms | 2 765 ms | 132 ms | — | — |
| V0.2.9.7 (1) | 4 299 ms | 67 ms | 4 564 ms | 5 827 ms | 121 ms | 80 ms | 97 ms |
| Référence (2) | 2 354 ms | 66 ms | 3 153 ms | 7 105 ms | 159 ms | — | — |
| V0.2.9.7 (2) | 5 210 ms | 78 ms | 6 977 ms | 7 685 ms | 242 ms | 160 ms | 159 ms |

Autres mesures de V0.2.9.7 le même jour à 5 000 réservations : chargement 2 443 à 4 117 ms, Accueil 4 655 à 5 618 ms ; suivi des versements désactivé : mêmes valeurs (3 936 / 4 742 / 4 655 ms), le réglage n'est pas en cause. Revenus et onglets restent entre 80 et 250 ms. Mesure déterministe hors navigateur (Vitest, médiane de 7, alternée) de la lecture des données (JSON, migration, validation) de 5 000 réservations tarifées : 101 à 109 ms contre 74 à 80 ms pour la référence ; calcul des indicateurs et du total toutes années : 42 à 51 ms contre 37 à 49 ms. Le code du chargement et de l'Accueil n'a pas changé depuis la référence (seul le réglage a été ajouté) : l'écart de plusieurs secondes vient de l'environnement de mesure, comme en V0.2.9.4, l'écart d'environ 30 ms de la lecture des données n'est pas expliqué et reste négligeable devant le rendu. **À refaire sur un poste au repos** avant de conclure sur les temps absolus. Limite connue inchangée : l'Accueil et la liste rendent des milliers de lignes à 5 000 réservations (pagination ou limitation à décider si le volume le justifie ; usage réel prévu de l'ordre de 100 réservations par an). Bundle V0.2.9.7 : JavaScript 475 Ko (148 Ko compressé), CSS 35 Ko (7,6 Ko compressé).

Historique V0.2.8.0 : neutralité du formatage vérifiée sur le bundle de production (5 séparations de nœuds texte JSX, 26 espaces dans des propriétés personnalisées CSS, aucune différence de logique).

## Espaces de travail npm (depuis V0.3.1.0)

Paquets `frontend/`, `shared/` et `backend/` (vide jusqu'à V0.3.2.0), un seul `package-lock.json` à la racine. Toutes les commandes se lancent depuis la racine et délèguent au paquet concerné (`npm run dev`, `dev:demo`, `build`, `test:browser`, `perf`, `styles:*`). `npm run typecheck` vérifie chaque paquet, dont `shared` compilé sans bibliothèque DOM ni types Node (pureté), et fait partie de `npm run check`. Les builds sont produits dans `frontend/dist/` et `frontend/dist-demo/`. Avec `styles:capture` et `styles:compare`, un chemin de fichier relatif est résolu depuis `frontend/` : utiliser un chemin absolu.

**Défaut de npm 11 sur le lockfile (constaté le 14 décembre 2026).** Avec les espaces de travail, chaque `npm install` retire du lockfile les binaires optionnels de plateforme (53 entrées `@esbuild/*`, `@rollup/rollup-*`, `fsevents`), y compris ceux de Windows et de Linux : un `npm ci` ultérieur n'installerait plus esbuild, et Vite ne fonctionnerait plus. Après tout `npm install` :

1. comparer le lockfile au précédent (`git diff package-lock.json`) ;
2. si ces entrées ont disparu, les réintégrer à l'identique depuis la version commitée ;
3. supprimer `node_modules`, puis lancer `npm ci` ;
4. vérifier `npm ls` et la présence de `node_modules/@esbuild/win32-x64`.

Ne jamais commiter un lockfile auquel ces entrées manquent.

## Stratégie de tests du backend (cible, décisions du 14 décembre 2026)

Applicable au backend à partir de V0.3.2.0 (`docs/architecture/APPLICATION_ARCHITECTURE.md`, ADR-031 et ADR-034).

En place depuis V0.3.2.0 :

```powershell
npm run dev:api            # backend seul en développement (port 3000, identité simulée)
npm run check              # Vitest et couverture (backend compris), types, builds, puis démarrage réel du serveur compilé (smoke)
npm run dev                # V0.4.6.0 (anciennement dev:full, alias conservé) : Azurite, backend et frontend, Ctrl+C arrête l'ensemble ; dev:demo : démonstration
npm run openapi            # met à jour backend/openapi/openapi.json (vérifié par un test)
npm run package            # paquet ZIP dans artifacts/, extrait et démarré pour vérification ; build refusé si un module y est compilé en double
npm run bundles            # contrôle des builds présents : témoins (classes d'erreur du backend, contexte des paramètres et react-router du frontend) présents une seule fois ; inclus dans check et dans package
npm run azurite            # Azurite persistant sur 127.0.0.1 : tables 10002, Blob 10000 (V0.3.5.0), données dans .azurite/
npm run concurrency        # deux serveurs compilés sur Azurite, écritures simultanées : configuration (V0.3.3.0) et réservations (V0.3.4.0) ; inclus dans check
# V0.3.6.0 : sauvegardes (conteneur « <préfixe>backups » dans le même Azurite en local), restauration, anonymisation : tests Vitest
```

Persistance depuis V0.3.3.0 : dépôt en mémoire (tests unitaires, stockage par défaut hors production) et Azurite (tests d'intégration, développement). La mise en place globale de Vitest (`backend/scripts/vitest-azurite.mjs`) démarre Azurite en mémoire sur 127.0.0.1 (tables 10002 et, depuis V0.3.5.0, Blob 10000 ; files d'attente 10001 ouvert sans usage) et l'arrête à la fin (une instance lancée par `npm run azurite` est réutilisée) ; chaque test isole ses tables par un préfixe propre et les supprime. Le contrat des partitions et celui du dépôt de configuration sont exécutés contre la mémoire **et** contre Azurite (même comportement : ETag, 409, 412, atomicité, 100 opérations, limites de taille). `npm run check` démarre le serveur compilé avec Azurite (`smoke`) puis lance `npm run concurrency` : deux serveurs compilés sur les mêmes tables, écritures simultanées (une acceptée, l'autre 412, aucune écriture partielle), suppression d'une plateforme utilisée refusée ; depuis V0.3.4.0, chevauchements simultanés (une seule réservation créée, l'autre 409 `OVERLAP`) et suppression d'une plateforme pendant une création (aucune réservation ne référence une plateforme supprimée). Le contrat des conteneurs Blob (V0.3.5.0) est lui aussi exécuté contre la mémoire et Azurite. Le contrat des partitions couvre aussi la suppression conditionnelle (V0.3.4.0) : sur Azure, elle passe par une pierre tombale, `submitTransaction` d'`@azure/data-tables` 13.3.2 ignorant l'ETag d'une suppression. Couverture d'au moins 90 % par fichier pour `backend/src` (fichiers listés dans `vitest.config.ts`), hors `server.ts` et l'aide de test `testing/azurite.ts`. Les scripts PowerShell sont enregistrés en UTF-8 avec BOM : sans BOM, Windows PowerShell 5.1 les lit en Windows-1252 et altère les accents.

| Usage | Persistance | Outil |
|---|---|---|
| Tests unitaires (`shared`, services du backend) | Dépôt en mémoire | Vitest, couverture ≥ 90 % par fichier |
| Tests d'API | Dépôt en mémoire ou Azurite | Supertest |
| Tests d'intégration (dépôts, concurrence, restauration, reprise) | Azurite | Vitest |
| Tests navigateur, comparaison des styles, mesures | Express et Azurite (données fictives isolées) | Banc maison actuel (protocole DevTools, axe-core) |
| Développement et démonstration locaux | Azurite | `dev`, `dev:demo` |

Les tests n'utilisent jamais les ressources Azure de production. Les 315 tests actuels, dont les 100 assertions historiques et les cas financiers réels, sont conservés à l'identique lors du déplacement dans `shared`. Supertest et Azurite sont des dépendances à valider au démarrage des lots concernés.

## Exception de sécurité : GHSA-3v2p-hm54-8qcq (décision du propriétaire, 14 décembre 2026)

`npm audit` signale 2 vulnérabilités modérées en production : `@opentelemetry/instrumentation-http` 0.221.x (plage vulnérable 0.204.0 à 0.221.x, CVSS 5,8), tirée par `@azure/monitor-opentelemetry` 1.21.0, dernière version stable de la distribution, qui impose cette plage. Le défaut : les paramètres d'adresse des requêtes entrantes sont enregistrés tels quels dans la télémétrie (`url.query`). Seule la version 0.222.0 le corrige, inaccessible sans forcer les versions ; `npm audit fix --force` proposerait un retour à la distribution 1.13.0 (régression), écarté.

Traitement (option 1) : le backend retire lui-même les paramètres d'adresse de toutes les formes de l'adresse des requêtes entrantes (`backend/src/telemetry.ts`, `redactIncomingRequest`, testé), ce qu'exige de toute façon AB09 ; l'API ne transporte aucun secret dans ses adresses (session Easy Auth par cookie). Exception limitée au POC, sans aucune donnée réelle. **Réexaminée en V0.3.6.0 (17 décembre 2026)** : la distribution 1.21.0 reste la dernière publiée et impose toujours 0.221.x ; forcer 0.222.0 par `overrides` mélangerait des versions non prévues (écarté). Exception maintenue (décision D5), nouveau réexamen en 0.9.x : la mise en production est refusée si une version corrigée existe alors sans être installée. **Réexaminée en V0.9.0.0 (18 décembre 2026)** : 1.21.0 reste la dernière version stable de la distribution et impose toujours `instrumentation-http` `^0.221.0` ; aucune version corrigée n'existe. Neutralisation vérifiée en production : aucune des 1 566 requêtes enregistrées par Application Insights ne contient de paramètre d'adresse. **Exception renouvelée par le propriétaire (décision C1)** jusqu'à la publication d'une version corrigée, réexamen à chaque lot et à la revue des coûts à J+30.

## Exception de sécurité : Azurite (décision du propriétaire, 15 décembre 2026)

Azurite 3.38.0 (MIT), dépendance de développement du backend (version exacte, option (a) validée au démarrage de V0.3.3.0), ajoute 5 vulnérabilités modérées à `npm audit`, toutes en développement : `azurite`, `applicationinsights` et `@azure/ms-rest-js` (dépendances d'Azurite), `sequelize` et `uuid` (contrôle de bornes manquant lorsqu'un tampon est fourni à `uuid` v3, v5 ou v6). `npm audit` passe de 2 à 7 vulnérabilités modérées ; `npm audit --omit=dev` reste à 2 (exception GHSA-3v2p-hm54-8qcq ci-dessus), aucune vulnérabilité élevée ou critique. Installation : 375 paquets environ (209 Mo), jamais inclus dans le paquet déployé.

Traitement : Azurite n'écoute que sur `127.0.0.1`, ne traite que des données fictives (développement et tests) et n'est jamais déployé ; les défauts signalés ne s'exploitent que côté serveur Azurite. **Sa télémétrie, active par défaut, est toujours désactivée** (`--disableTelemetry`, `backend/scripts/azurite-process.mjs`). À réexaminer à chaque mise à jour d'Azurite et au plus tard en V0.9.x.

Avertissements de dépréciation affichés par `npm ci` (relevés le 17 décembre 2026, V0.4.6.0) : `dottie` 2.0.7, `uuid` 8.3.2 et `@azure/ms-rest-js` 2.7.0, dépendances indirectes d'Azurite 3.38.0 (développement uniquement) ; `@opentelemetry/sdk-trace-node`, `@opentelemetry/sdk-trace-base` et `@opentelemetry/propagator-jaeger` 2.10.0, dépendances indirectes de `@azure/monitor-opentelemetry` 1.21.0 (télémétrie, chargée seulement si configurée). Aucun n'est utilisé directement par le code ; Azurite 3.38.0 et `@azure/monitor-opentelemetry` 1.21.0 sont les dernières versions publiées : ces avertissements ne disparaîtront qu'avec une mise à jour de leurs éditeurs. `npm audit` inchangé (7 modérées, 2 avec `--omit=dev`, exceptions ci-dessus). À revoir avec les deux exceptions, au plus tard en V0.9.x.

## Validation

V0.2.8.0 validée le 5 décembre 2026 (3c22bcc, a350d93). Lots suivants : voir ROADMAP.md.

## Chargement en mode serveur (V0.4.3.0, 17 décembre 2026)
Mesure par un script temporaire (hors dépôt) : réservations fictives insérées directement dans Azurite (local), suivi des versements activé, backend compilé et frontend en mode serveur dans Chrome headless, médiane de cinq essais. 1 000 réservations : `GET /reservations` en 50 ms (1 Mo), premier rendu de l'application à 100 ms ; 5 000 réservations : 313 ms (5 Mo) et 759 ms. Comparable au mode local (environ 1,3 à 1,5 s à 5 000 réservations, section des performances) ; latence d'Azure non comprise (à mesurer en 0.9.x). Lecture partielle des réservations non nécessaire à ce stade.

## Revenus en mode serveur (V0.4.4.0, 17 décembre 2026)
Même méthode (script temporaire, Azurite local, suivi des versements activé, médiane de cinq essais) : `GET /revenues/summary` en 64 ms à 1 000 réservations et 273 ms à 5 000 ; page Revenus affichée 215 ms et 745 ms après l'ouverture, chargement de l'application compris (synthèse et mois lus en parallèle). Latence d'Azure non comprise (0.9.x).

## Incidents d'environnement : modules en double (V0.4.3.0 et V0.4.4.0)
Outre la casse de la lettre de lecteur (section Installation), Vitest échoue parfois sur tous les fichiers (« Cannot read properties of undefined (reading 'config') ») depuis `C:\` majuscule, juste après une modification de fichiers ; le passage suivant réussit le plus souvent. Si l'échec persiste, supprimer `node_modules/.vitest-cache` (cache des modules transformés de Vitest 5, recréé automatiquement) : trois passages ont alors réussi de suite le 17 décembre 2026 ; réécrire `vitest.config.ts` à l'identique l'avait aussi levé deux fois. Cause non établie (corruption de ce cache, sans chemin en minuscule ; une fois, l'écarter n'avait pas suffi). Le mode d'exécution `vmThreads` n'est pas touché, les modes `forks` et `threads` le sont. Depuis le 17 décembre 2026 (décision du propriétaire), ce cache est désactivé dans `vitest.config.ts` (`fsModuleCache: false`) ; `npm run quality` reste d'une dizaine de secondes pour les tests. Un build du backend produit pendant V0.4.4.0 contenait des modules en double (blocs `persistence` et `repository` dans `backend/dist/chunks`) : les erreurs métier y devenaient des 500 (412 attendu), sans que le test de démarrage le détecte ; reconstruit sain. En cas de comportement inexpliqué du serveur compilé, vérifier `backend/dist/chunks` (un seul bloc `persistence`) et reconstruire. Depuis le 17 décembre 2026 (décision du propriétaire), `npm run bundles` (inclus dans `npm run check` et `npm run package`) refuse un build dont un témoin apparaît plus d'une fois ; détection vérifiée sur un build dupliqué artificiellement.

## Mesures contre le serveur (V0.4.6.0, 17 décembre 2026)
`npm run perf` (backend Express compilé sur Azurite local, réservations importées par l'API, suivi des versements activé, médiane de cinq essais ; chargement initial = premier rendu, données du serveur comprises ; Revenus et onglets : jusqu'à l'affichage des chiffres lus sur le serveur) :

| Réservations | Chargement initial | Calendrier | Réservations | Accueil | Revenus | Détail des revenus | Comparaison |
|---|---|---|---|---|---|---|---|
| 100 | 127 ms | 47 ms | 81 ms | 82 ms | 67 ms | 31 ms | 30 ms |
| 1000 | 455 ms | 37 ms | 555 ms | 857 ms | 339 ms | 31 ms | 31 ms |
| 5000 | 2481 ms | 68 ms | 3941 ms | 2592 ms | 1082 ms | 30 ms | 31 ms |

Latence d'Azure non comprise (0.9.x).

## Gestion des tâches (V0.9.3.0, 20 décembre 2026)
- Tests unitaires : règles partagées (`shared/src/tasks.test.ts` : validation, recherche sans accents, filtres, tri, groupes, compteurs, badge, empreinte, liens, opérations), serveur (`backend/src/tasks/tasks.test.ts` et `backend/src/configuration/taskSettings.test.ts` : codes de réponse, idempotence, If-Match, maintenance, catégorie supprimée, empreinte de `/bootstrap`, traces sans intitulé, concurrence entre deux services, sauvegarde et restauration au format 9, erreurs du stockage simulées), contrat des partitions (lecture par projection, mémoire et Azurite), client, état partagé et édition des catégories dans l’interface ; fichiers ajoutés à la liste de couverture (≥ 90 % par fichier). 742 tests.
- `npm run concurrency` : 40 tâches cochées en même temps par deux processus (aucune perte), création rejouée simultanément (une seule tâche, 201 et 200), même tâche cochée deux fois (une seule date), deux fiches sur la même révision (200 et 412), même empreinte vue par les deux processus.
- `npm run test:browser` : 56/56 (démonstration et mode normal) et 118/118 en mode serveur, dont 22 contrôles des tâches (désactivée par défaut, rubrique et réorganisation au clavier et à la souris, création avec le seul intitulé, coche retirée après confirmation, réouverture, recherche, catégorie, cartes, fiche, conflit 412, suppression, catégorie supprimée, tableau de bord, badge du menu avec une autre session et « 99+ », smartphone 390 et 360 px, axe-core, désactivation), import des formats 1 à 9 et avertissement de suppression des tâches (T10) ; contrôle du glisser-déposer de la préparation ajouté avant l’extraction des briques communes (T13). Défaut trouvé et corrigé : « Afficher la version actuelle » après un conflit recopiait la version connue avant la fin de la relecture.
- Comparaison des styles avec la référence de V0.9.3.0 avant extraction : vues de la préparation identiques après l’extraction ; à la fin du lot, une fois retirées la carte des tâches et l’entrée « Tâches » (option `--remove`), toutes les vues existantes sont identiques, à l’écran et à l’impression, barre du smartphone à cinq entrées comprise ; seuls changent le menu des paramètres (neuf rubriques) et les nouvelles vues. Écart sans lien avec le lot : ordre de deux sauvegardes créées au même instant dans la rubrique Sauvegarde. Sous Windows, `npm run styles:capture -- <fichier> --remove "<sélecteur>"` ne transmet pas le sélecteur : lancer `node scripts/style-snapshot.mjs capture …` depuis `frontend/`.
- Mesures (Azurite local, 1 000 tâches dont 500 à réaliser) : page Tâches affichée en 0,6 s depuis le chargement de l’application, passage à « Toutes » (1 000 lignes) en 60 ms environ, tableau de bord en 0,63 s, `/bootstrap` avec l’empreinte en 47 ms, `GET /tasks` en 68 ms (409 Ko).
- `npm audit` inchangé (7 modérées, 2 avec `--omit=dev`, exceptions ci-dessus) ; aucune dépendance ajoutée.

## Préparation de l’hébergement (V0.9.2.0, 20 décembre 2026)
- Tests unitaires : règles partagées (`shared/src/checklist.test.ts`, 100 % des lignes), service, routes et dépôt du serveur (`backend/src/checklist/checklist.test.ts` : codes de réponse, indépendance du modèle, suppression sans orphelin, anonymisation, maintenance, import complet, erreurs du stockage simulées), client et édition du modèle dans l’interface ; fichiers ajoutés à la liste de couverture (≥ 90 % par fichier).
- `npm run concurrency` : initialisations simultanées par deux processus (une seule checklist), 50 tâches cochées en même temps par les deux processus (aucune perte), suppression de la réservation pendant des cases cochées (aucune checklist orpheline).
- `npm run test:browser` : 18 contrôles de la préparation en mode serveur (rubrique, résumé de la fiche sans création, initialisation à l’ouverture, case enregistrée et retrouvée, ajout, deux sessions, filtre, catégorie repliée, maintenance puis nouvel essai, smartphone sans défilement horizontal, tableau de bord, désactivation, suppression), axe-core sans violation ; import des formats 1 à 8. Fragilité corrigée dans le test d’import : le message « Données restaurées » pouvait être remplacé aussitôt par un autre ; les messages sont désormais relevés à chaque changement.
- Comparaison des styles avec 8bed4c1 : seules changent l’Accueil (bloc de préparation), la fiche (section), le menu des paramètres (huit rubriques), et les nouvelles vues ; impression de la fiche et de l’Accueil inchangée (éléments visibles identiques, la préparation n’est jamais imprimée).

