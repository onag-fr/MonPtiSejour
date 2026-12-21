# Analyse V0.9.3.0 — Gestion des tâches de l’hébergement

**Statut :**
- analyse et conception soumises au propriétaire le 20 décembre 2026 ;
- **arbitrages T1 à T16 validés le même jour** selon les recommandations (T14 : valeurs proposées ; T15 : version 0.9.3.0 et format de données 9) ; T10 confirmé : l’avertissement annonce explicitement la suppression des tâches actuelles avant toute confirmation ;
- **exigence complémentaire T17** (compteur du menu principal) ajoutée par le propriétaire le même jour, analysée dans la section 25 ; **T17 validée le même jour** avec ses sous-arbitrages T17-a, T17-b et T17-c (recommandations), le liseré blanc du badge et l’abandon de la relecture à 30 s ;
- **périmètre fonctionnel, technique et ergonomique de V0.9.3.0 validé le 20 décembre 2026** ; implémentation autorisée, suivie dans ROADMAP.md (lot V0.9.3.0). Points de vigilance du propriétaire sur l’empreinte des tâches traités en section 25.7.

**Référence fonctionnelle :** `TACHES.MD` (racine du dépôt, non versionné à ce jour), lu intégralement ; section 16 ajoutée pour T17.
**Maquettes :** `docs/analysis/maquettes-0.9.3.0/` (section 14).
**Lot précédent de référence :** V0.9.2.0, préparation de l’hébergement, validé le 20 décembre 2026 (`docs/analysis/ANALYSE_0.9.2.0.md`, ADR-070).

Conventions du document :
- **[Exigence]** : exigence validée du cahier des charges ou décision impérative du propriétaire, reprise telle quelle.
- **[Recommandation]** : proposition de l’analyse, à valider.
- **[Décision]** : choix qui reste au propriétaire. Les arbitrages sont regroupés dans la section 22 (T1 à T16), avec leurs options, avantages, inconvénients et la recommandation.

---

## 1. Compréhension du besoin

**Principe directeur [Exigence] :** noter rapidement ce qu’il reste à faire, retrouver facilement les actions et les cocher une fois réalisées.

Le propriétaire veut une **liste permanente et évolutive** des actions ponctuelles sur l’hébergement :
- achats ;
- réparations et entretien ;
- décoration, travaux et améliorations ;
- démarches administratives.

Ces tâches **ne sont liées à aucune réservation** : c’est la différence fondamentale avec la checklist de préparation, qui naît d’un modèle et appartient à un séjour.

| Emplacement | Rôle | Fréquence d’usage |
|---|---|---|
| Menu principal → Tâches | Liste, filtres, recherche, coche | Quotidien, **souvent sur smartphone dans l’hébergement** |
| Fiche d’une tâche | Création, modification, suppression | Occasionnel |
| Tableau de bord | Trois tâches les plus récentes, coche directe, ajout | Quotidien |
| Paramètres → Gestion des tâches | Activation et catégories | Rare |

**Décisions impératives du propriétaire [Exigence]** (message du 20 décembre 2026 et section 2 du cahier des charges) :
- entrée « Tâches » dans le menu principal ; **aucune** entrée « Préparation » ; accès actuels à la préparation conservés ;
- ni priorité, ni échéance, ni retard, ni urgence, **y compris dans le modèle de données**, les formulaires, les filtres et le tableau de bord ;
- deux états seulement : « À réaliser » et « Terminée » ; une tâche terminée peut être rouverte ;
- filtre « À réaliser » appliqué par défaut ;
- création possible avec le seul intitulé (sans catégorie ni description) ;
- aucune association à une réservation ;
- aucune barre de progression globale ;
- une tâche cochée dans « À réaliser » disparaît **après confirmation de son enregistrement** ;
- aucune nouvelle infrastructure Azure, aucune refactorisation importante non indispensable ;
- aucune régression de la préparation de l’hébergement ; données et règles des deux fonctionnalités **indépendantes** ;
- **T17** : compteur des tâches à réaliser sur l’entrée « Tâches » du menu (badge rouge, absent à zéro, « 99+ » au-delà de 99, indépendant des filtres, accessible, fondé sur les données confirmées par le serveur, actualisé après chaque opération confirmée et après les modifications faites ailleurs, sur toutes les pages ; section 25).

Ce que ce n’est pas (section 12 du cahier des charges) :
- ni gestion de projet, ni Kanban ;
- ni responsables, sous-tâches, dépendances, récurrence ou rappels ;
- ni pièces jointes, photos, budgets ou stocks ;
- ni export ou impression des tâches.

**Contexte qui pèse sur la conception :**
- **Usage mobile, réseau parfois faible** dans l’hébergement : une coche ne doit jamais être perdue en silence.
- **Deux propriétaires, deux appareils** : des modifications sur des tâches différentes ne doivent jamais s’écraser.
- **Production en service avec des données réelles** depuis le 18 décembre 2026 : migration non destructive, retour arrière possible, rien d’injecté en production (pas de catégories d’exemple).
- **White-label** : aucun libellé propre aux Chambres des Secrets, catégories vides par défaut.

## 2. Analyse de l’existant

### 2.1 Architecture actuelle (vérifiée dans le code)

- **Monolithe modulaire en npm Workspaces** :
  - `shared` contient les règles pures (validation, migrations, calculs), sans React, DOM, Node ni Azure ;
  - `backend` est un serveur Express 5 qui fait autorité ;
  - `frontend` (React, Vite) n’écrit aucune donnée métier dans le navigateur (V0.4.6.0).
- **Persistance Azure Table Storage** (`backend/src/storage/partitionStore.ts`) :
  - la seule abstraction de stockage est la **partition** (`PartitionStore` : `list`, `get`, `transact`) ;
  - `persistence.ts` fabrique une partition par couple (table, clé) : `Configuration`/`CONFIGURATION` et `Planning`/`PLANNING` ;
  - deux implémentations de même comportement : Azure (Azurite en local) et mémoire (tests).
  - **Ajouter une partition ne crée aucune ressource Azure** : c’est une valeur de `PartitionKey` dans une table existante.
- **Concurrence** :
  - ADR-018 : ETag global de `CONFIG_VERSION` pour la configuration, révision par réservation (If-Match obligatoire), `SCHEDULE_VERSION`, ETag de `SYSTEM` ;
  - ADR-070 (V0.9.2.0) : opérations ciblées sur une tâche de checklist, **sans If-Match**, fusionnées par le serveur (lecture, opération pure de `shared`, remplacement conditionné par l’ETag, nouvelle tentative).
- **Paramètres** : brouillon local, bouton « Enregistrer » ; chaque rubrique est envoyée à son point d’accès (`/settings`, `/settings/pricing`, `/settings/preparation`…) avec `If-Match` sur `CONFIG_VERSION` (`frontend/src/api/settingsSync.ts`). Les huit rubriques sont présentées par ordre alphabétique.
- **Sauvegardes** (`backend/src/backups/`) : document au format de données 8 ; restauration et import sous maintenance persistante, sauvegarde préalable, écriture idempotente, contrôle d’intégrité, reprise après interruption (ADR-043).
- **Navigation** : `app/paths.ts` (adresses en anglais), menu à cinq entrées (`App.tsx`), barre fixe en bas d’écran sur smartphone (`08-ajustements-mobile.css`), filtres conservés en mémoire pendant la navigation (Revenus, Réservations).
- **Autorisation** : Easy Auth, liste des identités autorisées, un seul niveau d’autorisation (AB10), anti-CSRF (`Origin` et en-tête personnalisé) sur toute écriture. Tout nouveau point d’accès sous `/api/v1` en hérite.
- **Tests** : 687 tests Vitest (couverture ≥ 90 % par fichier), test de concurrence entre deux processus sur Azurite, tests navigateur contre Express et Azurite (56 + 88 contrôles, axe-core), comparaison des styles.

### 2.2 La préparation de l’hébergement (V0.9.2.0), point de départ

| Élément | Fichier | Réutilisable pour les tâches ? |
|---|---|---|
| Règles pures (validation, limites, groupes, progression, opérations idempotentes) | `shared/src/checklist.ts` | **Non telles quelles** : modèle différent (copie d’un modèle, sections « générales » et « spécifiques », progression). Le **patron** (fonctions pures partagées entre serveur et interface) est repris. |
| Entité JSON unique par checklist, opérations sans If-Match | `backend/src/checklist/` | **Patron repris pour la coche** (opération idempotente sans If-Match), **pas le stockage** (section 4, arbitrage T1). |
| Modèle dans la configuration, enregistré par « Enregistrer » | `configuration/*`, `PUT /settings/preparation` | **Oui** : même mécanisme pour `PUT /settings/tasks` (arbitrage T2). |
| Cartes de catégories repliables, lignes à cocher, texte barré | `ReservationChecklistPage.tsx` (`Category`, `TaskRow`), `27-preparation.css` (`prep-cat`, `prep-cat-head`, `prep-task`) | **Oui**, à l’identique (classes CSS et composant de carte). |
| Interrupteur, rangées des paramètres, poignée ⠿, glisser-déposer, menu de la poignée, saisie sur place, ajout rapide, boîte de dialogue | `PreparationSettings.tsx` (`AddInline`, `MoveMenu`, gestion du pointeur), `InlineEdit` (exporté par `ReservationChecklistPage.tsx`), `prep-switch`, `prep-tpl-row`, `prep-dialog` | **Oui**, après une extraction limitée (arbitrage T13). |
| Relecture au retour sur l’onglet, toutes les 30 s ; garde avant de quitter | `useChecklist.ts` (`useOnReturn`), `useUnsavedChangesGuard` | **Oui** (`useOnReturn` à exporter). |
| File d’attente optimiste des opérations | `useChecklist.ts`, `checklistSync.ts` (`optimistic`) | **Non** : le cahier des charges impose d’attendre la confirmation avant de retirer une tâche de « À réaliser » (section 9). La **classification des échecs** (`failureAction` : réessayer ou abandonner) est reprise. |
| Masquage à l’impression | `.prep-no-print` | **Oui** pour la synthèse du tableau de bord. |

**Autres composants existants réutilisés** :
- cartes d’indicateurs `stat-card` (`StatCard.tsx`, `15-indicateurs-mensuels.css`) pour les deux compteurs ;
- boutons de filtre `reservation-filters` (onglets des Revenus) pour le choix « À réaliser / Terminées / Toutes » ;
- champs `label.field`, formulaire `booking-form`, `BackButton`, `section-card`, `settings-menu-item`.

### 2.3 Constats et incohérences à signaler

