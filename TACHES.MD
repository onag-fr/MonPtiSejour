# MonPtiSéjour — Gestion des tâches

## 1. Objectif

Centraliser les actions ponctuelles nécessaires à l'entretien et à l'amélioration de l'hébergement : achats, réparations, décoration, travaux, démarches administratives. La checklist de préparation est déjà implémentée et fonctionnelle : elle reste liée aux réservations. Les tâches générales sont indépendantes des réservations. Réutiliser les composants existants sans régression.

## 2. Décisions impératives

- Ajouter une entrée « Tâches » au menu principal (icône ListTodo ou équivalent).
- Ne pas ajouter de menu « Préparation ». Conserver les accès actuels à la checklist.
- Afficher par défaut uniquement les tâches à réaliser.
- Deux états : À réaliser et Terminée.
- Aucune priorité, aucune échéance, aucun retard, y compris dans le modèle de données, les formulaires, les filtres et le tableau de bord.
- Conserver une approche white-label, simple et mobile-first.

## 3. Paramètres — Gestion des tâches

Ajouter une entrée « Gestion des tâches » dans les paramètres, selon leur ordre actuel. Réutiliser le bouton Retour et les composants de configuration existants.

Proposition : activation facultative, désactivée par défaut pour les installations existantes. La désactivation masque le menu et la synthèse sans supprimer les données. La réactivation restaure l'accès.

Les catégories sont personnalisables, facultatives et indépendantes des catégories de préparation. Permettre création, renommage, réorganisation et suppression. Lors de la suppression d'une catégorie utilisée, demander confirmation et déplacer les tâches vers « Sans catégorie », sans les supprimer. Le renommage conserve les associations. Réutiliser les composants de la checklist si possible.

```text
‹ Retour
Gestion des tâches
Personnalisez la gestion des tâches de votre hébergement.

Activer la gestion des tâches                     [ON]

Catégories                              + Ajouter
┌─────────────────────────────────────────────────┐
│ ⠿ Achats                                  ✎  🗑 │
│ ⠿ Entretien et réparations                ✎  🗑 │
│ ⠿ Décoration                              ✎  🗑 │
│ ⠿ Travaux et améliorations                ✎  🗑 │
│ ⠿ Extérieurs                              ✎  🗑 │
└─────────────────────────────────────────────────┘
```

Les catégories ci-dessus sont illustratives, ne pas les injecter en production. Prévoir un état vide et une action d'ajout. Une catégorie possède un identifiant, un libellé et un ordre d'affichage. Ne pas imposer de couleur ou d'icône personnalisable.

## 4. Page principale Tâches

Présentation en liste, avec cartes indépendantes par catégorie, visuellement proche de la checklist existante. Ni tableau ni Kanban.

### Maquette ordinateur

```text
Tâches                                   + Nouvelle tâche

┌────────────────────────┐ ┌────────────────────────┐
│ À réaliser             │ │ Terminées              │
│ 6                      │ │ 2                      │
└────────────────────────┘ └────────────────────────┘

[ À réaliser ] [ Terminées ] [ Toutes ]
[ Rechercher une tâche...          ] [ Catégories ▾ ]

┌───────────────────────────────────────────────────┐
│ Achats                                        2 ⌃ │
│ ───────────────────────────────────────────────── │
│ ☐ Acheter un thermomètre connecté               › │
│ ☐ Acheter des serviettes supplémentaires        › │
└───────────────────────────────────────────────────┘
┌───────────────────────────────────────────────────┐
│ Entretien et réparations                      2 ⌃ │
│ ───────────────────────────────────────────────── │
│ ☐ Vérifier le fonctionnement du chauffage       › │
│ ☐ Réparer la serrure de la porte                 › │
└───────────────────────────────────────────────────┘
┌───────────────────────────────────────────────────┐
│ Décoration                                    1 ⌃ │
│ ───────────────────────────────────────────────── │
│ ☐ Finaliser la décoration de la chambre wagon   › │
└───────────────────────────────────────────────────┘
┌───────────────────────────────────────────────────┐
│ Extérieurs                                    1 ⌃ │
│ ───────────────────────────────────────────────── │
│ ☐ Aménager les places de stationnement          › │
└───────────────────────────────────────────────────┘
```

