# TECHNICAL_AUDIT.md — Registre de l'audit V0.2.7.10

Date de consolidation : 5 décembre 2026. Référence : audit technique discuté et accepté avant V0.2.8.0. Ce registre retranscrit les constats de cet audit ; il ne constitue pas une nouvelle exécution des tests. Vérifier chaque constat sur le dépôt courant avant correction. P1 = prioritaire, P2 = important, P3 = amélioration. Les statuts ne sont clos qu'après preuve de validation.

| ID | Priorité | Constat et risque | Remédiation / critère de validation | Lot |
|---|---|---|---|---|
| AUD-01 | P1 | Validation des sauvegardes insuffisante ; données incohérentes et exceptions sur éléments null | Validation structurelle robuste, identifiants uniques, dates, références, chevauchements ; distinguer invariants et règles historiques ; tests d'import | 0.2.8.1 |
| AUD-02 | P1 | Écrasement possible entre onglets | Révision et détection de conflit ; sérialiser les écritures lorsque possible, refuser les états obsolètes ; test multi-onglets | 0.2.8.2 |
| AUD-03 | P1 | Stockage invalide bloque l'accès à la restauration | Écran de récupération, export brut, restauration valide, réinitialisation confirmée sans écrasement automatique | 0.2.8.1 |
| AUD-04 | P1 | Horloge de démonstration fixe | Horloge réelle, simulation explicite réservée aux tests/démo, fuseau de l'hébergement et tests DST | 0.2.8.5 |
| AUD-05 | P1 | Réservations fictives initialisées automatiquement | Installation réelle vide ; données fictives isolées et mode démo explicite | 0.2.8.5 |
| AUD-06 | P1 | Données personnelles en clair dans LocalStorage et JSON ; absence d'authentification | Préparer exigences de confidentialité, rétention, accès et sauvegardes ; finaliser côté Azure avant production | 0.2.8.5 puis backend |
| AUD-07 | P1 | Absence de lockfile et installations non reproductibles | Lockfile commité, npm ci, versions Node/npm, audit dépendances et installation propre validée | 0.2.8.0 |
| AUD-08 | P2 | Responsabilités concentrées dans main.tsx et SettingsPage.tsx | Découper pages, fonctionnalités et orchestration sans régression | 0.2.8.2 |
| AUD-09 | P2 | Paramètres globaux mutables et état React parallèle | Contexte React et règles passées explicitement aux fonctions métier | 0.2.8.2 |
| AUD-10 | P2 | Couplage direct à LocalStorage | Interface Repository, implémentation locale testée, future implémentation API | 0.2.8.2 |
| AUD-11 | P2 | Navigation pilotée par état plutôt que routes | React Router, historique, liens profonds et routes de paramètres ; tester retour navigateur | 0.2.8.3 |
| AUD-12 | P2 | Identifiants de réservation Date.now() | UUID et migration transparente des identifiants numériques, références préservées | 0.2.8.1 |
| AUD-13 | P2 | schemaVersion 1 malgré évolutions | Migrations explicites, successives, testées et indépendantes de la version applicative | 0.2.8.1 |
| AUD-14 | P2 | Modification administrative d'une réservation historique potentiellement bloquée par nouvelles règles | Distinguer modifications administratives et changements de capacité/dates ; tests historiques | 0.2.8.1 |
| AUD-15 | P2 | Hypothèses spécifiques au gîte codées en dur | Utiliser les paramètres existants, textes génériques et durée minimale dynamique | 0.2.8.4 |
| AUD-16 | P2 | Import sans limites techniques suffisantes | Bornes raisonnables de taille fichier, collections, chaînes et valeurs ; rejet propre | 0.2.8.1 |
| AUD-17 | P2 | Confidentialité des exports non homogène | Masquer les champs sensibles par défaut selon parcours, inclusion explicite si nécessaire ; conserver protection CSV | 0.2.8.4 |
| AUD-18 | P2 | Sources compactes difficiles à maintenir | Prettier et formatage uniforme, diff sans changement métier | 0.2.8.0 |
| AUD-19 | P2 | Absence d'ESLint et imports inutilisés | ESLint TypeScript/React Hooks, nettoyage et exécution sans erreur | 0.2.8.0 |
| AUD-20 | P2 | CSS monolithique, surcharges et sélecteurs obsolètes | Nettoyer et organiser styles par responsabilité ; comparer rendu et thèmes | 0.2.8.4 |
| AUD-21 | P2 | Protection des modifications incomplète dans paramètres | Garde générique pour navigation interne, retour et fermeture ; tests | 0.2.8.3 |
| AUD-22 | P2 | Accessibilité et contrastes personnalisés à renforcer | Clavier, focus, contrastes, sélecteur dates, zones tactiles, zoom et tests assistifs | 0.2.8.4 |
| AUD-23 | P2 | Tests d'intégration et UI insuffisants | Consolider Vitest, tests composants/persistance et E2E ; préserver assertions historiques | 0.2.8.6 et chaque lot |
| AUD-24 | P3 | Calculs répétés, rotations quadratiques | Mesurer puis optimiser les calculs, comparer résultats avant/après | 0.2.8.6 |
| AUD-25 | P3 | Absence de mesures de performance et bundle | Mesurer avec 100/1 000/5 000 réservations, documenter bundle et temps | 0.2.8.6 |