| N° | Constat | Traitement proposé |
|---|---|---|
| C1 | **Homonymie « tâche »** : la checklist de préparation parle déjà de « tâches » (« Ajouter une tâche », « 9/16 tâches réalisées »), et l’Accueil montrera les deux. | Contextes distincts : la préparation reste dans la carte « Prochain séjour » (« Préparation en cours »), la nouvelle carte s’intitule « Tâches à réaliser ». Libellés inchangés côté préparation. À surveiller en recette. |
| C2 | **Convention des filtres** : depuis V0.2.9.5 (décisions H1 et H3), les filtres de statut sont des **listes déroulantes**. Le cahier des charges demande un **contrôle segmenté** « À réaliser / Terminées / Toutes ». | Écart justifié (trois choix courts, un seul geste sur smartphone, style des onglets des Revenus déjà existant) ; catégorie en liste déroulante, conforme à H1. **Arbitrage T5.** |
| C3 | **Modèle conceptuel** : `sortOrder` et `isCompleted` du cahier des charges. | Conventions existantes : ordre des catégories = ordre du tableau (comme la préparation) ; `done` (comme la checklist). Sémantique identique. |
| C4 | **Paramètres** : la maquette du cahier des charges ne montre pas de bouton « Enregistrer ». | Toutes les rubriques s’enregistrent par « Enregistrer » (décision P4 pour la préparation) ; conservé par cohérence. **Arbitrage T2.** |
| C5 | **Ordre des rubriques** : « selon leur ordre actuel » = alphabétique. | « Gestion des tâches » en troisième position, après « Configuration de l’hébergement » (neuf rubriques). |
| C6 | **Convention If-Match** (ADR-018) : toute modification exige la révision ; une case cochée sur un second appareil serait refusée inutilement. | Stratégie hybride : coche sans If-Match (opération idempotente, comme ADR-070), fiche et suppression avec If-Match. **Arbitrage T4.** |
| C7 | **Barre de navigation du smartphone à six entrées** : mesurée dans les maquettes, « Réservations » et « Paramètres » sont à l’étroit sous 390 px. **Défaut préexistant** : à 320 px, la barre actuelle à cinq entrées déborde déjà (« Réservations », « Paramètres »). | Ajustement CSS appliqué **seulement quand l’entrée Tâches est présente** (police 10 px, espacements réduits) : tient à 360 px et plus ; rendu à cinq entrées inchangé. À 320 px, « Réservations » reste coupé de quelques pixels (comme aujourd’hui). **Arbitrage T7.** |
| C8 | **Restauration d’une sauvegarde antérieure** (formats 1 à 8, sans tâches) : la restauration remet l’état du fichier, donc **supprime les tâches actuelles**. | Comportement cohérent avec toute restauration (sauvegarde préalable automatique) ; avertissement explicite dans l’analyse du fichier. **Arbitrage T10.** |
| C9 | **Impressions existantes** : le cahier des charges demande de ne pas les modifier. | Synthèse des tâches masquée à l’impression de l’Accueil (même règle que la préparation en V0.9.2.0). |
| C10 | **Texte libre** : intitulés et descriptions peuvent contenir des données personnelles (nom d’un artisan, d’un voyageur). | Pas d’anonymisation (tâches non liées aux voyageurs) ; règle d’usage ajoutée à CONFIDENTIALITE.md (ne pas y saisir de données de voyageurs) ; aucun libellé dans les journaux (AB09). |
| C11 | **Compteurs** : la maquette du cahier des charges place le libellé au-dessus du nombre. | Composant `stat-card` existant (nombre puis libellé), adaptation à l’identité visuelle, sans icône ni couleur d’urgence. |
| C12 | **Conservation des tâches terminées** : conservées indéfiniment, la liste croît. | Limite technique de 1 000 tâches (AUD-16) avec message explicite ; les tâches terminées restent supprimables. **Arbitrage T14.** |
| C13 | **T17 : sur ordinateur, la barre de navigation n’affiche aucune icône** (`nav .nav-icon { display: none }`, seuls les libellés sont visibles ; icônes réservées au smartphone). « En bas à droite de l’icône » n’est donc réalisable que sur smartphone. | Sur ordinateur, badge placé juste après le libellé « Tâches », dans le bouton ; sur smartphone, en bas à droite de l’icône. **Arbitrage T17-a.** |
| C14 | **T17 : rythme de synchronisation.** L’application interroge déjà `/bootstrap` au démarrage, au retour sur l’onglet et toutes les 60 s (D5 de V0.4.1.0) pour repérer les modifications faites ailleurs. La relecture toutes les 30 s propre à la page des tâches, proposée en section 9, ajouterait des requêtes et une seconde source. | La relecture des tâches s’adosse à ce contrôle existant (empreinte des tâches dans `/bootstrap`) ; plus de relecture à 30 s propre aux tâches. **Arbitrage T17-c**, section 25. |

## 3. Architecture cible proposée

```text
shared/src/tasks.ts           règles pures : validation, limites, recherche sans accents,
                              filtres, tri, groupes par catégorie, compteurs, normalisation
                              des catégories supprimées ; utilisées par le serveur et l’interface
backend/src/tasks/            modèle d’entité, dépôt (partition TASKS de la table Planning),
                              service (contrôles, révisions, idempotence), routes /api/v1/tasks
backend/src/configuration/    TASK_SETTINGS (activation, catégories) et PUT /settings/tasks
backend/src/backups/          format 9 : sauvegarde, analyse, import et restauration des tâches
frontend/src/api/tasksSync.ts requêtes et classification des échecs
frontend/src/app/TasksContext.tsx  ÉTAT UNIQUE DES TÂCHES de l’application (T17) : liste
                              confirmée par le serveur, chargée une fois, mise à jour par la
                              réponse de chaque écriture, relue quand l’empreinte de /bootstrap
                              change ; lue par le menu, le tableau de bord, la liste et la fiche
frontend/src/pages/           TasksPage (liste), TaskFormPage (création, modification)
frontend/src/pages/settings/  TasksSettings (rubrique « Gestion des tâches »)
frontend/src/components/      TasksHomeCard (tableau de bord), briques communes extraites (T13)
```

Principes :
- **Indépendance [Exigence]** : aucune donnée, aucun type, aucun point d’accès, aucune règle partagés avec la préparation. Seuls les composants **d’affichage** et le CSS sont communs. Désactiver l’une n’affecte pas l’autre.
- **Le serveur fait autorité** : dates de création, de réalisation et de modification posées par le serveur ; références de catégorie et limites contrôlées par le serveur avec les mêmes fonctions de `shared`.
- **Proportionné** : ni nouvelle table, ni nouvelle ressource Azure, ni WebSocket ; relecture adossée au contrôle périodique existant de `/bootstrap` (T17, section 25).
- **Un seul état des tâches dans l’interface (T17)** : le menu, le tableau de bord, la page Tâches et la fiche lisent la même liste confirmée ; les compteurs sont calculés à partir d’elle par les fonctions de `shared`, jamais stockés ni dupliqués.

## 4. Modèle de données recommandé

### 4.1 Paramètres (table `Configuration`, partition `CONFIGURATION`)

Nouvelle entité **`TASK_SETTINGS`**, à côté de `CHECKLIST_TEMPLATE`, comptée dans `CONFIG_VERSION` :

```ts
type TaskSettings = {
  enabled: boolean;                       // désactivée par défaut (T6)
  categories: { id: string; name: string }[]; // ordre du tableau = ordre d’affichage
};
```

- Côté interface, exposé dans `settings.tasks` (lu par `/bootstrap`, comme `settings.preparation`).
- Absente (installation existante) : `{ enabled: false, categories: [] }`, sans écriture.
- **Aucune couleur ni icône** de catégorie [Exigence].
- Catégories **indépendantes** de celles de la préparation [Exigence] : identifiants propres, aucun lien.

### 4.2 Tâches (table `Planning`, **nouvelle partition `TASKS`**)

Une entité **`TASK_<id>`** par tâche (arbitrage T1) :

```ts
type Task = {
  id: string;                  // UUID créé par le client (nouvelle tentative sans doublon)
  categoryId: string | null;   // null : « Sans catégorie »
  title: string;               // obligatoire, non vide après suppression des espaces
  description: string | null;  // facultative, multiligne ; null si vide
  done: boolean;               // « isCompleted » du cahier des charges
  createdAt: string;           // ISO 8601, posé par le serveur, non modifiable
  updatedAt: string;           // posé par le serveur
  completedAt: string | null;  // posé par le serveur ; non null si et seulement si done
  revision: number;            // exposée dans l’ETag "<n>" (If-Match de la fiche)
};
```

- **Aucun champ** `priority`, `dueDate`, `reservationId` [Exigence], ni dans l’entité, ni dans les contrats Zod, ni dans OpenAPI : un test le vérifie.
- **Invariant** : `done ⇔ completedAt !== null`, garanti par le serveur et vérifié à la lecture et à l’import.
- **Compteurs calculés**, jamais stockés [Exigence].
- Propriétés de l’entité : `title`, `description`, `categoryId`, `done`, `createdAt`, `updatedAt`, `completedAt`, `revision`, `schemaVersion`. Entité contrôlée par `shared` à la lecture ; une entité illisible n’est jamais ignorée en silence (même règle que la checklist).
- **Catégorie supprimée** : une référence inconnue vaut « Sans catégorie » partout (normalisation par `shared`), et elle est réécrite à `null` à la prochaine modification de la tâche et dans les sauvegardes (arbitrage T3).
- **Dates** : instants ISO stockés ; affichage dans le fuseau de l’hébergement (Europe/Paris, `clock.ts`), par exemple « Créée le 20 décembre 2026 ».

### 4.3 Format de données 9

- Étape de migration 8 → 9 (`shared/src/migrations.ts`), pure et testée : ajoute `settings.tasks = { enabled: false, categories: [] }` et `tasks = []`.
- `Data.tasks?: Task[]` dans `dataContent.ts` ; validation dans `validation.ts` :
  - identifiants uniques ;
  - limites ;
  - invariant `done`/`completedAt` ;
  - référence de catégorie inconnue **normalisée** à `null` avec un avertissement, sans refus.
- Les formats 1 à 8 restent importables (fichiers de test ajoutés pour le format 9).

### 4.4 Limites (AUD-16, arbitrage T14)

| Limite | Valeur proposée | Référence existante |
|---|---|---|
| Catégories | 30 | Catégories de la préparation |
| Nom d’une catégorie | 150 caractères | Libellé de la préparation |
| Tâches (à réaliser et terminées) | 1 000 | — (5 000 réservations) |
| Intitulé | 150 caractères | Libellé de la préparation |
| Description | 5 000 caractères | Notes d’une réservation |

