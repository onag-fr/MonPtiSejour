# MonPtiSéjour — Préparation de l’hébergement

**Statut :** spécification fonctionnelle et ergonomique à valider avant implémentation.

## 1. Objectif

Permettre au propriétaire de savoir rapidement si son hébergement est prêt pour les prochains voyageurs, de suivre les tâches réalisées et restantes, et d’ajouter des tâches propres à chaque réservation.

Principe directeur : **configurer depuis les paramètres, personnaliser depuis la réservation, piloter depuis le tableau de bord.**

Respecter la simplicité, l’identité graphique, l’approche white-label et mobile-first de MonPtiSéjour. Ne pas transformer l’application en gestionnaire de tâches généraliste.

## 2. Principes fonctionnels

- Une checklist de référence commune, configurable dans les paramètres.
- Des catégories personnalisables et facultatives, pouvant représenter des pièces ou des activités.
- Des tâches ordonnées, avec ou sans catégorie.
- Une checklist indépendante par réservation, copiée depuis le modèle au premier accès effectif.
- Possibilité de cocher, décocher, ajouter, modifier, déplacer et supprimer des tâches dans la checklist d’une réservation.
- Progression globale et par catégorie, catégories repliables, filtre des tâches terminées.
- Aucune modification d’une checklist de réservation ne doit affecter le modèle, ni inversement après initialisation.

## 3. Positionnement

| Emplacement | Fonction |
|---|---|
| Paramètres | Configuration du modèle |
| Fiche de réservation | Résumé de progression et accès à la checklist |
| Page dédiée | Exécution de la préparation |
| Tableau de bord | Accès rapide depuis la carte « Prochain séjour » |

Aucun nouveau menu principal. Aucun indicateur dans le calendrier pour cette version.

## 4. Paramètres — Préparation de l’hébergement

Ajouter une entrée « Préparation de l’hébergement », avec une icône ClipboardCheck ou équivalent. Respecter l’ordre alphabétique, la navigation et le bouton Retour existants.

### Activation

Interrupteur « Activer la préparation de l’hébergement », désactivé par défaut pour les installations existantes. Description : « Gérez les tâches à réaliser avant l’arrivée de vos voyageurs grâce à une checklist personnalisable associée à chaque réservation. »

La désactivation masque les accès et indicateurs sans supprimer les données. La réactivation restaure l’accès aux données existantes.

### Maquette de référence

```text
‹ Retour

Préparation de l’hébergement
Personnalisez les tâches à réaliser avant
l’arrivée de vos voyageurs.

Activer la préparation de l’hébergement   [ON]

Checklist par défaut              + Catégorie

┌──────────────────────────────────────────┐
│ ⠿ Salle de bain et WC             ✎  🗑 │
│ ──────────────────────────────────────── │
│ ⠿ Nettoyer le lavabo              ✎  🗑 │
│ ⠿ Nettoyer la douche              ✎  🗑 │
│ ⠿ Nettoyer les WC                 ✎  🗑 │
│ ⠿ Mettre en place les serviettes   ✎  🗑 │
│                                          │
│ + Ajouter une tâche                      │
└──────────────────────────────────────────┘
┌──────────────────────────────────────────┐
│ ⠿ Chambres                       ✎  🗑 │
│ ──────────────────────────────────────── │
│ ⠿ Changer le linge de lit          ✎  🗑 │
│ ⠿ Nettoyer les sols                ✎  🗑 │
│ + Ajouter une tâche                      │
└──────────────────────────────────────────┘
┌──────────────────────────────────────────┐
│ ⠿ Vérifications générales         ✎  🗑 │
│ ──────────────────────────────────────── │
│ ⠿ Vérifier le chauffage           ✎  🗑 │
│ ⠿ Préparer les clés                ✎  🗑 │
│ + Ajouter une tâche                      │
└──────────────────────────────────────────┘

+ Ajouter une tâche sans catégorie
```

### Gestion du modèle

Catégories : identifiant, libellé, ordre. Création, modification, suppression, réorganisation. Tâches : identifiant, libellé obligatoire non blanc, catégorie facultative, ordre. Création, modification, suppression, déplacement entre catégories et réorganisation.