## État des preuves et limites
L'audit précédent rapportait 100 assertions réussies (64 métier, 5 exports, 8 paramètres, 11 options, 12 URL), vérification syntaxique et intégrité ZIP. Ces résultats sont historiques et doivent être reproduits dans le dépôt. Il rapportait six imports acceptés malgré des incohérences : chevauchement, nom vide, nombre d'adultes extrême, absence d'adulte, durée inférieure au minimum, nombre de véhicules extrême. Reproduire et distinguer règles historiques et invariants avant de corriger. Les mesures de performances, tests navigateur, compilation complète, Vitest et audit npm n'avaient pas été validés dans l'environnement de l'audit.

Points favorables relevés : TypeScript strict, composants mutualisés, échappement React, URL validées et liens externes protégés, protection CSV, contrôles du logo, sauvegarde non écrasée automatiquement en cas de lecture invalide. À confirmer par tests. Vérifier aussi randomUUID en contexte HTTP local sur smartphone et sécurité HTTPS en production.

## Statut au 5 décembre 2026
AUD-07, AUD-18, AUD-19 : **clos le 5 décembre 2026**, V0.2.8.0, commits 3c22bcc et a350d93, recette navigateur et validation par le propriétaire. Limite : pas de test automatisé d'interface (AUD-23). Contrôles exécutés sur le poste Windows (Node 24.9.0, npm 11.6.0) :
- AUD-07 : lockfile versionné depuis cbefeb2, `npm ci` réussi ; 7 vulnérabilités modérées (développement uniquement, `minimatch` via typescript-eslint ≤ 8.72.2) corrigées par typescript-eslint 8.74.0 ; ESLint 9.x non supporté remplacé par ESLint 10.16.0 ; `npm audit` et `npm audit --omit=dev` : 0. `.gitattributes` ajouté pour imposer LF (sinon `format:check` échoue sur un clone Windows avec `core.autocrlf=true`).
- AUD-18 : `npm run format` appliqué (32 fichiers) ; `format:check` conforme. Bundle de production comparé avant/après : seules des séparations de texte JSX et des espaces CSS diffèrent, sans différence de logique.
- AUD-19 : import inutilisé `renameSync` supprimé ; `npm run lint` : 0 erreur, 0 avertissement.
- Non-régression : 100 assertions historiques, 6 tests Vitest, typecheck et build réussis.