Une entité de tâche fait au plus environ 10 Ko, loin des limites du service (32 000 caractères par propriété, 1 Mo par entité). Une sauvegarde de 1 000 tâches pleines reste sous la borne de 10 Mo.

## 5. Règles calculées (dans `shared/src/tasks.ts`)

- **Recherche** sur l’intitulé et la description, **insensible à la casse et aux accents** (`normalize('NFD')`, marques diacritiques retirées) [Exigence, « idéalement »].
- **Filtre d’état** : À réaliser (défaut), Terminées, Toutes. **Filtre de catégorie** : toutes, une catégorie configurée, « Sans catégorie ». Combinés avec la recherche [Exigence].
- **Groupes** : catégories dans l’ordre configuré, puis « Sans catégorie » en dernier ; groupes vides masqués [Exigence].
- **Tri** (arbitrage T9) : à réaliser de la plus récente à la plus ancienne (création) ; terminées par date de réalisation décroissante ; dans « Toutes », les tâches à réaliser avant les terminées dans chaque catégorie ; à égalité, ordre de l’identifiant (tri stable).
- **Compteurs globaux** : à réaliser et terminées, sur toutes les tâches, **indépendamment des filtres** [Exigence]. La même fonction (`taskCounts`) alimente les deux compteurs de la page, le nombre de la carte du tableau de bord et le badge du menu (T17).
- **Libellé du badge (T17)** : rien à zéro, le nombre de 1 à 99, « 99+ » au-delà (`badgeText`) ; texte accessible « N tâches à réaliser » avec le nombre réel.
- **Empreinte des tâches (T17)** : nombre de tâches à réaliser, nombre total et date de modification la plus récente (`tasksSignature`), calculée de la même façon par le serveur (dans `/bootstrap`) et par l’interface (sur sa liste).
- **Compteur d’une carte** : nombre de tâches **affichées** dans la carte [Exigence].
- **Tableau de bord** : les trois tâches à réaliser les plus récemment créées [Exigence].

## 6. Évolutions de l’API (`/api/v1`, OpenAPI enrichie)

| Méthode et adresse | Rôle | Concurrence | Réponses |
|---|---|---|---|
| `GET /bootstrap` (modifié, T17) | Ajout de `tasks` : empreinte `{ open, total, updatedAt }` calculée à la lecture (rien de stocké) ; `null` si la gestion est désactivée | — | 200 |
| `PUT /settings/tasks` | Activation et catégories | If-Match `CONFIG_VERSION` | 200, 400, 412, 428, 503 |
| `GET /tasks` | Toutes les tâches (lecture permise même désactivée) | — | 200 |
| `GET /tasks/:id` | Une tâche (lien direct vers la fiche), ETag | — | 200, 404 |
| `POST /tasks` | Création, identifiant fourni par le client | Idempotente : même identifiant et même contenu → 200 ; contenu différent → 409 | 201, 200, 400, 409, 503 |
| `PATCH /tasks/:id` | Fiche : intitulé, description, catégorie, état | **If-Match** (révision) | 200, 400, 404, 409, 412, 428, 503 |
| `POST /tasks/:id/complete` | Coche | **Sans If-Match**, idempotente (déjà terminée : inchangée, date d’origine conservée) | 200, 404, 409, 503 |
| `POST /tasks/:id/reopen` | Décoche (date de réalisation effacée) | **Sans If-Match**, idempotente | 200, 404, 409, 503 |
| `DELETE /tasks/:id` | Suppression définitive confirmée | **If-Match** | 204, 404, 412, 428, 503 |

Codes métier (RFC 9457, `code` sans donnée) :
- `TASKS_DISABLED` (409) : écriture alors que la gestion est désactivée ;
- `UNKNOWN_CATEGORY` (409) : catégorie supprimée entre-temps (l’interface relit les paramètres et conserve la saisie) ;
- `LIMIT_REACHED` (409), `ID_CONFLICT` (409), `MAINTENANCE` (503), `NOT_FOUND` (404).

Les actions `complete` et `reopen` suivent la forme des actions existantes (`POST /reservations/:id/anonymize`) ; elles rejoignent les exceptions à If-Match déjà déclarées dans le test d’OpenAPI (ADR-070). **Traçabilité** : identifiant de la tâche et opération seulement, jamais l’intitulé ni la description (AB09).

## 7. Persistance

- **Coche** : enregistrée dès le clic, sans bouton [Exigence] ; une requête par coche.
- **Fiche** : enregistrée par « Enregistrer » [Exigence] ; « Annuler » n’enregistre rien ; protection contre la double soumission ; saisie conservée en cas d’échec.
- **Paramètres** : brouillon enregistré par « Enregistrer » (T2).
- **Mises à jour ciblées par tâche** [Exigence] : chaque écriture touche une seule entité ; aucune réécriture de la liste.
- **Maintenance** (restauration, import) : écritures refusées (503) ; contrôle de `SYSTEM` avant chaque écriture, comme la checklist. Une écriture validée juste avant la mise en maintenance serait détectée par le contrôle d’intégrité de la restauration, qui recommence (procédure idempotente).
- **Retour arrière** vers V0.9.2.0 : les dépôts actuels lisent leur partition par préfixe ; la partition `TASKS` et l’entité `TASK_SETTINGS` sont ignorées. Aucune donnée existante n’est modifiée par la mise à niveau.

## 8. Cycle de vie d’une tâche

```text
            création (intitulé seul suffit)
                      │
                      ▼
   ┌──────────── À réaliser ◀──────────┐
   │  coche          │       décoche   │
   │  (completedAt   ▼       (completedAt effacé,
   │   = maintenant) Terminée ──────────┘ même tâche)
   │                 │
   └──── suppression définitive confirmée (depuis les deux états)
```

- La réouverture **ne crée pas** de nouvelle tâche [Exigence].
- Modification possible dans les deux états. Le changement d’état dans la fiche suit « Enregistrer » (T12).
- **Désactivation** de la fonctionnalité : menu et synthèse masqués, données conservées, réactivation sans perte [Exigence] ; écritures refusées (`TASKS_DISABLED`), lectures permises (comptage dans les paramètres).
- **Suppression d’une catégorie** : tâches conservées, classées « Sans catégorie » (T3).
- **Aucune anonymisation** (tâches sans lien avec les voyageurs, C10).
- **Suppression d’une réservation** : sans effet (aucun lien).

## 9. Accès concurrents et prévention des pertes

| Situation | Résultat |
|---|---|
| Deux appareils cochent des tâches différentes | Entités différentes : aucune interférence [Exigence]. |
| Deux appareils cochent la même tâche | Opération idempotente : terminée une seule fois, la première date de réalisation est conservée. |
| Un appareil coche, l’autre rouvre | Le dernier arrivé l’emporte (intention explicite et visible). |
| Deux fiches modifient la même tâche | La seconde reçoit **412** : saisie conservée, message « modifiée sur un autre appareil », affichage de la version actuelle (maquette 3, scénario « modification sur un autre appareil »). |
| Fiche ouverte pendant une coche ailleurs | 412 à l’enregistrement (révision changée) : même traitement, sans perte. |
| Tâche supprimée ailleurs | Coche ou fiche → 404 : « Cette tâche a été supprimée sur un autre appareil » ; liste relue. |
| Catégorie supprimée pendant une saisie | 409 `UNKNOWN_CATEGORY` : paramètres relus, saisie conservée, choix de catégorie à refaire. |
| Création renvoyée après une coupure | Identifiant du client : 200 avec la tâche existante, **aucun doublon** [Exigence]. |
| Réseau coupé pendant une coche | Case remise à l’état confirmé, message et « Réessayer » [Exigence] ; rien n’est perdu en silence. |

**Relecture (révisée par T17)** : la liste est chargée une fois au démarrage, puis relue seulement lorsque l’empreinte des tâches renvoyée par `/bootstrap` diffère de celle de la liste affichée. `/bootstrap` est déjà interrogé au démarrage, au retour sur l’onglet et toutes les 60 s ; la relecture ne coûte donc **aucune requête périodique supplémentaire**, sur toutes les pages. Ni WebSocket, ni SignalR [Exigence]. Détail en section 25.

**Pourquoi pas de file d’attente optimiste comme la checklist ?** Le cahier des charges exige qu’une tâche ne disparaisse qu’**après confirmation**. Garder des coches en attente hors ligne contredirait cette règle et masquerait l’état réel. Une coche ne fait qu’une requête courte ; en cas d’échec, la case revient à l’état confirmé et l’utilisateur réessaie. C’est plus simple et plus honnête qu’une file d’attente.

## 10. Comportement de la coche (liste et tableau de bord)

1. La case se coche aussitôt et l’intitulé est barré, avec la mention discrète « Enregistrement… » ; les lecteurs d’écran reçoivent l’annonce par une zone `aria-live`.
2. À la confirmation du serveur :
   - si la tâche ne correspond plus au filtre (« À réaliser » ou « Terminées »), elle s’efface en 0,25 s, sans animation lorsque l’utilisateur a réduit les animations, puis disparaît ;
   - les compteurs de la page, le nombre de la carte du tableau de bord et le badge du menu (T17) sont actualisés ensemble, puisqu’ils lisent la même liste ; pendant l’enregistrement, aucun ne bouge ;
   - dans « Toutes », elle reste, barrée et atténuée.
3. En cas d’échec : case remise à l’état confirmé, bandeau « Modification non enregistrée : serveur injoignable » avec « Réessayer » [Exigence] ; compteurs et badge inchangés.
4. **Aucune notification de succès** à l’écran [Exigence] ; l’annonce aux lecteurs d’écran est discrète (zone visuellement masquée).
5. Pendant l’enregistrement, la case reste utilisable ; un second clic est mis en attente de la réponse, ce qui évite deux requêtes contradictoires.
6. Sur le tableau de bord, la tâche suivante prend la place libérée (trois tâches au plus).

Zones tactiles de 44 px, libellés sur plusieurs lignes, clavier et focus visible [Exigence]. Le chevron est un bouton distinct (« Ouvrir la tâche « … » »).

**Décision du propriétaire (recette locale, 20 décembre 2026)** : seule la case à cocher change l'état ; l'intitulé ne réagit plus au clic (le cahier des charges prévoyait « la case ou le libellé »). Une zone tactile de 44 px entoure la case, nommée « Tâche terminée : <intitulé> » pour les lecteurs d'écran ; la préparation de l'hébergement n'est pas concernée. Maquettes mises à jour.

## 11. Impacts sur l’existant

### 11.1 Fonctionnalités