### Maquette smartphone

```text
Tâches                 + Nouvelle tâche
┌─────────────────┐ ┌─────────────────┐
│ À réaliser      │ │ Terminées       │
│ 6               │ │ 2               │
└─────────────────┘ └─────────────────┘
[À réaliser] [Terminées] [Toutes]
[ Rechercher une tâche...            ]
[ Toutes les catégories            ▾ ]
┌─────────────────────────────────────┐
│ Achats                          2 ⌃ │
│ ─────────────────────────────────── │
│ ☐ Acheter un thermomètre            │
│   connecté                        › │
│ ☐ Acheter des serviettes            │
│   supplémentaires                 › │
└─────────────────────────────────────┘
```

### Comportements

- Titre et bouton Nouvelle tâche en haut.
- Deux compteurs globaux : À réaliser et Terminées, indépendants des filtres.
- Contrôle segmenté À réaliser / Terminées / Toutes. À chaque entrée depuis le menu, sélectionner À réaliser, recherche vide et toutes les catégories. Au retour d'une fiche, conserver le contexte de la liste.
- Recherche sur intitulé et description, insensible à la casse et idéalement aux accents.
- Filtre catégorie : Toutes les catégories, catégories configurées et Sans catégorie. Combiner les filtres avec la recherche.
- Catégories dans l'ordre configuré, Sans catégorie en dernier. Masquer les catégories sans résultat.
- Cartes dépliées par défaut ; en-tête entièrement cliquable, compteur des tâches visibles et chevron à droite.
- Proposition de tri : tâches ouvertes de la plus récente à la plus ancienne selon la création ; terminées selon leur date de réalisation décroissante. Dans Toutes, tâches ouvertes avant terminées dans chaque catégorie. Tri stable en cas d'égalité.
- Pas de barre de progression globale : la liste est permanente et évolutive.

## 5. Réalisation des tâches

Chaque ligne comporte une case à cocher, un intitulé et un chevron ouvrant la fiche. Seule la case à cocher change l'état : l'intitulé ne réagit pas au clic (décision du propriétaire lors de la recette du 20 décembre 2026, qui remplace « cliquer sur la case ou le libellé ») ; le chevron est une action distincte. Ne pas afficher systématiquement la description, les dates ou les actions de suppression dans la liste.

Une tâche cochée devient Terminée, avec date de réalisation automatique. Elle disparaît de la vue À réaliser après confirmation de l'enregistrement. Les compteurs sont actualisés. Dans Toutes et Terminées, son texte est barré et légèrement atténué.

Une tâche décochée redevient À réaliser et sa date de réalisation est effacée. Elle disparaît de Terminées. La réouverture ne crée pas une nouvelle tâche.

Enregistrement automatique à chaque coche. Pas de notification de succès systématique. Signaler les erreurs, restaurer l'état confirmé ou proposer une nouvelle tentative. Zones tactiles d'environ 44 px, libellés multilignes, navigation clavier et focus visible.

### États vides

- Aucune tâche créée : « Aucune tâche pour le moment. Ajoutez votre première tâche. »
- Toutes les tâches réalisées : « Toutes vos tâches sont terminées. »
- Aucune tâche terminée : « Aucune tâche terminée pour le moment. »
- Aucun résultat filtré : « Aucune tâche ne correspond à vos filtres. » avec réinitialisation possible.

## 6. Création et modification

Utiliser une fiche dédiée cohérente avec les formulaires existants. Seul l'intitulé est obligatoire.

| Champ | Règle |
|---|---|
| Intitulé | Obligatoire, non vide après trim |
| Catégorie | Facultative, Sans catégorie par défaut |
| Description | Facultative, texte multiligne |
| État | À réaliser par défaut |
| Date de création | Automatique, non modifiable |
| Date de réalisation | Automatique lorsque terminée |