AUD-01, AUD-03, AUD-12, AUD-13, AUD-14, AUD-16 : corrections réalisées le 5 décembre 2026 dans V0.2.8.1 (commits 32b8d3d, 6cbfa98, 84c3639, cd5d7e0, d6bbf74), **clos le 5 décembre 2026** après recette navigateur conforme et validation par le propriétaire. Constats reproduits avant correction (six imports incohérents acceptés, exceptions sur `null`, modification historique bloquée).
- AUD-01 : `validation.ts`, sans exception ; invariants techniques = refus détaillé ; règles métier dépendant des paramètres (chevauchement, nom vide, aucun adulte, maximums, durée minimale, véhicules) = avertissements avant confirmation, données restaurables. Champs inconnus supprimés.
- AUD-03 : écran de récupération (motif, export brut, restauration, réinitialisation doublement confirmée) ; aucune écriture sans action explicite, export brut automatique avant écriture.
- AUD-12 : identifiants textuels ; conversion déterministe des anciens identifiants numériques ; UUID v4 pour les nouveaux via `newId()`, qui fonctionne aussi hors contexte sécurisé (défaut `crypto.randomUUID` en HTTP local corrigé pour options et plateformes).
- AUD-13 : `migrations.ts`, format 0 (stockage sans version) → 1 → 2, étapes pures et testées ; versions futures refusées ; stockage local versionné sous la clé historique ; copie `lcds-host-manager-v1:avant-migration-format-N` conservée avant réécriture (si le quota le permet).
- AUD-14 : règles configurables appliquées aux seuls éléments modifiés.
- AUD-16 : `limits.ts` (10 Mo, 5 000 réservations, 50 plateformes, 100 options, textes 64 à 5 000 caractères, nombres ≤ 1 000), `maxLength` sur les champs ; détection des chevauchements plafonnée à 100 avertissements.
- Tests : 80 tests Vitest (migrations, validation, sauvegarde, stockage, démarrage, AUD-14, identifiants) ; 100 assertions historiques conservées. Exception justifiée : identifiant de la réservation fictive de `scripts/test-options.cjs` passé de `1` à `'1'` (format 2), même nombre d'assertions.
- Limites : pas de test automatisé de composant (AUD-23) ; recette navigateur manuelle uniquement. Une donnée locale réécrite au format 2 n'est plus lisible par V0.2.8.0 (copie avant migration disponible). Une note de plus de 5 000 caractères créée avant V0.2.8.1 rendrait le stockage invalide : l'écran de récupération permet alors l'export.

AUD-02, AUD-08, AUD-09, AUD-10 : corrections réalisées le 5 décembre 2026 dans V0.2.8.2 (commits 4c4b420, ebc5f81, 484fdaf, dd4a167), **clos le 5 décembre 2026** après recette navigateur (dont scénarios deux onglets) conforme et validation par le propriétaire.
- AUD-02 : révision enregistrée avec les données (métadonnée de stockage, absente des sauvegardes) ; écriture refusée si un autre onglet a enregistré depuis la lecture ; événement `storage` : mise à jour immédiate sans saisie en cours, sinon bandeau et rechargement ; réservation supprimée ailleurs non recréée. Limite : fenêtre de course de quelques millisecondes entre la lecture de la révision et l'écriture (Web Locks indisponible en HTTP) ; contrôle définitif au backend. Conflits traités sur l'ensemble des données, sans fusion.
- AUD-08 : `main.tsx` (25 lignes) ; `app/App.tsx`, `hooks/useAppData.ts`, `pages/` (4 pages), `pages/settings/` (page et 7 rubriques sélectionnées par nom). Rendu HTML des 14 vues comparé avant/après : identique aux identifiants `useId` près.
- AUD-09 : `SettingsContext`/`useSettings` ; fonctions métier et d'export avec paramètres obligatoires pour TypeScript ; plus d'`applySettings` dans l'application ; règle ESLint interdisant l'import de la variable globale. Le repli global subsiste pour les scripts historiques JavaScript, à retirer lors de leur migration vers Vitest (0.2.8.6).
- AUD-10 : interface `DataRepository` (lecture, écriture, abonnement, contenu brut, réinitialisation, copie avant migration), implémentation LocalStorage à stockage et événements injectables ; `backup.ts` limité aux fichiers.
- Tests : 93 tests Vitest (dont 20 pour le dépôt : conflits à deux onglets, révision, abonnement) ; 100 assertions historiques inchangées.
- Limites : pas de test automatisé de composant ni de navigateur (AUD-23) ; scénarios deux onglets vérifiés manuellement uniquement.