| Domaine | Impact |
|---|---|
| Préparation de l’hébergement | **Aucun changement fonctionnel**. Seule l’extraction de composants d’affichage (T13), dans un commit séparé, vérifiée par ses 18 contrôles navigateur et la comparaison des styles (rendu identique attendu). |
| Navigation | Une sixième entrée « Tâches » lorsque la fonctionnalité est activée ; ajustement CSS de la barre du smartphone limité au cas à six entrées (T7). |
| Accueil | Nouvelle carte « Tâches à réaliser » lorsque la fonctionnalité est activée (T8), masquée à l’impression ; cartes existantes inchangées. |
| Paramètres | Neuvième rubrique « Gestion des tâches » ; `PUT /settings` exclut `tasks`, comme il exclut `preparation`. |
| Réservations, calendrier, revenus, exports, partages | Aucun. |

### 11.2 Sauvegardes et restauration

- **Format 9** : `settings.tasks` et `tasks` dans le document de sauvegarde (quotidienne, mensuelle, manuelle) ; taille contrôlée.
- **Analyse avant import** : nombre de tâches du fichier dans le résumé. Lorsque le fichier n’en contient pas alors que le serveur en a (T10, confirmé par le propriétaire), l’avertissement l’annonce explicitement, **avant toute confirmation** : « Ce fichier ne contient aucune tâche : les N tâches actuelles seront supprimées par la restauration. » Le même texte vaut pour une restauration depuis une sauvegarde du serveur.
- **Après une restauration** : l’interface relit toutes les données (comportement existant de V0.4.5.0), donc aussi les tâches ; le badge du menu reflète aussitôt les tâches restaurées (T17).
- **Restauration** : nouvelle étape idempotente de remplacement de la partition `TASKS` (écriture des tâches du fichier, suppression des autres), dans la procédure existante (maintenance, sauvegarde préalable, reprise, repli) ; tâches comprises dans le contrôle d’intégrité.
- **Anciennes sauvegardes** (formats 1 à 8) : migrées à l’import (fonctionnalité désactivée, aucune tâche) [Exigence].
- **Démonstration** : `demonstration.json` passe au format 9, avec des catégories et tâches fictives (celles des maquettes). **Rien de fictif en production** [Exigence].

### 11.3 Confidentialité

CONFIDENTIALITE.md : nouvelle ligne de l’inventaire (« Tâches de l’hébergement : intitulé, description, dates ; texte libre ; conservées jusqu’à suppression ; non anonymisées ; règle d’usage : pas de données de voyageurs »). Mêmes emplacements et protections que le reste des données (Azure Table Storage chiffré, sauvegardes).

### 11.4 Accessibilité

- Cartes : en-tête = bouton `aria-expanded` relié à son contenu ; compteur avec libellé (« 2 tâches affichées »).
- Contrôle segmenté : groupe nommé, boutons `aria-pressed`.
- Champs avec libellés visibles (« Rechercher », « Catégorie »), comme la liste des réservations.
- Fiche : intitulé marqué obligatoire, erreur reliée au champ (`aria-invalid`, `aria-describedby`), focus sur le champ en erreur.
- Liens de la description : nouvel onglet, `noopener noreferrer`, HTTP(S) seulement.
- Audit axe-core sur les nouvelles pages (tests navigateur).

### 11.5 Retour arrière

Revenir au paquet V0.9.2.0 est sans risque : les données des tâches restent stockées et ignorées. Une sauvegarde au format 9 n’est pas importable par V0.9.2.0 (version future refusée, comportement existant).

## 12. Composants graphiques réutilisés (capitalisation)

| Besoin du cahier des charges | Réutilisé |
|---|---|
| Cartes par catégorie, bordures discrètes, angles arrondis | `prep-cat` (bordure `#e2ded3`, rayon 12 px) |
| En-tête repliable, compteur, chevron | `prep-cat-head`, `prep-cat-count`, `prep-chevron` (composant de carte extrait, T13) |
| Lignes simples avec case à cocher, texte barré et atténué | `prep-task`, `prep-task.done` |
| Action discrète vers la fiche | `prep-icon-btn` avec chevron |
| États vides | `prep-empty` |
| Bouton d’ajout | `prep-outline` |
| Compteurs sobres | `stat-card` |
| Filtre segmenté | `reservation-filters` (`button.active`) |
| Recherche et catégorie | `label.field` |
| Fiche | `booking-form`, `BackButton`, `prep-danger` |
| Rubrique des paramètres | `prep-switch-row`, `prep-switch`, `prep-template-head`, `prep-tpl-row`, `prep-handle`, `prep-menu`, `prep-inline-edit`, `prep-dialog`, `settings-actions` |

**Feuille ajoutée : `28-taches.css`**, environ 150 lignes, sans nouvelle couleur. Elle contient :
- la mise en page de la page (en-tête, compteurs, outils) ;
- le contrôle segmenté sur trois colonnes au smartphone ;
- la mention « Enregistrement… » et l’effacement ;
- la carte du tableau de bord ;
- la fiche (dates, liens, actions) ;
- le masquage à l’impression.

Son contenu exact est dans les maquettes (bloc « Proposition : 28-taches.css »).

**Classes `prep-*`** : réutilisées telles quelles comme vocabulaire commun des listes à cocher (arbitrage T13) ; un commentaire en tête de `27-preparation.css` le précisera. Les renommer imposerait de toucher la préparation sans bénéfice fonctionnel.

## 13. Propositions ergonomiques

### 13.1 Page « Tâches » (maquette 1)

Ordre de haut en bas, une seule colonne sur ordinateur comme sur smartphone, largeur de 720 px comme la page de préparation :
1. titre « Tâches » et bouton principal « + Nouvelle tâche » ;
2. deux compteurs (À réaliser, Terminées) ;
3. contrôle segmenté **À réaliser** (sélectionné) / Terminées / Toutes ;
4. « Rechercher » (intitulé ou description) et « Catégorie » (Toutes les catégories, catégories, Sans catégorie) ; sur smartphone, l’un sous l’autre ;
5. cartes par catégorie, dépliées par défaut, sans barre de progression [Exigence].

États vides : les quatre textes du cahier des charges, avec « Réinitialiser les filtres » pour l’absence de résultat. États de chargement et « serveur injoignable » avec « Réessayer ».

**Contexte de la liste** [Exigence] :
- conservé en mémoire au retour d’une fiche ;
- réinitialisé (À réaliser, recherche vide, toutes les catégories) à chaque entrée par le menu ;
- réinitialisé après une création depuis la liste, pour que la nouvelle tâche soit visible.

### 13.2 Fiche (maquettes 2 et 3)

Page dédiée [Exigence], cohérente avec le formulaire de réservation :
- **Champs** : « Retour » en haut, puis Intitulé (obligatoire), Catégorie (Sans catégorie par défaut), Description (facultative).
- **En modification seulement** :
  - case « Tâche terminée » ;
  - liens de la description (T11) ;
  - « Créée le … · terminée le … » ;
  - « Supprimer » à gauche, en rouge, avec une boîte de confirmation ;
- **Boutons** : « Annuler » et « Enregistrer » à droite.
- **Création** : le focus est sur l’intitulé et la touche Entrée enregistre.
- **Retour après enregistrement** : vers l’origine (liste avec son contexte, ou tableau de bord).
- **Modifications non enregistrées** : protégées par la garde existante.

### 13.3 Paramètres → Gestion des tâches (maquette 4)

Reprise de la rubrique de la préparation :
- interrupteur « Activer la gestion des tâches » ;
- explication de la désactivation ;
- « Catégories » avec « + Ajouter » ;
- une carte listant les catégories (poignée ⠿ pour glisser ou menu Monter / Descendre, ✎ renommer sur place, 🗑 supprimer) ;
- état vide avec « Ajouter une catégorie » ;
- « Enregistrer ».

**Suppression d’une catégorie utilisée** : boîte de dialogue « La catégorie « Achats » contient 2 tâches. Elles seront conservées et classées dans « Sans catégorie » à l’enregistrement. » avec deux choix : Supprimer la catégorie, ou Annuler. Contrairement à la préparation, il n’y a pas de choix « supprimer avec ses tâches » [Exigence].

### 13.4 Tableau de bord (maquette 5)

Carte indépendante « Tâches à réaliser » [Exigence] :
- « Voir toutes › » ;
- « N tâches à réaliser » ;
- trois lignes (case, intitulé, catégorie en petit, chevron) ;
- « + Ajouter une tâche ».

Position recommandée : **après « Prochains événements », avant « Prochaines réservations »** (T8). Sans aucune tâche à réaliser : « Aucune tâche à réaliser. » et l’ajout. Carte absente si la fonctionnalité est désactivée, et non imprimée. Sans actions d’export, d’impression ni de partage (hors périmètre).

### 13.5 Navigation (maquette 6)

Entrée « Tâches » avec l’icône `ListTodo` de Lucide, déjà installée (aucune dépendance), **avant « Paramètres »** (T7). Elle n’apparaît que si la fonctionnalité est activée.

**Compteur (T17)** : badge rouge des tâches à réaliser sur l’entrée, en bas à droite de l’icône sur smartphone, juste après le libellé sur ordinateur (C13). Présentation détaillée en section 25.

### 13.6 Écart volontairement non proposé

Pas de notification « Annuler » après une coche : le cahier des charges exclut les notifications de succès, et la vue « Terminées » permet de rouvrir. Pas de champ d’ajout rapide dans la liste (T16).

## 14. Maquettes HTML produites

Dossier `docs/analysis/maquettes-0.9.3.0/`. Chaque fichier est autonome et s’ouvre par un double-clic, sans réseau ni dépendance. Chacun embarque la même petite application simulée et démarre sur son écran : on peut donc enchaîner les parcours (créer depuis la liste puis revenir, ouvrir une fiche depuis le tableau de bord, supprimer une catégorie puis voir la liste).

| Fichier | Écran | Scénarios |
|---|---|---|
| `index.html` | **Aperçu côte à côte ordinateur (1 280 px) et smartphone (390 px)**, choix de la maquette et du scénario, échec ou conflit simulé | — |
| `1-taches.html` | Page principale « Tâches » | Données fictives (6 à réaliser, 2 terminées), aucune tâche créée, toutes terminées, chargement, serveur injoignable |
| `2-nouvelle-tache.html` | Création | Formulaire vide, aucune catégorie configurée |
| `3-modifier-tache.html` | Modification | Tâche à réaliser (avec lien dans la description), tâche terminée ; modification sur un autre appareil (412) |
| `4-parametres.html` | Menu des paramètres et rubrique « Gestion des tâches » | Menu (neuf rubriques), catégories configurées, aucune catégorie, désactivée |
| `5-tableau-de-bord.html` | Tableau de bord réel avec la carte | Trois positions (après les prochains événements, recommandée ; après la carte de situation ; en fin de page), aucune tâche à réaliser, désactivée |
| `6-navigation.html` | Navigation principale et compteur (T17) | 6 tâches (Tâches sélectionnée), 6 tâches (non sélectionnée, Accueil), aucune tâche (badge absent), une tâche, plusieurs dizaines (42), plus de 99 (120 → « 99+ ») sélectionnée et non sélectionnée, variante « après Réservations », désactivée |