Privilégier le glisser-déposer si compatible avec les dépendances existantes et le tactile ; prévoir une alternative accessible. Chaque catégorie est une carte aux bordures discrètes. Chaque tâche est une ligne compacte avec poignée de déplacement, libellé, modification et suppression. Pas de case à cocher dans le modèle. Pas de couleur personnalisée ni de catégories imposées.

Lors de la suppression d’une catégorie contenant des tâches, demander confirmation et proposer de conserver les tâches sans catégorie, de les supprimer avec la catégorie ou d’annuler. Aucun impact sur les checklists déjà initialisées.

État vide : « Votre checklist de préparation est vide. Ajoutez vos premières tâches pour organiser la préparation de votre hébergement. » Actions : Ajouter une catégorie / Ajouter une tâche. Ne pas préremplir de données métier.

## 5. Fiche de réservation

Ajouter une section compacte « Préparation de l’hébergement » après les informations principales et opérationnelles. Ne pas afficher la checklist complète dans cette fiche.

```text
┌──────────────────────────────────────────┐
│ Réservation – Famille Martin             │
│ Confirmée                         Airbnb │
│ Arrivée                   Départ         │
│ 23 décembre               27 décembre    │
│ 16:00                     11:00          │
│ 6 voyageurs · 4 nuits · 2 véhicules      │
│ ──────────────────────────────────────── │
│ ▣ Préparation de l’hébergement           │
│ Préparation en cours                     │
│ 8 tâches réalisées sur 12          67 %  │
│ ████████████████████░░░░░░░░░░           │
│ [      Accéder à la checklist       › ] │
└──────────────────────────────────────────┘
```

Afficher icône, titre, état, compteur, pourcentage, barre de progression et bouton d’accès. Les autres informations sont illustratives : ne pas modifier leur présentation actuelle pour reproduire la maquette. Le bouton ouvre une page dédiée. Retour vers l’écran d’origine (fiche ou tableau de bord).

## 6. Page dédiée — Checklist de réservation

### Maquette principale (référence ergonomique)

```text
‹ Retour

Préparation de l’hébergement

Famille Martin
Arrivée le 23 décembre à 16h00

┌──────────────────────────────────────────┐
│ 50 %              5/10 tâches réalisées │
│ ███████████████░░░░░░░░░░░░░░░           │
│ 5 tâches restantes                       │
└──────────────────────────────────────────┘

☐ Masquer les tâches terminées

┌──────────────────────────────────────────┐
│ Salle de bain et WC              3/4  ⌃ │
│ ──────────────────────────────────────── │
│ ☑ Nettoyer le lavabo                     │
│ ☑ Nettoyer la douche                     │
│ ☑ Nettoyer les WC                        │
│ ☐ Mettre en place les serviettes         │
└──────────────────────────────────────────┘
┌──────────────────────────────────────────┐
│ Chambres                         1/2  ⌃ │
│ ──────────────────────────────────────── │
│ ☑ Changer le linge de lit                │
│ ☐ Nettoyer les sols                      │
└──────────────────────────────────────────┘
┌──────────────────────────────────────────┐
│ Vérifications générales          1/3  ⌃ │
│ ──────────────────────────────────────── │
│ ☑ Vérifier le chauffage                  │
│ ☐ Préparer les clés                      │
│ ☐ Réinitialiser le coffre                │
└──────────────────────────────────────────┘
┌──────────────────────────────────────────┐
│ Tâches spécifiques               0/1  ⌃ │
│ ──────────────────────────────────────── │
│ ☐ Installer le lit bébé                  │
└──────────────────────────────────────────┘

[            + Ajouter une tâche           ]
```

### Progression

Pourcentage en grande taille, compteur aligné à droite, barre horizontale fine (6 à 9 px), fond neutre, extrémités arrondies, sans dégradé ni animation excessive. Pourcentage = arrondi(nombre réalisé / nombre total × 100). Inclure toutes les tâches, même masquées et spécifiques. Nombre restant = total − réalisé. Ne jamais diviser par zéro. Couleurs sémantiques : neutre, ambre, vert selon l’état.

