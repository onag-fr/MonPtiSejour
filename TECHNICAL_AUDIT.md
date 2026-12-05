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

Tous les autres constats restent ouverts ; AUD-06 sera partiellement traité avant backend puis clôturé avant production.

Pour chaque clôture, ajouter date, commit, tests exécutés et résultat, éventuelles limites et validation utilisateur. Ne pas modifier les identifiants AUD.