**Compteur dans toutes les maquettes (T17)** : le badge figure sur l’entrée « Tâches » de chaque maquette. Il évolue avec les actions simulées (création, coche, décoche, changement d’état dans la fiche, suppression, coche depuis le tableau de bord), seulement après la confirmation simulée. Il ne bouge pas pendant l’enregistrement ni en cas d’échec simulé, et ne dépend ni de la recherche, ni des filtres.

**Interactions simulées** :
- cocher et décocher, avec « Enregistrement… » puis disparition et compteurs actualisés ;
- basculer entre les filtres ;
- rechercher (casse et accents ignorés) ;
- filtrer par catégorie, y compris « Sans catégorie » ;
- replier et déplier une carte ;
- créer (intitulé obligatoire), modifier, supprimer avec confirmation ;
- protection des modifications non enregistrées ;
- dans les paramètres : ajouter, renommer, réorganiser (poignée et menu), supprimer une catégorie utilisée (les tâches passent dans « Sans catégorie »), désactiver (le menu Tâches disparaît) ;
- tableau de bord : coche directe, remplacement par la tâche suivante, ajout et retour au tableau de bord ;
- tous les états vides ;
- échec d’enregistrement simulé (case remise, « Réessayer ») ;
- conflit simulé dans la fiche.

**Fabrication** :
- CSS compilé de V0.9.2.0 (préparation comprise), en-tête, navigation, Accueil et menu des paramètres réels capturés sur la démonstration ;
- icônes Lucide du projet ;
- données fictives (catégories d’exemple du cahier des charges, jamais en production) ;
- la proposition de `28-taches.css` et l’ajustement de la barre du smartphone sont dans le bloc de style propre aux maquettes.

**Vérifications** : contrôlées dans Chrome headless à 1 280, 390 et 360 px. Aucune erreur JavaScript, aucun défilement horizontal ; les parcours ci-dessus ont été exécutés automatiquement (compteurs, disparition après confirmation, recherche sans accents, réinitialisation des filtres, catégorie supprimée, navigation sans l’entrée Tâches après désactivation).

**Vérifications du compteur (T17)**, mesurées dans tous les scénarios de la maquette 6 à 1 280, 390 et 360 px :
- badge entièrement dans son bouton ;
- aucun chevauchement avec le libellé ni avec les autres entrées ;
- hauteur de la barre identique avec et sans badge (58 px sur ordinateur, 67 px sur smartphone) ;
- texte accessible avec le nombre réel (« , 120 tâches à réaliser » pour « 99+ ») ;
- parcours simulé : 6 → 5 après une coche confirmée, 5 inchangé après une coche en échec, 6 après une réouverture, 7 après une création, 6 après un changement d’état dans la fiche, 5 après une suppression, 4 après une coche depuis le tableau de bord, 4 inchangé avec une recherche sans résultat.

**Limites** :
- Calendrier, Réservations et Revenus ne sont pas simulés.
- Les deux aperçus de `index.html` sont indépendants (chacun a ses données en mémoire).
- Un rechargement remet les données fictives.

## 15. Fichiers à créer ou à modifier

**À créer :**
- `shared/src/tasks.ts` et `tasks.test.ts`
- `backend/src/tasks/model.ts`, `repository.ts`, `service.ts`, `routes.ts` et `tasks.test.ts`
- `frontend/src/api/tasksSync.ts` et son test
- `frontend/src/app/TasksContext.tsx` (état unique des tâches de l’application, T17 ; remplace le `useTasks.ts` par page envisagé au départ) et son test
- `frontend/src/components/NavBadge.tsx` (badge du menu, T17)
- `frontend/src/pages/TasksPage.tsx`, `TaskFormPage.tsx`
- `frontend/src/pages/settings/TasksSettings.tsx`
- `frontend/src/components/TasksHomeCard.tsx`
- `frontend/src/components/checklistUi.tsx` (briques extraites, T13)
- `frontend/src/tasksView.ts` (contexte de la liste, fonctions pures) et son test
- `frontend/src/styles/28-taches.css`
- `frontend/scripts/fixtures/sauvegarde-format-9.json`
- `docs/analysis/ANALYSE_0.9.3.0.md` et `docs/analysis/maquettes-0.9.3.0/` (cette analyse)

**À modifier :**
- `shared` : `limits.ts`, `settings.ts` (`defaults.tasks`, validation), `migrations.ts` (format 9), `dataContent.ts`, `validation.ts`, `tableStorageModel.ts` si nécessaire.
- `backend` :
  - `persistence.ts` (partition `TASKS`) et `app.ts` ;
  - `configuration/` (`entities.ts`, `model.ts`, `repository.ts`, `service.ts` : empreinte des tâches dans `/bootstrap` (T17), `routes.ts`) ;
  - `contracts.ts`, `openapi.ts`, `openapi.json`, `openapi.test.ts` ;
  - `backups/document.ts`, `restore.ts` ;
  - `scripts/concurrency-test.mjs`.
- `frontend` :
  - `app/paths.ts` (`/tasks`, `/tasks/new`, `/tasks/:id`, section « Tâches ») et son test ;
  - `app/App.tsx` (menu et badge, fournisseur de l’état des tâches, routes, contexte de la liste) ;
  - `api/useServerStatus.ts` et `api/status.ts` (empreinte des tâches lue dans `/bootstrap`, T17) ;
  - `repositories/apiDataSource.ts` si nécessaire (type de la réponse de `/bootstrap`) ;
  - `pages/HomePage.tsx` (carte) ;
  - `pages/settings/SettingsPage.tsx` (rubrique) ;
  - `api/settingsSync.ts` (`PUT /settings/tasks`) ;
  - `hooks/useChecklist.ts` (export de `useOnReturn`) ;
  - `pages/ReservationChecklistPage.tsx` et `pages/settings/PreparationSettings.tsx` (imports des briques extraites, sans changement de comportement) ;
  - `styles/index.css`, `07-navigation-et-notifications.css` (badge, T17), `08-ajustements-mobile.css` (six entrées, position du badge) et `27-preparation.css` (commentaire) ;
  - `vitest.config.ts` (couverture) ;
  - `scripts/fixtures/demonstration.json` (format 9) ;
  - `scripts/test-browser-server.mjs`, `style-snapshot.mjs` ;
  - tests de compatibilité et de validation des sauvegardes.
- **Documentation** : ADR-071, `API_SPECIFICATION.md`, `DATA_MODEL.md`, `BACKUP_RESTORE.md`, `CONFIDENTIALITE.md`, `QUALITE.md`, `RECETTE.md`, `PROJECT.md`, `ROADMAP.md`, `AGENTS.md`, `version.json` et versions des paquets.

## 16. Dépendances

**Aucune nouvelle dépendance.** L’icône `ListTodo` est fournie par `lucide-react`, déjà installé (v0.468.0). La recherche sans accents utilise `String.prototype.normalize` ; le glisser-déposer reprend le code de la préparation.

## 17. Stratégie de tests

| Niveau | Contenu |
|---|---|
| `shared` (Vitest) | Validation, limites, invariant `done`/`completedAt`, recherche (casse, accents), filtres combinés, tri stable, groupes et « Sans catégorie » en dernier, catégorie supprimée normalisée, compteurs, migration 8 → 9, validation du format 9, absence des champs interdits ; T17 : `badgeText` (0 → rien, 1, 99, 100 → « 99+ »), `tasksSignature` (change à chaque création, coche, réouverture, modification, suppression ; identique pour deux listes identiques). |
| `backend` (dépôt en mémoire, Supertest) | Empreinte des tâches dans `/bootstrap` (T17 : valeurs, `null` si désactivée, aucune entité écrite) ; tous les codes de réponse ; idempotence de la création, de `complete` et de `reopen` ; If-Match (412, 428) ; maintenance ; désactivée ; catégorie inconnue ; limites ; traçabilité sans libellé ; `PUT /settings/tasks` ; sauvegarde, analyse, import et restauration au format 9 (interruption et reprise) ; import des formats 1 à 8. |
| Concurrence (deux processus, Azurite) | Coches simultanées de tâches différentes (aucune perte), même tâche cochée deux fois (une seule date), créations répétées du même identifiant (aucun doublon), modification concurrente de la fiche (un 412). |
| Interface (Vitest) | `tasksSync` (requêtes, classification des échecs), contexte de la liste (réinitialisation, conservation), adresses ; T17 : réducteur de l’état des tâches (réponse d’une écriture appliquée, suppression, liste conservée après un échec, relecture déclenchée seulement par une empreinte différente). |
| Navigateur (Express et Azurite) | Activation ; menu présent seulement si activé ; création avec le seul intitulé ; coche dans « À réaliser » puis disparition après confirmation ; réouverture ; recherche sans accents ; filtre de catégorie ; repli d’une carte ; modification et suppression ; catégorie supprimée → « Sans catégorie » ; synthèse du tableau de bord (coche, ajout, retour) ; désactivation sans perte ; import des formats 1 à 9, dont l’avertissement de suppression des tâches actuelles pour un fichier sans tâches ; T17 : badge présent et exact sur chaque page (Accueil, Calendrier, Réservations, Revenus, Paramètres), mis à jour après création, coche, réouverture, changement d’état dans la fiche, suppression et restauration, inchangé pendant l’enregistrement et après un échec, absent à zéro et si désactivée, « 99+ » au-delà de 99, mis à jour après une modification faite par une seconde session (contrôle de `/bootstrap`), position mesurée (dans le bouton, sans chevauchement, hauteur de barre inchangée) à 1 280, 390 et 360 px ; **préparation : ses 18 contrôles inchangés** ; axe-core sans violation. |
| Requêtes (T17) | Mesure dans le test navigateur : aucune requête `GET /tasks` périodique hors changement d’empreinte ; une seule lecture au démarrage. |
| Styles | Comparaison avec V0.9.2.0 : seuls changent la navigation (entrée « Tâches » et badge), l’Accueil (carte), le menu des paramètres et les nouvelles vues ; **les vues de la préparation doivent rester identiques** après l’extraction (T13) ; impressions inchangées. |
| Performances | Liste et tableau de bord avec 1 000 tâches (`npm run perf` ou mesure dédiée). |
| Recette | Locale (démonstration), puis sur Azure et sur smartphone réel par le propriétaire, si possible à deux appareils. |