### Catégories

Cartes indépendantes, bordures discrètes, angles arrondis, en-tête cliquable sur toute sa largeur. Nom à gauche, compteur réalisé/total et chevron à droite, séparateur discret. Dépliées par défaut. Compteur vert lorsque la catégorie est terminée. Ne pas afficher les catégories vides. Icône facultative, générique plutôt que déduite automatiquement du libellé.

### Tâches

Une ligne par tâche, sans carte ni bordure individuelle. Case à gauche, libellé à droite. Texte barré et légèrement atténué lorsque réalisé. Toute la ligne est cliquable sauf les actions contextuelles. Zone tactile d’environ 44 px minimum. Libellés longs sur plusieurs lignes, sans défilement horizontal. Mise à jour immédiate des compteurs et de la progression.

Menu contextuel discret à trois points : Modifier, Changer de catégorie, Supprimer (avec confirmation). Accessible au tactile et au clavier, pas uniquement au survol. Pas de multiplication des icônes de gestion visibles.

### Filtre

« Masquer les tâches terminées », désactivé par défaut. Masque uniquement les lignes cochées, sans modifier les compteurs. Une catégorie entièrement terminée reste identifiable et affiche « Toutes les tâches sont terminées. » lorsqu’elle est dépliée et filtrée.

### Regroupements

Les tâches de référence sans catégorie apparaissent dans « Tâches générales ». Les tâches spécifiques peuvent être affectées à une catégorie existante ou à « Tâches spécifiques », section affichée en dernier et uniquement si non vide. Les regroupements vides ne sont pas affichés.

## 7. Ajout d’une tâche spécifique

Bouton outline pleine largeur sur smartphone, en bas de checklist. Au clic, remplacer le bouton par un formulaire compact intégré à la page, sans nouvelle page.

```text
┌──────────────────────────────────────────┐
│ Nouvelle tâche                           │
│ [ Installer une chaise haute           ] │
│                                          │
│ Catégorie                                │
│ [ Tâches spécifiques                  ⌄ ]│
│                                          │
│                    Annuler     Ajouter   │
└──────────────────────────────────────────┘
```

Catégorie par défaut : Tâches spécifiques. Choix parmi les catégories de cette réservation, Tâches générales et Tâches spécifiques. Libellé obligatoire, bouton Ajouter désactivé si vide ou uniquement composé d’espaces. Après validation, enregistrer la tâche non réalisée, déplier sa catégorie, recalculer la progression, fermer le formulaire et réafficher le bouton. Annuler sans modification. Aucun impact sur le modèle.

## 8. États de préparation

| État | Condition | Couleur |
|---|---|---|
| À préparer | Total > 0 et réalisé = 0 | Neutre |
| Préparation en cours | 0 < réalisé < total | Ambre |
| Hébergement prêt | Total > 0 et réalisé = total | Vert |
| Aucune tâche configurée | Non initialisée, modèle vide | Neutre |
| Aucune tâche à réaliser | Initialisée, total = 0 | Neutre |
| Aucune préparation attendue | Réservation annulée | Neutre |

Fonctionnalité désactivée : aucun indicateur. Avant initialisation, utiliser le nombre de tâches du modèle pour le résumé, sans créer de données. Une checklist vide n’est jamais prête. États calculés, jamais modifiables manuellement. Aucun impact sur le statut de réservation.

```text
┌──────────────────────────────────────────┐
│ 100 %           12/12 tâches réalisées  │
│ ██████████████████████████████           │
│ ✓ L’hébergement est prêt !               │
└──────────────────────────────────────────┘
```

À 100 %, message de succès discret, sans modale ni confettis. Checklist toujours accessible ; ajout ou décochage recalcule l’état selon les règles ci-dessus.

## 9. Tableau de bord

Enrichir la carte existante « Prochain séjour », sans créer une nouvelle carte indépendante. Conserver la logique de sélection du prochain séjour, les informations existantes et la signification du liseré actuel.

### À préparer