Aucune priorité ni échéance. La description peut contenir des dimensions, références, liens d'achat ou précisions. Si les liens sont rendus cliquables, n'autoriser que HTTP(S) et ne pas interpréter le contenu comme du HTML.

```text
‹ Retour
Nouvelle tâche

Intitulé *
[ Acheter un thermomètre connecté     ]

Catégorie
[ Sans catégorie                    ▾ ]

Description (facultative)
┌──────────────────────────────────────┐
│ Modèle Wi-Fi, consultable à distance.│
│                                      │
└──────────────────────────────────────┘
                    Annuler  Enregistrer
```

```text
‹ Retour
Modifier une tâche

☐ À réaliser

Intitulé *
[ Acheter un thermomètre connecté     ]
Catégorie
[ Achats                            ▾ ]
Description (facultative)
[ Modèle Wi-Fi, consultable à distance. ]

Créée le 20 décembre 2026

Supprimer           Annuler  Enregistrer
```

Afficher la date de réalisation en modification si la tâche est terminée. Suppression définitive après confirmation explicite, y compris pour les tâches terminées. Annuler ne sauvegarde pas les modifications du formulaire. Respecter les conventions existantes pour les modifications non enregistrées.

Validation client et serveur, protection contre les soumissions multiples, conservation des valeurs saisies en cas d'erreur. Limites de longueur cohérentes avec l'existant. Après création depuis la liste, revenir à À réaliser avec filtres réinitialisés pour rendre la nouvelle tâche visible. Depuis le tableau de bord, revenir au tableau de bord. En modification, conserver le contexte d'origine.

## 7. Tableau de bord

Proposition : section compacte indépendante de la carte Prochain séjour. Ne pas mélanger préparation et tâches générales.

```text
┌─────────────────────────────────────────────┐
│ Tâches à réaliser             Voir toutes › │
│                                             │
│ 6 tâches à réaliser                         │
│ ─────────────────────────────────────────── │
│ ☐ Acheter un thermomètre connecté         › │
│   Achats                                    │
│ ☐ Réparer la serrure de la porte           › │
│   Entretien et réparations                  │
│ ☐ Finaliser la décoration                 › │
│   Décoration                                │
│                                             │
│             + Ajouter une tâche             │
└─────────────────────────────────────────────┘
```

Afficher au maximum trois tâches ouvertes, les plus récemment créées. Aucun classement par urgence ou échéance. Les cases permettent de terminer directement une tâche et d'actualiser la synthèse. Le chevron ouvre la fiche. Voir toutes ouvre la liste À réaliser. Ajouter une tâche ouvre le formulaire. En l'absence de tâche ouverte, afficher un état vide compact et conserver l'ajout rapide. Masquer la section si le module est désactivé. Proposer son positionnement exact après inspection du tableau de bord, sans le surcharger.

## 8. Modèle de données conceptuel

Adapter les noms et structures à l'architecture actuelle. Ne pas imposer une nouvelle base de données.

```text
TaskSettings
  enabled: boolean

TaskCategory
  id
  name
  sortOrder

Task
  id
  categoryId: nullable
  title
  description: nullable
  isCompleted: boolean
  createdAt
  updatedAt
  completedAt: nullable
```

Aucun champ priority, dueDate ou reservationId. Identifiants stables, catégories indépendantes de la préparation, compteurs calculés et non stockés séparément. Garantir la cohérence entre isCompleted et completedAt. Respecter les conventions de dates, le périmètre de l'hébergement et les autorisations existantes.

## 9. Persistance et concurrence

Réutiliser les mécanismes de stockage, API, authentification et synchronisation actuels, notamment ceux de la checklist. Persister chaque changement d'état immédiatement ; enregistrer les formulaires sur validation explicite. Privilégier les mises à jour ciblées par tâche, sans écraser toute la liste. Deux utilisateurs modifiant des tâches différentes ne doivent pas perdre leurs changements. Pour une même tâche, appliquer la stratégie de concurrence existante ou proposer un arbitrage. Éviter les doublons en cas de nouvelle tentative. Actualiser les données au retour sur la page ou selon le mécanisme existant. Ne pas introduire WebSocket, SignalR ou infrastructure Azure dédiée.