Critères communs du lot : `npm run quality` (couverture ≥ 90 % par fichier), `npm run test:browser`, `npm audit`, `npm run package`.

## 18. Critères d’acceptation

Repris de la section 13 du cahier des charges, complétés par l’analyse :
- [ ] Menu « Tâches » accessible (fonctionnalité activée), aucun menu « Préparation » ajouté.
- [ ] Préparation de l’hébergement pleinement fonctionnelle (contrôles navigateur et styles inchangés), catégories indépendantes.
- [ ] Création possible avec le seul intitulé ; validation côté interface et côté serveur ; aucun doublon en cas de nouvelle tentative.
- [ ] Catégories créées, renommées, réorganisées et supprimées ; suppression conservant les tâches (« Sans catégorie »).
- [ ] Filtre « À réaliser » actif par défaut et à chaque entrée par le menu ; vues « Terminées » et « Toutes » fonctionnelles ; contexte conservé au retour d’une fiche.
- [ ] Recherche (casse et accents ignorés) et filtres combinables ; compteurs globaux indépendants des filtres et cohérents.
- [ ] Réalisation et réouverture persistantes ; date de réalisation posée et effacée par le serveur ; disparition de « À réaliser » après confirmation seulement.
- [ ] Modification et suppression possibles, conflits signalés sans perte de saisie.
- [ ] Aucun champ, filtre, tri ou indicateur de priorité, d’échéance ou de retard (vérifié aussi dans le modèle et les contrats).
- [ ] États vides, chargement et erreurs correctement traités.
- [ ] Données persistantes et accessibles depuis les appareils autorisés (Easy Auth, liste autorisée).
- [ ] Modifications concurrentes sur des tâches différentes sans écrasement (test à deux processus).
- [ ] Anciennes sauvegardes (formats 1 à 8) compatibles ; format 9 sauvegardé, restauré et importé ; suppression des tâches actuelles annoncée explicitement avant la confirmation d’une restauration sans tâches (T10).
- [ ] Désactivation sans perte de données, réactivation sans perte.
- [ ] Synthèse du tableau de bord compacte, cohérente avec la liste, non imprimée.
- [ ] Interfaces utilisables sur smartphone (360 px et plus) et ordinateur, sans défilement horizontal ; tests existants sans régression.
- [ ] **T17** : badge rouge sur l’entrée « Tâches », sélectionnée ou non, sur ordinateur et smartphone ; absent à zéro, nombre exact de 1 à 99, « 99+ » au-delà ; indépendant des filtres ; libellé accessible avec le nombre réel ; aucun chevauchement, hauteur de la barre inchangée ; absent avec l’entrée si la fonctionnalité est désactivée.
- [ ] **T17** : badge, compteurs de la page et carte du tableau de bord toujours égaux, actualisés ensemble après confirmation du serveur (création, réalisation, réouverture, suppression, état modifié dans la fiche, restauration) et après une modification faite ailleurs (au plus 60 s, ou au retour sur l’onglet) ; jamais modifiés par un échec ni remis à zéro artificiellement ; aucune requête périodique ajoutée.

## 19. Risques et points de vigilance

| Risque | Mesure |
|---|---|
| Régression de la préparation pendant l’extraction des composants | Commit séparé, sans changement de comportement ; 18 contrôles navigateur et comparaison des styles avant et après. |
| Barre du smartphone à six entrées trop serrée | Ajustement limité au cas à six entrées, mesuré dans les maquettes ; vérification sur le smartphone réel du propriétaire en recette. |
| Confusion entre les deux sortes de « tâches » (C1) | Intitulés de contexte distincts ; recette. |
| Restauration d’une ancienne sauvegarde supprimant les tâches (C8) | Avertissement dans l’analyse du fichier ; sauvegarde préalable automatique. |
| Croissance de la liste (tâches terminées conservées) | Limite de 1 000, message explicite ; tri et filtre « À réaliser » par défaut ; mesure de performance à 1 000. |
| Données personnelles dans le texte libre (C10) | Règle d’usage dans CONFIDENTIALITE.md ; aucun libellé dans les journaux. |
| Écriture d’une tâche pendant le début d’une restauration | Contrôle de la maintenance avant écriture ; le contrôle d’intégrité de la restauration détecte un écart et recommence (procédure idempotente). |
| Charge supplémentaire (T17 : empreinte calculée à chaque `/bootstrap`) | Lecture d’une partition de quelques centaines de petites entités toutes les 60 s par onglet ouvert, seulement si la gestion est activée ; aucune requête périodique ajoutée côté navigateur ; mesure en recette. La relecture à 30 s envisagée au départ est abandonnée (C14). |
| Badge en désaccord avec la liste (T17) | Une seule source dans l’interface (l’état des tâches) ; l’empreinte de `/bootstrap` ne sert qu’à déclencher une relecture, jamais à afficher un nombre. |
| Badge faux ou à zéro après un échec (T17) | La liste confirmée est conservée tant qu’une relecture n’a pas réussi ; avant le premier chargement réussi, le badge est absent (état inconnu), jamais « 0 ». |
| Badge serré sur la barre du smartphone (T17) | Position mesurée à 360 et 390 px dans les maquettes (dans le bouton, sans chevauchement) ; vérification sur le smartphone réel. |
| Rouge du badge perçu comme une alerte (T17) | Rouge existant de l’application, sans animation, sans icône d’alerte ; le cahier des charges l’a choisi en connaissance de cause (section 16). |
| Smartphone : ne pas « installer » l’application (incident du 20 décembre 2026) | Inchangé : consigne d’OPERATIONS_GUIDE.md (raccourci ou favori). |

## 20. Positionnement dans la navigation et le tableau de bord (synthèse)

- **Navigation** : Accueil, Calendrier, Réservations, Revenus, **Tâches**, Paramètres (T7). L’entrée n’existe que si la fonctionnalité est activée ; la préparation garde ses accès actuels (fiche de réservation, carte « Prochain séjour »). L’entrée porte le badge des tâches à réaliser (T17).
- **Tableau de bord** : carte « Tâches à réaliser » après « Prochains événements » (T8). L’état de l’hébergement et les arrivées et départs restent en tête ; les tâches passent avant la liste des réservations futures, souvent longue.

## 21. Recommandation de version

**0.9.3.0** (quatre segments, AB14) : évolution fonctionnelle de la phase 0.9.x avant 1.0.0.0, comme V0.9.2.0 ; paquets npm en 0.9.3 ; **format de données 9**. Le numéro est modifié au début de l’implémentation, après validation (T15).

## 22. Arbitrages (T1 à T16 validés)

**Arbitrages T1 à T16 validés par le propriétaire le 20 décembre 2026**, tous selon la recommandation : option (a) pour T1 à T13 et T16, valeurs proposées pour T14, version 0.9.3.0 et format de données 9 pour T15. Les options sont conservées ci-dessous pour mémoire. L’exigence complémentaire T17 et ses sous-arbitrages sont en section 25.

### T1 — Stockage des tâches

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Une entité `TASK_<id>` par tâche, partition `TASKS` de la table `Planning`** | Mises à jour ciblées par nature : deux tâches = deux entités, aucun conflit ; aucune limite de taille gênante (descriptions de 5 000 caractères) ; ETag par tâche pour la fiche ; aucune nouvelle table ni ressource ; indépendance totale de la préparation et du planning (partition distincte). | Une partition de plus dans les sauvegardes et la restauration (étape supplémentaire, idempotente). |
| (b) Une entité JSON unique, comme la checklist (ADR-070) | Code proche de la checklist. | Une propriété est limitée à 32 000 caractères : incompatible avec des descriptions et des centaines de tâches ; chaque coche réécrit toute la liste ; conflits fréquents entre appareils (nouvelles tentatives). |
| (c) Nouvelle table `Tasks` | Séparation maximale. | Change l’organisation de la production (nouvelle table créée au démarrage, procédures de remise à vide et d’exploitation à revoir) pour un gain nul. |

**Recommandation : (a).**

### T2 — Activation et catégories

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Entité `TASK_SETTINGS` dans la configuration, enregistrée par « Enregistrer » (`PUT /settings/tasks`, If-Match `CONFIG_VERSION`)** | Identique à la préparation (P4) et aux autres rubriques ; protection des modifications non enregistrées existante ; une seule requête. | La suppression d’une catégorie n’est effective qu’à l’enregistrement (dit dans la boîte de dialogue). |
| (b) Chaque action enregistrée aussitôt | Pas de bouton. | Incohérent avec les huit autres rubriques ; plus de requêtes et de conflits. |

**Recommandation : (a).**

### T3 — Suppression d’une catégorie utilisée

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Réaffectation logique** : référence inconnue = « Sans catégorie » partout (normalisation de `shared`), réécrite à `null` à la prochaine modification de la tâche et dans les sauvegardes | Atomique par construction (une seule écriture : les paramètres) ; robuste en cas d’échec ou de concurrence (une tâche créée au même moment avec l’ancienne catégorie est aussi classée « Sans catégorie ») ; aucun nombre de tâches limité par transaction. | Des références obsolètes restent stockées jusqu’à la prochaine modification (invisibles, identifiants UUID jamais réutilisés). |
| (b) Réécriture de toutes les tâches concernées à l’enregistrement | Données toujours « propres ». | Deux tables : impossible en une transaction ; état partiel possible en cas d’échec ; plus de 100 tâches = plusieurs transactions. |
| (c) Suppression refusée tant que la catégorie est utilisée | Simple. | Contraire au cahier des charges (déplacer vers « Sans catégorie »). |

**Recommandation : (a)**, avec la boîte de dialogue à deux choix (section 13.3).

### T4 — Concurrence et convention If-Match

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Hybride : coche et décoche sans If-Match (actions idempotentes `complete` et `reopen`), fiche et suppression avec If-Match (révision de la tâche)** | Une coche n’échoue jamais à cause d’une autre coche ; une saisie de texte n’écrase jamais en silence celle de l’autre appareil (412, saisie conservée) ; conforme à ADR-018 pour les modifications et à ADR-070 pour les actions ciblées. | Deux modes à documenter (ADR-071). |
| (b) Tout sans If-Match, dernier qui écrit gagne champ par champ | Le plus simple. | Perte silencieuse possible d’une description modifiée en même temps sur deux appareils. |
| (c) Tout avec If-Match | Uniforme. | Une coche faite sur un appareil dont la liste a 30 s de retard serait refusée : mauvaise expérience sur smartphone. |