```text
┌──────────────────────────────────────────┐
│ Prochain séjour                          │
│ │ Famille Martin              Confirmée │
│ │ Du 23 au 27 décembre                   │
│ │ 6 voyageurs · 4 nuits · 2 véhicules    │
│ │ ────────────────────────────────────── │
│ │ ▣ À préparer                     0/12 │
│ │ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░       │
│ │ [      Commencer la préparation      ] │
└──────────────────────────────────────────┘
```

### Préparation en cours

```text
┌──────────────────────────────────────────┐
│ Prochain séjour                          │
│ │ Famille Martin              Confirmée │
│ │ Du 23 au 27 décembre                   │
│ │ 6 voyageurs · 4 nuits · 2 véhicules    │
│ │ ────────────────────────────────────── │
│ │ ▣ Préparation en cours           8/12 │
│ │ ████████████████████░░░░░░░░░░         │
│ │ [      Continuer la préparation      ] │
└──────────────────────────────────────────┘
```

### Hébergement prêt

```text
┌──────────────────────────────────────────┐
│ Prochain séjour                          │
│ │ Famille Martin              Confirmée │
│ │ Du 23 au 27 décembre                   │
│ │ 6 voyageurs · 4 nuits · 2 véhicules    │
│ │ ────────────────────────────────────── │
│ │ ✓ Hébergement prêt                  › │
│ │   12 tâches réalisées sur 12          │
└──────────────────────────────────────────┘
```

Une fois prêt, remplacer la barre et le bouton par une ligne de succès compacte et cliquable. Action accessible : « Consulter la checklist ». Pour une checklist vide, conserver un accès permettant de la consulter ou de la compléter si la réservation est modifiable. Ne pas afficher de préparation attendue pour une réservation annulée. Masquer la section si désactivée. Ne jamais initialiser une checklist lors du simple affichage du tableau de bord.

## 10. Cycle de vie

- Création d’une réservation : aucune checklist matérialisée.
- Premier accès effectif : copier catégories, tâches, libellés, associations et ordre du modèle ; toutes les tâches sont non réalisées. Enregistrer la date d’initialisation et l’association à la réservation.
- Initialisation idempotente et atomique : une seule checklist par réservation, même en cas d’accès simultanés.
- Après initialisation : indépendance totale du modèle, y compris si une catégorie ou une tâche de référence est supprimée.
- Réservations existantes : initialisation à la demande, pas de création massive lors d’une migration.
- Réservation annulée : conserver la checklist existante, consultable en lecture seule ; ne pas initialiser de nouvelle checklist.
- Séjour terminé : conserver la checklist dans l’historique ; privilégier la lecture seule, selon les règles actuelles de l’application. Ne pas créer rétroactivement une checklist pour un séjour terminé sans décision explicite.
- Suppression définitive de réservation : supprimer les données associées, sans orphelins.
- Désactivation : conserver toutes les données.

Exemple : modèle de 20 tâches, réservation A initialisée ; ajout d’une tâche au modèle ; A conserve 20 tâches, B initialisée ultérieurement en reçoit 21.

## 11. Persistance et concurrence

Enregistrement automatique à chaque action, sans bouton Enregistrer dans la checklist : cocher, décocher, ajouter, modifier, déplacer, supprimer. Retrouver l’avancement après navigation et rechargement.

Mise à jour optimiste possible si compatible avec l’existant. En cas d’échec, signaler clairement l’erreur, restaurer l’état précédent ou proposer une nouvelle tentative. Pas de notification de succès à chaque case cochée.

Deux utilisateurs sur des appareils différents doivent pouvoir cocher des tâches différentes sans écrasement mutuel. Privilégier des opérations ciblées par tâche ou un contrôle de concurrence optimiste adapté au stockage existant. Éviter la réécriture complète non protégée de la checklist. Prévenir les doublons d’initialisation et d’ajout lors des nouvelles tentatives. Définir le traitement des conflits sur une même tâche dans l’analyse technique.

Réutiliser les mécanismes de synchronisation existants. Prévoir une récupération des modifications au retour sur la page, à la consultation ou à l’actualisation. Pas de WebSocket, SignalR ou infrastructure supplémentaire pour ce seul besoin.