Valider les autorisations et les références de catégories côté serveur. Garantir la cohérence de la suppression d'une catégorie et de la réaffectation de ses tâches, y compris en cas d'erreur ou de concurrence.

## 10. Sauvegarde, restauration et compatibilité

Inclure paramètres, catégories, tâches, descriptions, états et dates dans les mécanismes de sauvegarde et restauration existants lorsqu'ils s'appliquent. Les anciennes sauvegardes restent compatibles : listes vides et module désactivé par défaut si l'activation facultative est retenue. **Précision du 20 décembre 2026 (arbitrage T10)** : la restauration ou l'import d'une sauvegarde qui ne contient pas de tâches (formats antérieurs) remplace les tâches actuelles ; l'avertissement affiché avant toute confirmation indique explicitement la suppression des tâches actuelles et leur nombre. Ne pas effacer de données lors d'une simple mise à niveau. Ne pas modifier les exports, impressions et partages existants des réservations.

## 11. Exigences graphiques

Les maquettes sont des références ergonomiques à respecter et à adapter à l'identité visuelle réelle de MonPtiSéjour. Réutiliser les cartes, cases à cocher, boutons, formulaires, icônes, menus et styles de la checklist déjà fonctionnelle. Cartes aux bordures discrètes, angles arrondis, séparateurs légers. Une seule colonne pour les catégories sur ordinateur et smartphone. Largeur cohérente avec les pages existantes ; aucun défilement horizontal. Compteurs sobres, sans couleurs d'urgence ni badges systématiques. Respecter le thème et les couleurs personnalisables. Prévoir les états de chargement, erreur, vide et enregistrement. Accessibilité clavier, contrastes et libellés accessibles. Aucune donnée fictive en production.

## 12. Hors périmètre

Priorités, échéances, retards, rappels, notifications automatiques, responsables, affectations, sous-tâches, dépendances, récurrence, pièces jointes, photos, commentaires, budgets, stocks, Kanban, statistiques avancées, export ou impression des tâches, association à une réservation, nouvelle infrastructure dédiée et menu Préparation. Ne pas anticiper ces besoins par une architecture disproportionnée.

## 13. Critères d'acceptation

- [ ] Menu Tâches accessible, aucun menu Préparation ajouté.
- [ ] Checklist existante pleinement fonctionnelle, catégories indépendantes.
- [ ] Création possible avec le seul intitulé.
- [ ] Catégories créées, renommées, réorganisées et supprimées ; suppression conservant les tâches.
- [ ] Filtre À réaliser actif par défaut ; vues Terminées et Toutes fonctionnelles.
- [ ] Recherche et filtres combinables ; compteurs cohérents.
- [ ] Réalisation et réouverture persistantes, dates automatiques cohérentes.
- [ ] Modification et suppression possibles.
- [ ] Aucun champ, filtre, tri ou indicateur de priorité ou d'échéance.
- [ ] États vides et erreurs correctement traités.
- [ ] Données persistantes et accessibles depuis les appareils autorisés.
- [ ] Modifications concurrentes sur tâches différentes sans écrasement.
- [ ] Anciennes sauvegardes compatibles.
- [ ] Désactivation, si retenue, sans perte de données.
- [ ] Synthèse du tableau de bord, si retenue, compacte et cohérente.
- [ ] Interfaces utilisables sur smartphone et ordinateur ; tests existants sans régression.
- [ ] Compteur des tâches à réaliser sur l'entrée « Tâches » du menu (section 16, T17) : absent à zéro, nombre exact de 1 à 99, « 99+ » au-delà, indépendant des filtres, accessible, actualisé après confirmation du serveur et après les modifications faites sur un autre appareil.
- [ ] Restauration d'une sauvegarde sans tâches : suppression des tâches actuelles annoncée explicitement avant confirmation.