**Recommandation : (a)**, consignée dans une ADR-071.

### T5 — Filtre d’état : contrôle segmenté ou liste déroulante

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Contrôle segmenté « À réaliser / Terminées / Toutes »** (cahier des charges, maquettes) | Un seul geste, état visible, idéal sur smartphone ; style existant (onglets des Revenus). | Écart à la convention des listes déroulantes de V0.2.9.5 (H1, H3). |
| (b) Liste déroulante | Conforme à H3. | Deux gestes, contraire aux maquettes du cahier des charges. |

**Recommandation : (a)** ; catégorie en liste déroulante (H1).

### T6 — Activation par défaut

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Facultative, désactivée par défaut** (proposition du cahier des charges) | Cohérent avec la préparation (P8) ; production inchangée au déploiement ; white-label. | Une activation dans les paramètres est nécessaire. |
| (b) Toujours active | Visible immédiatement. | Sixième entrée imposée à toute installation ; aucune possibilité de la masquer. |
| (c) Facultative, activée par défaut | Visible immédiatement, désactivable. | La production change d’aspect au déploiement, sans action du propriétaire. |

**Recommandation : (a).**

### T7 — Position de l’entrée « Tâches »

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Avant « Paramètres »** (Accueil, Calendrier, Réservations, Revenus, Tâches, Paramètres) | Les entrées actuelles gardent leur place, seul « Paramètres » se décale ; « Paramètres » reste en dernier. | Les tâches, d’usage fréquent, après les Revenus. |
| (b) Après « Réservations » | Regroupe les usages opérationnels. | Déplace « Revenus » (décision R1 : Revenus entre Réservations et Paramètres). |

**Recommandation : (a)**, avec l’ajustement CSS de la barre du smartphone limité au cas à six entrées (C7). Les deux positions sont visibles dans la maquette 6.

### T8 — Synthèse du tableau de bord

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Retenue, après « Prochains événements »** | L’essentiel du jour reste en tête ; visible sans faire défiler la longue liste des réservations. | Allonge l’Accueil (trois lignes au plus). |
| (b) Retenue, juste après la carte de situation | Plus visible. | Repousse les arrivées et départs, prioritaires. |
| (c) Retenue, en fin de page | Aucun déplacement. | Peu visible lorsque les réservations futures sont nombreuses. |
| (d) Non retenue | Accueil inchangé. | Moins d’usage quotidien. |

**Recommandation : (a).** Les trois positions sont visibles dans la maquette 5.

### T9 — Tri

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Proposition du cahier des charges** (à réaliser par création décroissante, terminées par réalisation décroissante, à réaliser avant terminées, tri stable) | Aucune donnée supplémentaire ; les nouveautés en tête ; aucune notion d’urgence. | Pas d’ordre personnalisé. |
| (b) Ordre manuel (glisser-déposer des tâches) | Contrôle total. | Champ d’ordre, conflits, complexité ; s’approche d’une priorité implicite. |

**Recommandation : (a).**

### T10 — Restauration d’une sauvegarde sans tâches (formats 1 à 8)

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Remplacement (tâches supprimées) avec avertissement explicite dans l’analyse du fichier** | Cohérent : une restauration remet l’état du fichier ; sauvegarde préalable automatique. | Peut surprendre : d’où l’avertissement. |
| (b) Conserver les tâches actuelles lorsque le fichier n’en contient pas | Aucune perte. | Restauration partielle, règle d’exception difficile à comprendre et à tester. |

**Recommandation : (a).**

### T11 — Liens dans la description

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Adresses HTTP(S) détectées, listées sous la description dans la fiche** (nouvel onglet, `noopener noreferrer`, aucun HTML interprété) | Utile pour les liens d’achat ; même règle que les adresses des plateformes. | Petite fonction de détection à tester. |
| (b) Texte brut seulement | Le plus simple. | Lien à copier à la main sur smartphone. |

**Recommandation : (a)** (maquette 3).

### T12 — Changement d’état dans la fiche

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Case « Tâche terminée » intégrée au formulaire, enregistrée par « Enregistrer »** | « Annuler » annule vraiment tout ; une seule requête (`PATCH` avec If-Match). | La coche de la fiche n’est pas immédiate (contrairement à la liste). |
| (b) Case enregistrée aussitôt | Même geste que la liste. | « Annuler » n’annulerait pas l’état : modèle mental confus. |

**Recommandation : (a).**

### T13 — Réutilisation du code de la préparation

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Extraction limitée** dans `components/checklistUi.tsx` : carte repliable, saisie sur place, ajout rapide, menu de la poignée, gestion du pointeur ; `useOnReturn` exporté ; classes `prep-*` réutilisées telles quelles | Aucune duplication ; aucun changement de comportement ; commit séparé vérifié par les tests de la préparation et la comparaison des styles. | Touche deux fichiers de la préparation (imports). |
| (b) Duplication | Aucun risque pour la préparation. | Environ 250 lignes en double, évolutions divergentes. |
| (c) Refonte générique (composants « liste à cocher » communs, classes renommées) | Architecture plus propre. | Refactorisation importante non indispensable, exclue par le propriétaire. |

**Recommandation : (a).**

### T14 — Limites

Proposées en section 4.4 : 1 000 tâches, intitulé de 150 caractères, description de 5 000, 30 catégories de 150 caractères. **Recommandation : valeurs proposées.**

### T15 — Version

**Recommandation : 0.9.3.0, format de données 9** (section 21).

### T16 — Création rapide

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Fiche dédiée seulement** (cahier des charges), focus sur l’intitulé, Entrée pour enregistrer, depuis la liste et le tableau de bord | Conforme aux maquettes du cahier des charges ; une seule manière de créer. | Un écran de plus qu’un champ intégré. |
| (b) En plus, champ « Ajouter une tâche… » en haut de la liste | Création en un geste. | Hors maquettes ; deux manières de créer ; encombre la page sur smartphone. |

**Recommandation : (a)** ; (b) pourra être reconsidérée après usage.

## 23. Plan d’implémentation

Après validation, chaque étape étant suivie de `npm run quality` et d’un commit atomique en français (règles de CLAUDE.md) :

1. **Version 0.9.3.0** (manifeste, paquets, OpenAPI régénérée).
2. **Extraction des briques communes** (T13), sans changement de comportement ; tests navigateur de la préparation et comparaison des styles : rendu identique.
3. **`shared`** : `tasks.ts`, limites, format 9 (migration, validation, contenu), tests.
4. **Serveur** :
   - `TASK_SETTINGS` et `PUT /settings/tasks` ;
   - partition `TASKS`, dépôt, service, routes ;
   - empreinte des tâches dans `/bootstrap` (T17) ;
   - sauvegarde, import et restauration au format 9 ;
   - OpenAPI, test de concurrence entre deux processus ;
   - démonstration au format 9 (données fictives).
5. **Interface** :
   - état unique des tâches (`TasksContext`) branché sur le contrôle existant de `/bootstrap` (T17) ;
   - adresses et navigation (ajustement du smartphone), badge du menu (T17) ;
   - page « Tâches », fiche, rubrique des paramètres, carte du tableau de bord ;
   - `28-taches.css`.
6. **Tests navigateur** (nouveaux contrôles, import des formats 1 à 9, axe-core) et capture des styles.
7. **Documentation** : ADR-071, API_SPECIFICATION, DATA_MODEL, BACKUP_RESTORE, CONFIDENTIALITE, QUALITE, RECETTE (section V0.9.3.0), PROJECT, ROADMAP, AGENTS.
8. **Recette locale** par le propriétaire (`npm run dev:demo`).
9. **Déploiement en production sur autorisation explicite** (session du principal ouverte par le propriétaire, sauvegarde vérifiée, `Deploy-Application.ps1`, tests de fumée, `az logout`). La fonctionnalité arrive désactivée, sans catégorie ni tâche.
10. **Recette sur Azure et sur smartphone réel**, puis validation du lot.

Aucune action Azure autre que le déploiement final, et seulement sur autorisation.

## 24. Décisions attendues du propriétaire

1. ~~Arbitrages T1 à T16~~ : **validés le 20 décembre 2026** selon les recommandations (section 22) ; T10 confirmé (suppression des tâches actuelles annoncée avant toute confirmation).
2. ~~Analyse complémentaire T17 et maquettes mises à jour~~ : **validées le 20 décembre 2026**.
3. ~~Sous-arbitrages T17-a à T17-c~~ : **validés** selon les recommandations (option (a) pour chacun), avec le liseré blanc du badge.
4. ~~Accord pour démarrer l’implémentation~~ : **donné le 20 décembre 2026** ; déploiement en production seulement après la recette et l’accord explicite du propriétaire.

## 25. T17 — Compteur des tâches à réaliser dans le menu principal

Exigence ajoutée par le propriétaire le 20 décembre 2026 (`TACHES.MD`, section 16). **[Exigence]** sauf mention contraire.

### 25.1 Besoin

Connaître à tout moment, sur toutes les pages, le nombre de tâches restant à réaliser, par un badge sur l’entrée « Tâches » du menu. Le badge n’exprime ni urgence ni priorité.

**Règles** :
- nombre de tâches non terminées, indépendant des filtres, de la recherche et des catégories ;
- absent à zéro ; nombre exact de 1 à 99 ; « 99+ » au-delà ;
- absent avec l’entrée lorsque la fonctionnalité est désactivée ;
- libellé accessible avec le nombre réel.

### 25.2 Présentation (maquette 6)

| | Smartphone (barre en bas) | Ordinateur (barre en haut) |
|---|---|---|
| Position | En bas à droite de l’icône `ListTodo`, au-dessus du libellé sans le toucher | **Juste après le libellé** « Tâches », dans le bouton (C13 : pas d’icône sur ordinateur), **T17-a** |
| Taille | 16 px de haut, chiffres de 10 px en gras | 18 px de haut, chiffres de 11 px en gras |
| Forme | Rond pour un chiffre, ovale au-delà (« 42 », « 99+ ») | Idem |
| Couleurs | Fond rouge `#a3242d` (rouge existant des actions de suppression), texte blanc (contraste 7,37:1) ; **liseré blanc de 2 px** qui détache le badge de l’icône et du fond : sur l’entrée sélectionnée, le rouge ne contraste qu’à 1,8:1 avec le vert foncé du thème, le liseré blanc assure la séparation (13:1) | Mêmes couleurs, sans liseré |
| Animation | Aucune | Aucune |