## 12. Modèle de données conceptuel

Indicatif, à adapter aux conventions et à la persistance actuelles. Ne pas imposer de nouvelles tables si une représentation plus simple est appropriée.

```text
PreparationSettings
  enabled

PreparationTemplateCategory
  id, name, sortOrder

PreparationTemplateTask
  id, categoryId (nullable), label, sortOrder

ReservationPreparation
  id, reservationId (unique), initializedAt, updatedAt

ReservationPreparationCategory
  id, preparationId, name, sortOrder

ReservationPreparationTask
  id, preparationId, categoryId (nullable), label, sortOrder
  isCompleted, completedAt (nullable), isCustom
  createdAt, updatedAt
```

Identifiants indépendants pour les copies. `isCustom` indique l’origine spécifique de la tâche ; distinguer cette origine de son regroupement d’affichage. Les sections générales et spécifiques peuvent être virtuelles. Calculer progression et état plutôt que les stocker indépendamment. Adapter la gestion des identifiants, de la concurrence et des contraintes à l’architecture existante.

## 13. Sauvegarde, restauration et compatibilité

Inclure l’activation, le modèle, les catégories, les tâches, les checklists, les tâches spécifiques et les états de réalisation dans les mécanismes existants de sauvegarde/restauration. Les anciennes sauvegardes sans ces données restent compatibles, avec valeurs par défaut appropriées. Ne pas modifier inutilement les exports, impressions et partages existants. Pas d’export ou d’impression spécifique de checklist en V1.

## 14. Exigences graphiques et ergonomiques

Les maquettes constituent des références ergonomiques à reproduire fidèlement dans leur structure et leur hiérarchie, pas des invitations à réinventer l’interface. Les adapter aux vrais composants de MonPtiSéjour sans dénaturer son identité.

Réutiliser cartes, boutons, formulaires, icônes, typographie, couleurs sémantiques, espacements, rayons, notifications et navigation existants. Respecter les personnalisations de l’application. Aucun nouveau design system.

Style moderne, léger, épuré, aéré sans excès. Bordures discrètes, pas d’ombres fortes, pas de fonds fortement colorés, pas de badges systématiques, pas de tableaux de données dans la checklist. Utiliser les couleurs existantes en priorité (ambre pour en cours, vert pour terminé, neutre sinon). À titre indicatif uniquement, les maquettes initiales utilisaient #D69E36 pour l’ambre et #26965C pour le vert.

Smartphone : une colonne, cartes empilées, zones tactiles confortables, libellés multilignes, aucun défilement horizontal, actions principales pleine largeur. Ordinateur : une colonne également, largeur cohérente avec les pages existantes, ne pas étirer inutilement les lignes. Respecter l’ordre des catégories.

Accessibilité : navigation clavier, focus visible, contrastes suffisants, labels accessibles pour les icônes, cases à cocher sémantiques, état textuel en complément de la couleur, compteurs compréhensibles.

## 15. Données illustratives pour les tests

| Catégorie | Tâches exemples |
|---|---|
| Salle de bain et WC | Nettoyer lavabo, douche, WC, sol ; mettre les serviettes ; vérifier le papier toilette |
| Chambres | Changer le linge de lit ; nettoyer les sols ; vérifier les objets décoratifs ; vider les poubelles |
| Cuisine | Nettoyer plan de travail et évier ; vérifier réfrigérateur et vaisselle ; vider les poubelles |
| Extérieurs | Vérifier terrasse et stationnement |
| Vérifications générales | Vérifier chauffage, éclairages et équipements ; préparer les clés ; réinitialiser la chasse au trésor |
| Tâches spécifiques | Installer lit bébé, chaise haute ; préparer canapé convertible |

Ne pas intégrer ces exemples en dur dans les données de production.

## 16. Hors périmètre V1