## 14. Travail demandé avant implémentation

Claude Code doit lire intégralement ce cahier des charges et analyser le dépôt actuel. Produire un document Markdown conforme aux conventions du projet comprenant : compréhension du besoin, architecture existante, composants de préparation réutilisables, navigation, modèle de données, API, persistance, concurrence, autorisations, sauvegarde/restauration, éventuelles migrations, fichiers à modifier, dépendances justifiées, stratégie de tests, risques, critères d'acceptation, plan d'implémentation et proposition de version.

Produire également des maquettes HTML autonomes et responsive pour les paramètres, la liste des tâches, la création/modification et le tableau de bord. Reprendre les véritables styles de MonPtiSéjour et les maquettes ci-dessus. Simuler si possible les interactions (filtres, recherche, réalisation, réouverture, ajout et catégories) avec des données fictives, sans dépendance supplémentaire.

Les décisions explicites de l'utilisateur sont impératives. Les autres choix constituent des propositions à confronter à l'existant, notamment l'activation facultative, la synthèse du tableau de bord, le tri et les modalités de navigation. Présenter les arbitrages avec options, avantages, inconvénients et recommandation.

Attendre validation avant développement. Ne modifier ni code applicatif, ni données, ni infrastructure, ni version. Aucune migration, installation de dépendance, aucun commit ni déploiement. Seuls les documents d'analyse et les maquettes autonomes sont autorisés.

## 15. Principe directeur

**Noter rapidement ce qu'il reste à faire, retrouver facilement les actions et les cocher une fois réalisées.** MonPtiSéjour doit rester un assistant de gestion quotidienne de l'hébergement, non un outil de gestion de projet.

## 16. Complément du 20 décembre 2026 — compteur du menu principal (T17)

Exigence ajoutée par le propriétaire le 20 décembre 2026, après validation des arbitrages T1 à T16 de `docs/analysis/ANALYSE_0.9.3.0.md`.

Afficher sur le bouton « Tâches » du menu principal le nombre de tâches restant à réaliser. Le badge n'exprime aucune urgence ni priorité.

### Exigences graphiques

- Petit badge circulaire rouge, légèrement ovale lorsque plusieurs chiffres sont affichés ; chiffre blanc lisible.
- En bas à droite de l'icône ListTodo.
- Discret, sans animation permanente ; identité visuelle de MonPtiSéjour respectée.
- Affiché sur ordinateur et smartphone, que l'entrée « Tâches » soit sélectionnée ou non.
- Aucun chevauchement avec le libellé « Tâches » ni avec les autres entrées ; aucun changement de hauteur de la barre de navigation.

### Règles de gestion

- Nombre total de tâches non terminées, indépendant des filtres, de la recherche et des catégories de la page Tâches.
- Zéro : badge absent. De 1 à 99 : nombre exact. Au-delà : « 99+ ».
- Fonctionnalité désactivée : entrée « Tâches » et compteur absents.
- Accessible aux lecteurs d'écran, avec un libellé donnant le nombre réel de tâches à réaliser.

### Actualisation

- Après confirmation par le serveur : création, réalisation, réouverture, suppression, changement d'état depuis la fiche, restauration des données.
- Après des modifications faites sur un autre appareil, selon les mécanismes de synchronisation existants.
- Disponible et cohérent sur toutes les pages de l'application.

### Exigences techniques

- Éviter la multiplication des requêtes, la duplication des états entre le menu, le tableau de bord et la page Tâches, et les incohérences temporaires entre compteurs.
- Aucun stockage persistant d'un compteur calculable ; aucune nouvelle dépendance ni infrastructure.
- Compteur fondé sur les données confirmées par le serveur : en cas d'échec d'une requête, ni nombre erroné, ni retour artificiel à zéro.
- Stratégie de synchronisation proportionnée, notamment hors de la page Tâches.