AUD-11, AUD-21 : corrections réalisées le 5 décembre 2026 dans V0.2.8.3 (commit 94c062e, correctif c0fa607), **clos le 6 décembre 2026** après recette navigateur conforme et validation par le propriétaire.
- AUD-11 : routeur de données React Router (`createBrowserRouter`), adresses `/`, `/calendar`, `/reservations`, `/reservations/new[?date=]`, `/reservations/:id`, `/reservations/:id/edit`, `/settings`, `/settings/<rubrique>` ; adresse inconnue → Accueil, rubrique inconnue → menu. Historique, liens directs, rechargement. « Retour » : page précédente de l'application, sinon page parente. Fonctions d'adresse centralisées (`app/paths.ts`). Hébergement : réécriture vers `index.html` requise (DEPLOYMENT.md).
- AUD-21 : `useUnsavedChangesGuard` (formulaire et paramètres) : navigation interne et Précédent/Suivant via `useBlocker`, rechargement et fermeture via `beforeunload` ; levée explicite après enregistrement. Les paramètres n'étaient protégés ni au changement de page ni à la fermeture.
- Tests : adresses, correspondance menu, date de création, règle de blocage (98 tests Vitest au total) ; rendu HTML des 15 adresses identique aux écrans précédents ; `vite preview` sert les adresses profondes.
- Anomalie de recette corrigée (2026-12-06) : plantage « destroy is not a function » au premier clic, dû à un effet React à corps-expression renvoyant la Promise de `window.scrollTo`. Non détecté par TypeScript (`scrollTo` typé `void`) ni par la comparaison HTML (le rendu serveur n'exécute pas les effets). Correction, règle ESLint `no-restricted-syntax` interdisant les effets à corps-expression, et test de fumée Chrome headless via le protocole DevTools (sans dépendance) : navigation, Précédent, liens directs, adresses inconnues, protection des paramètres et du formulaire, enregistrement — 21 contrôles réussis. Ce constat renforce AUD-23 : des tests navigateur automatisés sont nécessaires.
- Limites : le comportement interactif du blocage (boîte de confirmation, Précédent) n'est vérifiable que par la recette navigateur (AUD-23). Avertissement de build Rollup sur les directives « use client » de React Router, sans effet sur l'application.

AUD-15, AUD-17, AUD-20, AUD-22 : corrections réalisées le 6 décembre 2026 dans V0.2.8.4 (commits 4d2c847, 86ac19b, 35aef41, f9c911e ; outillage fac3383), **clos le 6 décembre 2026** après décisions du propriétaire (fcab0ab), recette navigateur conforme et validation.
- Outillage : tests navigateur sans dépendance (Chrome/Edge headless via le protocole DevTools) : `npm run test:browser` (27 contrôles) et capture/comparaison du rendu réel (`styles:capture`, `styles:compare` : styles calculés, positions et textes de chaque élément, 38 vues bureau/mobile/impression). Chaque commit du lot a été comparé à l'état précédent. Répond en partie à AUD-23.
- AUD-15 : « l'hébergement » au lieu de « gîte » ; mention « lit bébé » retirée ; durée minimale lue dans les paramètres ; constante `platforms` et classes de plateformes supprimées ; test de garde sur les sources.
- AUD-17 : décision du propriétaire après essai (6 décembre 2026) : référence et notes **toujours incluses** dans l'impression, le CSV et le partage, sans option ; règle désormais homogène pour les trois exports (le partage les masquait par défaut depuis V0.2.6). Les fonctions `csv()`/`shareText()` gardent un paramètre explicite d'inclusion (scripts historiques, usage futur), l'interface passe toujours `true`.
- AUD-20 : 53 sélecteurs morts (47 règles) et 10 déclarations redéfinies supprimés ; 2 doublons fusionnés, 13 conservés (fusion modifiant la cascade) ; découpage en 24 fichiers `src/styles/` dans l'ordre d'origine. CSS du build identique octet pour octet avant/après découpage ; rendu identique sur 38 vues. Limite : l'organisation suit l'historique des sections, un regroupement strict par composant exigerait de réordonner la cascade.
- AUD-22 : `colors.ts` (contrastes WCAG) ; Terracotta 4,55:1 ; avertissement non bloquant pour les couleurs de thème trop claires ; sélecteur de dates au clavier (grille à tabulation unique, flèches, Début/Fin, pages, focus rendu). **Exception acceptée par le propriétaire** : texte blanc sur toutes les bandes du calendrier, y compris Airbnb (#ff5a5f, 3,05:1, sous le seuil AA de 4,5:1 ; couleur de plateforme modifiable dans les paramètres). Zones tactiles ≥ 24 px mesurées (WCAG 2.2 AA) ; éléments du calendrier sous 44 px (recommandation non atteinte, inchangée).
- Limites : pas d'audit automatisé complet (axe-core non retenu) ; lecteurs d'écran et zoom 200 % à vérifier en recette.

Tous les autres constats restent ouverts ; AUD-06 sera partiellement traité avant backend puis clôturé avant production.

Pour chaque clôture, ajouter date, commit, tests exécutés et résultat, éventuelles limites et validation utilisateur. Ne pas modifier les identifiants AUD.