Affectation à des utilisateurs, responsables, priorités, échéances par tâche, durées estimées, chronométrage, notifications et rappels, photos justificatives, commentaires, sous-tâches, dépendances, multiples modèles, statistiques historiques, stocks, impression/export de checklist, nouveau menu principal, indicateurs calendrier, infrastructure dédiée. Ne pas anticiper ces fonctionnalités par une architecture disproportionnée.

## 17. Critères d’acceptation

### Configuration
- [ ] Activation/désactivation sans perte de données.
- [ ] CRUD et réorganisation des catégories et tâches.
- [ ] Tâches sans catégorie et déplacement entre catégories.
- [ ] Suppression de catégorie avec traitement explicite des tâches associées.

### Réservations
- [ ] Réservations anciennes et nouvelles compatibles.
- [ ] Pas d’initialisation à la création ni au simple affichage du résumé.
- [ ] Premier accès : copie correcte et unique du modèle.
- [ ] Indépendance du modèle et des copies dans les deux sens.
- [ ] Ajout, modification, déplacement, suppression, cochage et décochage persistants.
- [ ] Compteurs et progression corrects, y compris après filtrage.
- [ ] Catégories repliables ; tâches terminées masquables.
- [ ] Checklist vide jamais considérée comme prête.
- [ ] Ajout ou décochage après finalisation recalcule l’état.
- [ ] Historique conservé, annulation et suppression traitées correctement.

### Tableau de bord
- [ ] Intégration dans la carte existante du prochain séjour.
- [ ] État, compteur et action cohérents avec la checklist.
- [ ] Navigation vers la bonne réservation et retour à l’écran d’origine.
- [ ] Aucune préparation attendue pour une réservation annulée.

### Persistance
- [ ] Deux utilisateurs modifiant des tâches différentes ne perdent aucune modification.
- [ ] Initialisation simultanée sans doublon.
- [ ] Nouvelle tentative d’ajout sans duplication involontaire.
- [ ] Échec d’enregistrement correctement signalé.
- [ ] Sauvegarde/restauration des nouvelles données et compatibilité des anciennes sauvegardes.
- [ ] Suppression de réservation sans données orphelines.

### Ergonomie
- [ ] Maquettes respectées, identité visuelle préservée.
- [ ] Smartphone utilisable sans défilement horizontal, zones tactiles suffisantes.
- [ ] Libellés longs lisibles, clavier et lecteurs d’écran pris en compte.
- [ ] Aucune régression des fonctionnalités existantes.

## 18. Travail demandé à Claude Code avant implémentation

Analyser le code et la documentation actuels. Produire un document Markdown d’analyse selon les conventions de versionnement du projet, couvrant : compréhension du besoin, architecture existante et cible, composants réutilisables, positionnement des interfaces, modèle de données, API, persistance, initialisation, concurrence, erreurs, sauvegardes/restaurations, réservations existantes, impacts et non-régression, fichiers à modifier/créer, dépendances éventuelles, stratégie de tests, risques, critères d’acceptation, arbitrages, plan d’implémentation et proposition de version.

Produire également quatre maquettes, idéalement HTML autonomes utilisant les styles actuels : paramètres, fiche de réservation, checklist dédiée, carte du prochain séjour. Présenter les variantes mobile et ordinateur, les états et les interactions. Justifier tout écart par rapport aux références ci-dessus. Ne pas modifier le code de production pour créer ces maquettes.

Pour chaque arbitrage : contexte, options, avantages, inconvénients, recommandation. Distinguer exigences, recommandations et décisions restant à prendre. Vérifier notamment la faisabilité de la concurrence, la lecture seule des séjours terminés, l’activation par défaut et la compatibilité des sauvegardes.

**Phase d’analyse uniquement :** aucune implémentation, modification du code applicatif, installation de dépendance, migration, modification des données, changement de version, modification Azure, déploiement ou commit. Seuls les documents d’analyse et maquettes autonomes sont autorisés. Attendre la validation explicite de l’utilisateur avant de développer.

## 19. Principe directeur

**Configurer la préparation depuis les paramètres, la personnaliser depuis la réservation et la piloter depuis le tableau de bord.**

Le résultat doit permettre de savoir en quelques secondes si l’hébergement est prêt, sans complexité inutile.