**Mesures dans les maquettes** (1 280, 390 et 360 px, entrée sélectionnée ou non, 1, 6, 42 et « 99+ ») :
- badge entièrement dans le bouton ;
- aucun chevauchement avec le libellé ni avec les autres entrées ;
- hauteur de la barre inchangée (58 px sur ordinateur, 67 px sur smartphone).

**Accessibilité** : le chiffre affiché est masqué aux lecteurs d’écran (`aria-hidden`) ; un texte visuellement masqué suit le libellé et donne le nombre réel. Le bouton est ainsi annoncé « Tâches, 120 tâches à réaliser », même quand « 99+ » est affiché.

### 25.3 Architecture : un état des tâches unique pour toute l’application (T17-b)

**Constat** : l’analyse initiale prévoyait une lecture des tâches par page (`useTasks`). Avec un badge présent sur toutes les pages, cette approche multiplierait les requêtes et créerait jusqu’à trois copies de la même liste (menu, tableau de bord, page), avec des écarts temporaires.

**Proposition** : `frontend/src/app/TasksContext.tsx`, fournisseur React placé dans la coque de l’application (`App.tsx`), sur le modèle du contexte des paramètres existant (`SettingsContext`). Aucune dépendance (ni Redux, ni bibliothèque de cache).

| Aspect | Règle |
|---|---|
| Contenu | La **liste des tâches confirmée par le serveur** (et son état : inconnu, chargé, en échec), rien d’autre. |
| Lecteurs | Badge du menu, carte du tableau de bord, page Tâches, fiche, rubrique des paramètres (nombre de tâches d’une catégorie). |
| Valeurs dérivées | Compteurs, groupes, trois tâches du tableau de bord : calculés à l’affichage par les fonctions de `shared` (`taskCounts`, `badgeText`…), **jamais stockés**, ni dans le navigateur, ni sur le serveur. |
| Écritures | Faites par les écrans (création, coche, réouverture, fiche, suppression) via `tasksSync` ; la **réponse du serveur** remplace la tâche dans l’état (ou la retire après une suppression). Tous les compteurs changent donc ensemble, au même instant, après confirmation. |
| État en cours d’enregistrement | Propre à l’écran (case cochée, « Enregistrement… ») ; il ne modifie pas l’état partagé : le badge ne bouge qu’après confirmation. |
| Échec | L’état partagé n’est pas modifié : aucun nombre erroné, aucun retour à zéro. |
| Désactivation | État vidé et lectures arrêtées ; entrée et badge absents. À la réactivation (enregistrement des paramètres), chargement. |
| Stockage | Mémoire de l’onglet seulement (AUD-06, V0.4.6.0 : aucune donnée métier dans le navigateur). |

Ce découpage supprime la duplication des états et les incohérences entre compteurs : il n’existe qu’une liste.

### 25.4 Synchronisation (T17-c)

| Événement | Action |
|---|---|
| Démarrage de l’application (fonctionnalité activée) | Une lecture `GET /tasks`. |
| Écriture confirmée sur cet appareil | État mis à jour par la réponse ; **aucune relecture**. |
| Contrôle existant de `/bootstrap` (démarrage, retour sur l’onglet, toutes les 60 s ; 30 s tant qu’un problème est affiché) | Le serveur ajoute l’empreinte des tâches (`open`, `total`, `updatedAt` le plus récent), calculée à la lecture. L’interface la compare à l’empreinte de sa propre liste : **relecture `GET /tasks` seulement si elles diffèrent** (modification faite sur un autre appareil ou un autre onglet). |
| Restauration ou import réussi | Relecture complète des données déjà prévue (V0.4.5.0), tâches comprises. |
| Échec d’une lecture | Liste précédente conservée ; nouvel essai au contrôle suivant. Avant le premier chargement réussi, badge absent (état inconnu), jamais « 0 ». |
| Plusieurs tâches modifiées ailleurs en même temps | Une seule relecture. |

**Pourquoi une empreinte et non un compteur stocké ?** Un compteur stocké est interdit par l’exigence et sa mise à jour serait une écriture concurrente de plus. Un marqueur de version (comme `SCHEDULE_VERSION`) obligerait chaque coche à écrire aussi ce marqueur dans la même transaction, ce qui ferait se heurter deux coches de tâches différentes. L’empreinte, calculée à la lecture, ne coûte aucune écriture et repère :
- les créations et suppressions (`total`) ;
- les coches et réouvertures (`open` et `updatedAt`) ;
- les modifications de la fiche (`updatedAt`).

**Coût** : côté navigateur, aucune requête périodique supplémentaire (le contrôle de `/bootstrap` existe déjà sur toutes les pages) ; côté serveur, une lecture de la partition `TASKS` par contrôle, seulement si la fonctionnalité est activée. Délai de prise en compte d’une modification faite ailleurs : 60 s au plus, immédiat au retour sur l’onglet ; c’est la règle existante pour les réservations et les paramètres (D5).

**Conséquence sur la section 9** : la relecture toutes les 30 s propre à la page des tâches est abandonnée ; la page Tâches suit la même règle que le reste de l’application.

### 25.5 Sous-arbitrages

#### T17-a — Position du badge sur ordinateur

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Juste après le libellé « Tâches », dans le bouton** | Lisible, aucun chevauchement, hauteur inchangée ; même badge que sur smartphone. | Pas « en bas à droite de l’icône », impossible sur ordinateur (C13). |
| (b) Afficher l’icône `ListTodo` sur ordinateur pour la seule entrée « Tâches » | Position littéralement conforme. | Entrée différente des cinq autres. |
| (c) Afficher les icônes de toutes les entrées sur ordinateur | Cohérent et conforme. | Modifie l’apparence de toute la barre (refonte non demandée). |
| (d) Badge sur le coin inférieur droit du bouton | Rappel de la position demandée. | Déborde sur le cadre du bouton et l’espace entre les entrées (risque de chevauchement). |

**Recommandation : (a).**

#### T17-b — État partagé des tâches

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Liste unique dans un contexte React de l’application (section 25.3)** | Une source, compteurs toujours égaux, aucune requête redondante ; modèle de `SettingsContext` déjà en place. | Le fournisseur vit dans la coque de l’application (quelques lignes dans `App.tsx`). |
| (b) Compteur seul partagé, liste lue par chaque page | Contexte plus petit. | Deux sources (compteur et liste) qui peuvent diverger ; plus de requêtes. |
| (c) Lecture par page, badge alimenté par sa propre requête | Aucun état partagé. | Requêtes multipliées, incohérences temporaires : contraire à l’exigence. |

**Recommandation : (a).**

#### T17-c — Détection des modifications faites ailleurs

| Option | Avantages | Inconvénients |
|---|---|---|
| **(a) Empreinte calculée dans `/bootstrap`, relecture si elle change (section 25.4)** | Aucune requête périodique ajoutée ; rien de stocké ; même rythme que les réservations et les paramètres. | `/bootstrap` lit une partition de plus. |
| (b) `GET /tasks` toutes les 60 s sur toutes les pages | Simple. | Double les requêtes périodiques de chaque onglet. |
| (c) Marqueur de version des tâches écrit à chaque modification | Détection exacte. | Écriture supplémentaire à chaque coche ; conflits entre coches de tâches différentes. |

**Recommandation : (a).**

### 25.6 Mise à jour de l’existant liée à T17

Les changements liés à T17 dans les autres sections sont repérés par la mention « T17 » :
- section 2.3, constats C13 et C14 ;
- section 3, architecture ;
- section 5, fonctions `taskCounts`, `badgeText` et `tasksSignature` ;
- section 6, `/bootstrap` ;
- section 9, relecture ;
- section 10, coche ;
- section 11.2, restauration ;
- sections 13.5 et 14, maquettes ;
- sections 15, 17, 18, 19 et 23 : fichiers, tests, critères, risques et plan.

Aucune nouvelle dépendance, aucune infrastructure, aucun stockage persistant. Préparation de l’hébergement non concernée.

### 25.7 Points de vigilance du propriétaire sur l’empreinte (20 décembre 2026)

Le propriétaire a demandé, à la validation de T17, de vérifier la fiabilité et le coût de l’empreinte. Conception retenue pour l’implémentation, sans remise en cause des arbitrages validés :

| Point de vigilance | Réponse |
|---|---|
| Détecter toute modification pertinente (intitulé, description, catégorie, état, suppression, réouverture, restauration) | Chaque écriture d’une tâche incrémente sa révision et pose sa date de modification. L’empreinte comprend, en plus de `open` et `total`, un **condensé FNV-1a 32 bits** de la liste triée des triplets « identifiant, révision, date de modification » de toutes les tâches (fonction pure de `shared`, sans dépendance). Toute création, modification, coche, réouverture ou suppression change au moins un triplet ou la liste. Une restauration remet d’autres révisions et dates (ou d’autres tâches) : le condensé change, et l’interface relit de toute façon toutes ses données après une restauration qu’elle a lancée. |
| Plusieurs modifications entre deux contrôles | Le condensé porte sur l’**état complet**, pas sur un événement : quelles que soient les modifications intermédiaires, l’état final diffère de l’état connu, donc il est détecté. Même une coche suivie d’une décoche change la révision (deux incréments). Une collision fortuite du condensé (probabilité de l’ordre de 1 sur 4 milliards par contrôle) est sans conséquence durable : la modification suivante, ou le retour sur la page, la rattrape. |
| Restauration | Relecture complète déjà déclenchée par l’interface qui restaure (V0.4.5.0) ; sur les autres appareils, le condensé change et provoque la relecture. |
| Réponse ancienne écrasant un état plus récent | L’état partagé tient un **numéro de génération**, incrémenté à chaque écriture confirmée. Une lecture complète lancée avant une écriture est ignorée si une écriture a été confirmée entre-temps, et une nouvelle lecture est faite. La réponse d’une écriture ne remplace une tâche que si sa révision est supérieure ou égale à celle de l’état. |
| Charge sur Azure Table Storage | **Une seule requête de lecture** de la partition `TASKS` par contrôle de `/bootstrap`, limitée par projection aux propriétés `done`, `revision` et `updatedAt` (ni intitulés ni descriptions) : jusqu’à 1 000 entités tiennent dans une page de réponse du service. Aucune lecture si la gestion est désactivée. |
| Lectures côté stockage | Au rythme existant de `/bootstrap` : une requête par onglet ouvert et par minute (et au retour sur l’onglet), soit au plus quelques milliers de transactions par jour, d’un coût négligeable (quelques centimes par mois au tarif du service). La liste complète (`GET /tasks`) n’est lue qu’au démarrage et lorsque l’empreinte change. |
| Échec de synchronisation | Dernier état confirmé conservé ; nouvel essai au contrôle suivant ; badge absent seulement avant le premier chargement réussi. |

