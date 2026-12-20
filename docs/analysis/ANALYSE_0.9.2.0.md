# Analyse V0.9.2.0 — Préparation de l’hébergement (checklists)

**Statut :** analyse et conception soumises au propriétaire le 20 décembre 2026, **validées le même jour** (« je valide l'ensemble ») : analyse, maquettes et arbitrages P1 à P12 selon les recommandations. Implémentation suivie dans ROADMAP.md (lot V0.9.2.0).
**Référence fonctionnelle :** `SPEC_PREPARATION_HEBERGEMENT.md` (racine du dépôt, non versionné à ce jour), lu intégralement.
**Maquettes :** `docs/analysis/maquettes-0.9.2.0/` (section 13).

Conventions du document :
- **[Exigence]** : exigence validée du cahier des charges, reprise telle quelle.
- **[Recommandation]** : proposition de l’analyse, à valider.
- **[Décision]** : choix qui reste au propriétaire. Les arbitrages sont regroupés dans la section 19, avec leurs options, avantages, inconvénients et la recommandation.

---

## 1. Compréhension du besoin

Le propriétaire veut savoir **en quelques secondes si l’hébergement est prêt** pour les prochains voyageurs. Il veut suivre les tâches réalisées et restantes, et ajouter des tâches propres à un séjour. Le principe directeur est le suivant : **configurer depuis les paramètres, personnaliser depuis la réservation, piloter depuis le tableau de bord.**

| Emplacement | Rôle | Fréquence d’usage |
|---|---|---|
| Paramètres → Préparation de l’hébergement | Modèle (checklist par défaut) et activation | Rare |
| Fiche de réservation | Résumé compact et accès | Occasionnel |
| Page dédiée | Exécution de la préparation, **sur smartphone, dans l’hébergement** | À chaque séjour |
| Tableau de bord, carte « Prochain séjour » | État d’un coup d’œil et accès direct | Quotidien |

Ce que ce n’est pas : ni un gestionnaire de tâches, ni une affectation de tâches à des personnes, ni des échéances, des notifications ou des statistiques (section 16 du cahier des charges).

**Contexte qui pèse sur la conception :**
- **Usage mobile pendant le ménage.** Une main est souvent occupée et le réseau de l’hébergement peut être faible. L’interface doit tolérer une coupure brève sans perdre ce qui a été coché.
- **Deux propriétaires, éventuellement en même temps.** L’un fait la salle de bain, l’autre les chambres : aucune case cochée ne doit écraser celle de l’autre.
- **Production en service avec des données réelles** depuis le 18 décembre 2026. La migration doit être non destructive, avec un retour arrière possible.

## 2. Analyse de l’existant

### 2.1 Architecture actuelle (vérifiée dans le code)

- **Monolithe modulaire en npm Workspaces.**
  - `shared` contient les règles pures.
  - `backend` est un serveur Express 5 qui fait autorité.
  - `frontend` est en React et Vite et n’écrit aucune donnée métier dans le navigateur (V0.4.6.0).
- **Persistance Azure Table Storage**, deux tables à une partition chacune :
  - `Configuration` : `SETTINGS`, `PLATFORM_<id>`, `OPTION_<id>`, le marqueur `CONFIG_VERSION` et l’entité `SYSTEM` ;
  - `Planning` : `RESERVATION_<id>` et le marqueur `SCHEDULE_VERSION`.
- **Contrôle de concurrence (ADR-018)** :
  - ETag global de `CONFIG_VERSION` pour la configuration ;
  - révision de chaque réservation, exposée dans l’ETag (`"<n>"`) ;
  - `SCHEDULE_VERSION`, mis à jour dans chaque transaction du planning ;
  - mutex applicatif dans le processus (jamais seule garantie) ;
  - transactions de 100 opérations au plus ;
  - maintenance persistante pendant les restaurations.
- **Les lectures filtrent par préfixe de clé.** `PlanningRepository.read()`, `replaceAll()` et `references()` ne voient que `RESERVATION_*`, et `ConfigurationRepository` ne voit que `SETTINGS`, `PLATFORM_*` et `OPTION_*`. **Des entités d’un nouveau préfixe sont donc ignorées** par le code actuel : c’est ce qui rend possible un retour arrière vers V0.9.1.0 sans erreur (section 10.5).
- **Sauvegardes** :
  - format de données 7 de `shared/migrations.ts`, complété d’une section `server` ;
  - restauration et import sous maintenance avec sauvegarde préalable, reprise et repli (ADR-043) ;
  - migrations successives et testées des formats 1 à 7.
- **Synchronisation entre appareils** :
  - `useServerStatus` interroge `/bootstrap` au retour sur l’onglet et toutes les 60 s (30 s en cas d’incident) ;
  - un changement de `configVersion` ou de `planningVersion` déclenche une relecture ;
  - pas de WebSocket.
- **Paramètres** :
  - rubriques dans un menu trié par ordre alphabétique ;
  - brouillon local, bouton « Enregistrer » (`SettingsActions`) et protection des modifications non enregistrées (`useUnsavedChangesGuard`) ;
  - bouton « Retour » dans l’en-tête de la rubrique.
- **Composants réutilisables** : `SectionCard`, `InfoPanel` (en-tête gris, icône Lucide, corps), `BackButton`, `ReservationRow` (résumé avec surcouche cliquable), `toast`, boutons `primary`, palette existante.
- **Icônes** : `lucide-react` 0.468, déjà installé ; `ClipboardCheck` y est disponible.

### 2.2 Constats et incohérences à signaler

| # | Constat | Conséquence |
|---|---|---|
| C1 | **Il n’existe pas de réservation « annulée »** dans MonPtiSéjour : décision A8 du 6 décembre 2026, confirmée par AB02. Une réservation est supprimée, jamais annulée. Les statuts sont À venir, En cours et Terminée, tous calculés. | L’état « Aucune préparation attendue (réservation annulée) » et les règles sur l’annulation (sections 8, 9, 10 et 17) **sont sans objet**. Le badge « Confirmée » des maquettes n’existe pas non plus et ne sera pas créé. Voir l’arbitrage P10. |
| C2 | **Le mot « préparation » est déjà employé** pour le temps entre deux séjours : « Horaires des séjours : arrivée, départ et préparation », l’état « ● En préparation » et « Encore 4 heures pour préparer l’hébergement » sur l’Accueil, `preparationWarnings` dans le serveur. | Risque de confusion dans le code. **[Recommandation]** Nommer le module technique `checklist` (`shared/checklist.ts`, entité `CHECKLIST_<id>`) et garder le libellé « Préparation de l’hébergement » à l’écran. Les deux notions se complètent bien sur l’Accueil : pendant une rotation, la carte affichera à la fois le temps restant et l’avancement de la checklist. |
| C3 | La carte « Prochain séjour » est un `InfoPanel` **dans** la carte « L’hébergement est actuellement ». Elle affiche le **séjour en cours** s’il y en a un, sinon la prochaine arrivée (`staySituation`). | Pendant un séjour en cours, la prochaine arrivée n’apparaît pas dans cette carte. Voir l’arbitrage P7. |
| C4 | **Le « liseré » des maquettes** (bordure gauche dorée) n’existe pas dans la carte « Prochain séjour » ; il n’existe que sur les lignes de la liste des réservations. | Rien à conserver dans la carte. Les maquettes n’en ajoutent pas. |
| C5 | **Il n’existe aucun interrupteur** dans l’application : les réglages sont des cases à cocher (« Suivre les versements et les encaissements »). | L’interrupteur [ON] des maquettes est un nouvel élément graphique, réduit (environ 25 lignes de CSS, case native `role="switch"`). Voir l’arbitrage P9. |
| C6 | **Le bouton « ‹ Retour » en haut à gauche** des maquettes diffère de la convention actuelle : bouton « Retour » dans l’en-tête de la rubrique pour les paramètres, en bas de page pour la fiche. | Les paramètres gardent la convention actuelle. La page dédiée place « Retour » en haut, comme dans le cahier des charges, car c’est une page d’exécution sur smartphone où le pouce cherche le retour en haut (écart mineur justifié). |
| C7 | L’application **ne prévoit aucun glisser-déposer** et n’a aucune dépendance pour cela. Le glisser-déposer natif du HTML fonctionne mal au toucher. | Voir l’arbitrage P5. |
| C8 | **La règle des séjours terminés** : la fiche reste modifiable après le départ (corrections administratives, AUD-14). | Le cahier des charges demande de privilégier la consultation seule. Voir l’arbitrage P6. |
| C9 | **Les libellés des tâches spécifiques sont du texte libre**, comme les notes, et peuvent contenir des données personnelles (« Lit bébé pour Léa »). L’anonymisation à 24 mois (AB13, décision D3) efface les notes. | Voir l’arbitrage P11. |
| C10 | La convention de l’API impose If-Match sur toute modification (428 sinon). Un If-Match sur la checklist entière ferait échouer par un 412 la case cochée par le second propriétaire, ce qui est contraire à la section 11 du cahier des charges. | Opérations ciblées par tâche, sans If-Match, fusionnées par le serveur. Voir l’arbitrage P3 ; une nouvelle ADR est nécessaire. |

## 3. Architecture cible proposée

**[Recommandation]** Aucune nouvelle table, aucune nouvelle ressource Azure, aucune dépendance. Tout s’insère dans les tables, les partitions et les mécanismes existants.

```text
shared/checklist.ts      types, limites, validation, état et progression,
                         regroupements, copie du modèle, application d'une opération
        │                (fonctions pures, testées à 90 % et plus)
        ├── backend/src/checklist/   modèle d'entité, dépôt, service, routes
        │      Configuration : CHECKLIST_TEMPLATE  (versionnée par CONFIG_VERSION)
        │      Planning      : CHECKLIST_<idRéservation>  (son propre ETag)
        └── frontend/src/
               pages/settings/PreparationSettings.tsx   rubrique (brouillon + Enregistrer)
               components/PreparationSummary.tsx        résumé (fiche, Accueil)
               pages/ReservationChecklistPage.tsx       page dédiée
               api/checklistSync.ts + hooks/useChecklist.ts
                                                        lecture, file d'opérations, reprise
```

## 4. Modèle de données recommandé

### 4.1 Modèle (paramètres)

**[Recommandation]** Le modèle fait partie des paramètres (`Settings.preparation`). Il arrive donc avec `/bootstrap`, figure dans les sauvegardes et passe par `SettingsContext` comme les autres réglages. Il est stocké dans **une entité dédiée** `CHECKLIST_TEMPLATE` de la partition `CONFIGURATION`, pour ne pas alourdir `SETTINGS` (limite de 64 Kio par propriété du service). Il est versionné par `CONFIG_VERSION` dans la même transaction, comme les plateformes et les options.

```ts
type ChecklistTemplate = {
  enabled: boolean;                              // false par défaut
  categories: { id: string; name: string }[];   // l'ordre du tableau fait foi
  tasks: { id: string; categoryId: string | null; label: string }[];
};
```

- **Ordre** : position dans le tableau, plutôt qu’un champ `sortOrder`. Il n’y a ni trou ni doublon à gérer, et une réorganisation ne réécrit qu’un tableau.
- **Identifiants** : UUID générés par `newId()` (existant).
- **Tâches** : `categoryId: null` désigne une tâche sans catégorie.

### 4.2 Checklist d’une réservation

**[Recommandation]** Une entité `CHECKLIST_<idRéservation>` dans la partition `PLANNING`, à côté de la réservation. Être dans la même partition permet une suppression atomique avec la réservation. L’entité a **son propre ETag** et ne touche ni à la révision de la réservation ni à `SCHEDULE_VERSION`.

```ts
type ReservationChecklist = {
  reservationId: string;
  initializedAt: string;            // ISO UTC
  updatedAt: string;
  revision: number;                 // compteur, pour repérer les changements faits ailleurs
  categories: { id: string; name: string }[];       // copie figée du modèle
  tasks: {
    id: string;                     // nouvel identifiant (indépendance)
    categoryId: string | null;      // catégorie de la checklist, ou null
    section: 'general' | 'specific'; // regroupement si categoryId est null
    label: string;
    done: boolean;
    completedAt: string | null;
    custom: boolean;                // origine : tâche spécifique (isCustom)
    updatedAt: string;
  }[];
};
```

- **Origine et regroupement, distingués comme le demande le cahier des charges** :
  - `custom` indique l’origine de la tâche ;
  - `categoryId` et `section` indiquent où elle est affichée ;
  - une tâche spécifique peut donc être rangée dans « Chambres », et une tâche du modèle sans catégorie apparaît dans « Tâches générales ».
- **Les sections « Tâches générales » et « Tâches spécifiques » sont virtuelles.** Elles ne sont pas stockées et ne s’affichent que si elles ne sont pas vides.
- **Les catégories d’une checklist sont figées.** Le cahier des charges ne prévoit pas de créer ou de renommer une catégorie depuis une réservation ; on évite ainsi toute une famille d’opérations.
- **L’état et la progression ne sont jamais stockés**, toujours calculés (section 5).
- **Aucun lien vers le modèle n’est conservé** (pas de `sourceTaskId`), ce qui garantit l’indépendance dans les deux sens.

### 4.3 Limites (AUD-16)

**[Recommandation]** Ces limites sont ajoutées à `LIMITS` :
- 30 catégories ;
- 100 tâches par modèle et par checklist ;
- libellés de 150 caractères au plus, non blancs.

Une checklist au maximum fait environ 27 000 caractères en JSON, sous la limite d’une propriété du service (32 000 caractères). Ces limites sont contrôlées par `entityErrors` (existant). Si un besoin réel les dépasse, la liste des tâches pourra être répartie sur plusieurs propriétés ; ce n’est pas proposé en V1.

## 5. Règles calculées (dans `shared`)

**[Exigence]** Les états sont calculés et ne sont jamais modifiables à la main. Ils n’ont aucun effet sur le statut de la réservation.

| État | Condition | Couleur | Texte et icône |
|---|---|---|---|
| À préparer | total > 0 et réalisé = 0 | Neutre `#626b65` | Icône presse-papiers |
| Préparation en cours | 0 < réalisé < total | Ambre : texte `#946018` (existant), barre `#b7802a` | Icône horloge |
| Hébergement prêt | total > 0 et réalisé = total | Vert `#247650` (existant) | Icône coche |
| Aucune tâche configurée | non initialisée, modèle vide | Neutre | Cercle pointillé |
| Aucune tâche à réaliser | initialisée, total = 0 | Neutre | Cercle pointillé |

- **Calculs** : pourcentage = `Math.round(réalisé / total × 100)`, 0 si le total est nul ; restant = total − réalisé.
- **Toutes les tâches comptent**, y compris celles qui sont masquées par le filtre et les tâches spécifiques.
- **Avant initialisation**, le total est le nombre de tâches du modèle et le nombre réalisé vaut 0, sans rien créer.
- **Une checklist vide n’est jamais prête.**
- **L’état est toujours indiqué par un texte**, jamais par la seule couleur.
- **Couleurs** : le vert et l’ambre sont déjà ceux de « ● Disponible » et « ● En préparation » sur l’Accueil. La seule couleur ajoutée est le remplissage ambre de la barre, choisi pour un contraste de 3:1 sur fond blanc.

## 6. Évolutions de l’API

Toutes les routes ci-dessous sont authentifiées, protégées contre les requêtes intersites (anti-CSRF), tracées sans contenu ni libellé (AB09), refusées en maintenance (503) et décrites dans OpenAPI.

| Méthode et adresse | Rôle | Concurrence | Codes |
|---|---|---|---|
| `PUT /settings/preparation` | Remplace le modèle et l’activation (rubrique enregistrée en une fois, comme `/settings/pricing`) | If-Match `CONFIG_VERSION` | 200, 400, 412, 428, 503 |
| `GET /reservations/:id/checklist` | Lecture seule. Ne crée jamais rien. Renvoie `{ initialized: false }`, ou la checklist et sa révision | — | 200, 404 |
| `POST /reservations/:id/checklist` | Initialise la checklist ; idempotent : 201 si créée, 200 si elle existait déjà | Création conditionnelle | 200, 201, 404, 409 (`CHECKLIST_DISABLED`, `STAY_ENDED`), 503 |
| `POST /reservations/:id/checklist/tasks` | Ajoute une tâche, avec un identifiant fourni par le client : un nouvel essai ne crée pas de doublon | Fusion par le serveur | 200, 400, 404, 409 |
| `PATCH /reservations/:id/checklist/tasks/:taskId` | Modifie une tâche : `done`, `label`, `categoryId`, `section`, `beforeTaskId` (déplacement) | Fusion par le serveur | 200, 400, 404 (tâche supprimée ailleurs), 409 |
| `DELETE /reservations/:id/checklist/tasks/:taskId` | Supprime une tâche ; idempotent | Fusion par le serveur | 200, 404, 409 |

- **Réponses** : chaque écriture renvoie la checklist complète et sa révision. La checklist est petite, et le client se recale ainsi sur l’état du serveur.
- **Contrats inchangés** : `GET /reservations`, `/bootstrap` (en dehors des paramètres, qui gagnent `preparation`), revenus, exports, CSV et partage ne changent pas.
- **Verbe `PATCH`** : c’est le premier `PATCH` de l’API. Il se justifie parce que seules les propriétés envoyées changent, ce qui permet la fusion entre deux appareils.

## 7. Persistance

- **Modèle** : il est écrit dans une transaction de la partition `CONFIGURATION` avec `CONFIG_VERSION`, exactement comme les plateformes et les options. Deux enregistrements concurrents du modèle donnent un 412, avec le bandeau « modifié par une autre session » existant.
- **Checklist** : chaque opération suit le cycle suivant dans le serveur :
  1. lire l’entité et son ETag ;
  2. appliquer l’opération avec une fonction pure de `shared` ;
  3. remplacer l’entité, en conditionnant l’écriture par l’ETag lu ;
  4. en cas de 412, recommencer (jusqu’à 5 tentatives).

  Deux opérations sur des tâches différentes **se composent toujours**, et aucune n’est perdue, même entre deux processus (chevauchement possible au redémarrage, ADR-005).
- **Enregistrement automatique** **[Exigence]** : chaque action est envoyée aussitôt, sans bouton « Enregistrer » et sans message de réussite.

## 8. Cycle de vie des checklists

| Événement | Comportement proposé |
|---|---|
| Création d’une réservation | Rien n’est créé. **[Exigence]** |
| Affichage de la fiche ou du tableau de bord | Lecture seule (`GET`). Avant initialisation, le résumé utilise le nombre de tâches du modèle. **[Exigence]** |
| Ouverture de la page dédiée | **Initialisation** (`POST`), idempotente et atomique. Le moment exact est l’arbitrage P2. |
| Initialisation simultanée sur deux appareils | La création conditionnelle de l’entité ne réussit qu’une fois. L’autre appareil reçoit la checklist existante (200), sans doublon. |
| Garantie contre les orphelins | La transaction d’initialisation **réécrit la réservation à l’identique** avec son ETag. Si la réservation a été supprimée entre-temps, rien n’est créé. La révision visible n’augmente pas. |
| Après initialisation | Indépendance totale du modèle, dans les deux sens. **[Exigence]** |
| Réservations existantes | Initialisation à la demande, sans migration de masse. **[Exigence]** |
| Séjour terminé | Checklist conservée et consultable. Pas de création rétroactive. Consultation seule : arbitrage P6. |
| Suppression d’une réservation | La checklist est supprimée **dans la même transaction**, conditionnée par son ETag. Si une case vient d’être cochée, la transaction échoue puis est recommencée (mécanisme existant). Aucun orphelin. |
| Désactivation | Accès et indicateurs masqués, données conservées. La réactivation restaure tout. Le serveur refuse les écritures sur les checklists (409 `CHECKLIST_DISABLED`). **[Exigence]** |
| Anonymisation à 24 mois | Arbitrage P11. |

Exemple du cahier des charges, vérifié par la conception : la réservation A est initialisée avec un modèle de 20 tâches. Une tâche est ensuite ajoutée au modèle. A garde ses 20 tâches, car c’est une copie sans lien avec le modèle. B, initialisée après, en reçoit 21.

## 9. Accès concurrents et prévention des pertes

| Situation | Traitement |
|---|---|
| A coche « Lavabo » pendant que B coche « Draps » | Deux `PATCH` distincts, fusionnés par le serveur. Les deux cases restent cochées. |
| A coche et B décoche la **même** tâche | Valeur absolue (`done: true` ou `false`) : la dernière écriture reçue l’emporte, sans erreur. Le résultat est visible des deux côtés au rafraîchissement suivant. Pour une case à cocher, c’est le comportement attendu. |
| A modifie le libellé d’une tâche que B coche | Champs différents : les deux changements sont conservés. |
| A supprime une tâche que B coche | B reçoit un 404 : la tâche disparaît de son écran avec le message « Cette tâche a été supprimée sur un autre appareil. » |
| Nouvel essai d’un ajout (réseau coupé après l’envoi) | L’identifiant est fourni par le client : la tâche existe déjà, la réponse est 200 et il n’y a pas de doublon. **[Exigence]** |
| Coupure de réseau pendant le ménage | **[Recommandation]** Les opérations sont gardées **en mémoire**, dans l’ordre, avec un affichage optimiste. Un bandeau propose « Réessayer », et un nouvel essai automatique est fait au retour du réseau. Une alerte est donnée avant de quitter la page tant que tout n’est pas envoyé (protection `beforeunload` existante). Rien n’est écrit dans le stockage du navigateur (V0.4.6.0, AUD-06). |
| Refus définitif (400, 409) | L’opération est retirée, l’état précédent est restauré et la cause est expliquée. **[Exigence]** |
| Changements faits par l’autre appareil | La checklist est relue à l’ouverture, au retour sur l’onglet et toutes les 30 s tant que la page est visible et qu’aucune opération n’est en attente. Le résumé de la fiche et de l’Accueil est relu à l’affichage et au retour sur l’onglet. Le cycle de `useServerStatus` est réutilisé : pas de WebSocket, pas de SignalR. **[Exigence]** |

## 10. Impacts sur l’existant

### 10.1 Fonctionnalités

| Domaine | Impact |
|---|---|
| Réservations (création, modification, liste, calendrier) | Aucun, à part la suppression qui retire aussi la checklist. Contrats inchangés. |
| Paramètres | Une rubrique de plus (huit rubriques), placée entre « Plateformes de réservation » et « Sauvegarde et restauration » dans l’ordre alphabétique. |
| Fiche de réservation | Un `InfoPanel` de plus, après « Options de l’hébergement » et avant « Tarification ». |
| Accueil | Un bloc dans la carte « Prochain séjour » si la fonctionnalité est active et si la carte montre la prochaine arrivée (arbitrage P7). |
| Revenus, exports, impression, partage | Aucun. **[Exigence]** Pas d’export de checklist en V1. |
| Concurrence du planning | Aucun impact sur `SCHEDULE_VERSION`. Une case cochée n’oblige pas les autres sessions à relire le planning et ne provoque aucun 412 sur la fiche. |
| Performance | Une requête légère de plus à l’ouverture de la fiche et de l’Accueil (une seule checklist). |

### 10.2 Sauvegardes et restauration

**[Recommandation]** Passage au format de données 8. C’est le prolongement prévu par ADR-025, déjà reporté en V0.3.6.0.
- **`settings.preparation`** : `{ enabled: false, categories: [], tasks: [] }` pour les formats 1 à 7. La migration se fait en une étape pure et testée.
- **`checklists: ReservationChecklist[]`** : section de premier niveau, à côté de `bookings`. Le type `Booking`, et donc tous les contrats et exports de réservation, reste inchangé.
- **Validation** :
  - une checklist par réservation au plus ;
  - référence à une réservation présente dans le fichier ;
  - limites de la section 4.3 ;
  - un écart est un refus avec sa cause (invariant technique), sans troncature, comme le prévoit AB21.
- **Restauration** : `replaceAll` réécrit aussi les entités `CHECKLIST_*` et supprime celles qui sont absentes du fichier. La sauvegarde préalable les contient.
- **Anciennes sauvegardes (formats 1 à 7)** : restaurables, avec la fonctionnalité désactivée et aucune checklist. **[Exigence]**
- **Sauvegardes produites par V0.9.2.0 et suivantes** : format 8, donc refusées par V0.9.1.0 (« format plus récent »), ce qui est le comportement actuel de `migrate`.

### 10.3 Confidentialité

Les libellés du modèle sont des données d’exploitation. Les tâches spécifiques peuvent contenir des données personnelles (constat C9). Rien de tout cela n’apparaît dans les journaux ni dans la télémétrie : seuls des identifiants techniques et des compteurs y figurent. Il faudra mettre à jour CONFIDENTIALITE.md (inventaire des données) et le registre des traitements.

### 10.4 Accessibilité

- Cases à cocher natives, avec un libellé cliquable sur toute la ligne.
- En-têtes de catégorie : boutons avec `aria-expanded`.
- Barre : `role="progressbar"`.
- Compteurs annoncés en clair (« 3 sur 4 réalisées »).
- Menu ⋮ utilisable au clavier et au toucher (Échap le ferme).
- Zones tactiles de 44 px ou plus.
- Message de progression annoncé par `aria-live`.
- Audit axe-core sur les nouvelles pages.

### 10.5 Retour arrière

Si V0.9.2.0 devait être retirée, le paquet de V0.9.1.0 redéployé fonctionne : il ignore `CHECKLIST_TEMPLATE` et `CHECKLIST_*`, qui restent conservées et réapparaissent au redéploiement suivant. Seules ses propres sauvegardes n’incluraient plus les checklists, et il refuserait d’importer un fichier au format 8.

## 11. Composants graphiques réutilisés

| Besoin | Composant ou style existant |
|---|---|
| Section de la fiche, bloc de l’Accueil | `InfoPanel` (nouvelle icône `ClipboardCheck` dans sa table d’icônes) |
| Rubrique des paramètres | `SectionCard`, `SettingsMenuItem`, `SettingsActions`, `BackButton`, `useUnsavedChangesGuard` |
| Cartes de catégories | Bordure `#e2ded3`, arrondi de 12 px de `.panel`, sans ombre |
| Boutons | `button`, `button.primary` ; nouvelle variante « contour » (bordure `#244537`) pour « Ajouter une tâche » et « Accéder à la checklist » |
| Messages | `.toast` (erreurs), bandeaux de `ServerBanners` (maintenance, session) |
| Typographie | Titre et pourcentage en Georgia (comme `h1`), texte en `system-ui`, `.muted` |
| Couleurs du thème | `--brand-primary` et `--brand-nav`, respectées (white-label) |

Éléments nouveaux, et en nombre limité :
- barre de progression ;
- interrupteur (arbitrage P9) ;
- menu contextuel ⋮ ;
- formulaire intégré d’ajout.

Ils sont regroupés dans une seule feuille de style, `27-preparation.css`, ajoutée en fin de cascade, ce qui ne modifie aucun écran existant.

## 12. Propositions ergonomiques

Elles sont fidèles aux maquettes du cahier des charges.
- **Cartes et catégories** : catégories en cartes indépendantes, bordures discrètes et angles arrondis, en-tête cliquable sur toute la largeur, compteur réalisé/total (vert quand la catégorie est terminée), chevron, dépliées par défaut.
- **Tâches** : une ligne par tâche, sans bordure individuelle (séparateur très léger), case à gauche, texte barré et atténué quand la tâche est faite, libellés longs sur plusieurs lignes.
- **Progression** : pourcentage en grand, compteur à droite, barre fine de 8 px, « N tâches restantes », puis « ✓ L’hébergement est prêt ! » à 100 %, sans fenêtre ni animation.
- **Filtre** : « Masquer les tâches terminées », sans effet sur les compteurs. Une catégorie terminée reste visible avec « Toutes les tâches sont terminées. ».
- **Ajout** : bouton contour, pleine largeur sur smartphone, remplacé par un formulaire intégré. La catégorie par défaut est « Tâches spécifiques ». « Ajouter » est désactivé tant que le libellé est vide.
- **Menu ⋮** : Modifier, Changer de catégorie et Supprimer (avec confirmation), comme le prévoit le cahier des charges. **[Recommandation]** Y ajouter « Monter » et « Descendre » pour réordonner dans une catégorie, puisque le cahier des charges demande de pouvoir « déplacer » une tâche d’une réservation.
- **Tableau de bord** : la ligne « État · 8/12 », la barre et le bouton « Commencer la préparation » ou « Continuer la préparation ». Une fois prêt, une ligne de réussite compacte et cliquable : « Hébergement prêt — 12 tâches réalisées sur 12 › ». Pour une checklist vide, un lien « Compléter la checklist ».
- **Ordinateur** : une colonne, au plus 720 px de large pour la page dédiée (les lignes ne sont pas étirées), alignée sur le titre des autres pages.

## 13. Maquettes HTML produites

Dossier `docs/analysis/maquettes-0.9.2.0/`. Chaque fichier est autonome et s’ouvre par un double-clic, sans réseau ni dépendance.

| Fichier | Contenu | États proposés |
|---|---|---|
| `index.html` | **Aperçu côte à côte ordinateur (1 280 px) et smartphone (390 px)**, choix de la maquette et de l’état, synchronisés | — |
| `1-parametres.html` | Rubrique « Préparation de l’hébergement » | Modèle configuré, modèle vide (état vide), fonctionnalité désactivée |
| `2-fiche-reservation.html` | Fiche réelle de la démonstration avec la nouvelle section | Non initialisée (calcul sur le modèle), À préparer, En cours, Prêt, Aucune tâche configurée, Aucune tâche à réaliser, Séjour terminé, Désactivée |
| `3-checklist.html` | Page dédiée | En cours, À préparer, Prêt, vide, Séjour terminé (consultation seule), échec d’enregistrement simulé |
| `4-tableau-de-bord.html` | Tableau de bord réel avec la carte « Prochain séjour » enrichie | Non initialisée, À préparer, En cours, Prêt, Aucune tâche configurée, Séjour en cours, Désactivée |

**Fabrication** :
- CSS compilé de V0.9.1.0 et rendu réel de la démonstration capturé (en-tête, navigation, fiche et Accueil réels) ;
- icônes Lucide du projet ;
- données fictives (famille « Martin » de la démonstration).

**Interactions simulées** :
- cocher et décocher ;
- replier une catégorie ;
- masquer les tâches terminées ;
- ajouter une tâche ;
- menu ⋮ (modifier, changer de catégorie, monter, descendre, supprimer) ;
- annulation affichée en cas d’échec simulé, avec « Réessayer » ;
- navigation de la fiche ou du tableau de bord vers la checklist ;
- dans les paramètres : ajout, renommage, suppression de catégorie (avec ses trois choix) et réorganisation par la poignée ⠿ (glisser à la souris, ou menu de la poignée).

**Vérifications** : les maquettes ont été contrôlées dans Chrome headless sur ordinateur et smartphone. Aucune erreur JavaScript, aucun défilement horizontal, et les interactions répondent.

**Limite** : le reste de l’application n’est pas simulé (navigation, exports).

## 14. Fichiers à créer ou à modifier

Liste indicative pour l’implémentation.

| Paquet | À créer | À modifier |
|---|---|---|
| `shared` | `checklist.ts` et ses tests | `limits.ts` (limites), `settings.ts` (`preparation`, valeurs par défaut, validation), `migrations.ts` (format 8), `dataContent.ts` (section `checklists`), `validation.ts`, test de compatibilité des formats 1 à 8 |
| `backend` | `checklist/` (model, repository, service, routes et tests), test de concurrence | `configuration/` (entité du modèle, `PUT /settings/preparation`), `planning/repository.ts` (suppression liée, `replaceAll`), `planning/service.ts` (suppression), `backups/document.ts` et `restore.ts`, `privacy/` (P11), `contracts.ts`, `openapi.ts`, `backend/openapi/openapi.json`, `app.ts` (routes) |
| `frontend` | `pages/settings/PreparationSettings.tsx`, `pages/ReservationChecklistPage.tsx`, `components/PreparationSummary.tsx`, `components/ProgressBar.tsx`, `api/checklistSync.ts`, `hooks/useChecklist.ts`, `styles/27-preparation.css`, tests | `SettingsPage.tsx` (rubrique), `paths.ts` (`/reservations/:id/preparation`), `App.tsx` (route), `ReservationDetailPage.tsx`, `HomePage.tsx`, `InfoPanel.tsx` (icône), `styles/index.css`, `repositories/apiDataSource.ts` et `api/settingsSync.ts` (enregistrement du modèle), `scripts/test-browser-server.mjs`, `scripts/style-snapshot.mjs` (nouvelles vues), fichier fictif de démonstration (modèle d’exemple, **jamais en production**) |
| Documentation | — | ROADMAP.md, PROJECT.md, AGENTS.md, API_SPECIFICATION.md, DATA_MODEL.md, ARCHITECTURE_DECISIONS.md (nouvelle ADR-070 : opérations ciblées sans If-Match), BACKUP_RESTORE.md, CONFIDENTIALITE.md, QUALITE.md, RECETTE.md, `version.json` (sur accord) |

## 15. Dépendances

**Aucune nouvelle dépendance.**
- **Icônes** : Lucide est déjà installé.
- **Glisser-déposer** : écrit dans le projet si l’option est retenue (arbitrage P5), sans bibliothèque.
- **Synchronisation** : par relecture, avec les mécanismes existants.
- **Azure** : aucune ressource et aucun réglage nouveaux. Le déploiement suit la procédure habituelle, sur autorisation.

## 16. Stratégie de tests

| Niveau | Contenu |
|---|---|
| `shared` (Vitest, couverture de 90 % et plus par fichier) | États et progression, y compris les cas limites (0 tâche, 100 %, arrondis 2/3 = 67 %) ; regroupements et sections virtuelles ; copie du modèle (nouveaux identifiants, ordre, toutes les tâches non faites) ; application de chaque opération (idempotence de l’ajout et de la suppression, valeur absolue de `done`, déplacement avant une tâche, tâche absente) ; validation et limites ; migration 7 → 8 et restauration des formats 1 à 8 |
| `backend` (dépôt en mémoire et Supertest) | Initialisation idempotente ; refus pour un séjour terminé, une fonctionnalité désactivée ou la maintenance ; opérations et nouvelles tentatives sur 412 ; 404 d’une tâche supprimée ; suppression de la réservation sans orphelin ; garde contre les orphelins à l’initialisation ; modèle (428, 412) ; sauvegarde, restauration et import ; anonymisation ; aucun libellé dans les journaux ; tous les codes de réponse ; OpenAPI |
| Concurrence (Azurite, deux processus, ajouté à `npm run concurrency`) | Deux processus cochent 50 tâches différentes en parallèle : toutes restent cochées. Initialisations simultanées : une seule entité. Suppression de la réservation pendant des cases cochées : aucun orphelin. |
| Frontend (Vitest) | File d’opérations (ordre, nouvel essai, annulation sur refus) ; recalage sur la réponse du serveur ; calcul de l’affichage avec le filtre |
| Navigateur (`test:browser`, contre Express et Azurite) | Rubrique des paramètres (création, réorganisation au clavier, suppression d’une catégorie avec ses trois choix, enregistrement, désactivation) ; résumé de la fiche et de l’Accueil dans chaque état ; checklist (cocher, rechargement, filtre, catégories repliables, ajout, menu, séjour terminé) ; **deux onglets cochant des tâches différentes** ; erreur simulée ; mobile (390 px, pas de défilement horizontal) ; axe-core sans violation |
| Comparaison des styles | Seules les vues attendues changent : menu des paramètres, fiche, Accueil, nouvelles vues. Les autres vues restent identiques. |
| Non-régression | Les 100 assertions historiques, les calculs financiers et l’ensemble de `npm run quality`, `npm run bundles` et `npm run package` |

## 17. Critères d’acceptation

Ce sont ceux de la section 17 du cahier des charges, adaptés :
- les critères sur la **réservation annulée** sont remplacés par « réservation supprimée : checklist supprimée, sans orphelin » (constat C1) ;
- s’y ajoutent :
  - aucun impact de la checklist sur la révision des réservations ni sur `SCHEDULE_VERSION` ;
  - retour arrière vers V0.9.1.0 sans erreur ;
  - restauration des formats 1 à 8 ;
  - opérations conservées pendant une coupure de réseau brève, et alerte avant de quitter la page ;
  - aucun libellé dans les journaux ni dans la télémétrie ;
  - comparaison des styles limitée aux vues attendues ;
  - recette sur smartphone réel ;
  - recette par le propriétaire.

## 18. Risques et points de vigilance

| Risque | Niveau | Mesure |
|---|---|---|
| Migration du format 8 en production avec des données réelles | Moyen | Migration pure, testée, sans réécriture des entités existantes (le modèle est créé à la première écriture, avec la fonctionnalité désactivée par défaut) ; sauvegarde manuelle avant le déploiement ; retour arrière vérifié (section 10.5) |
| Perte de cases cochées sur un réseau faible | Moyen | File d’opérations en mémoire, nouvel essai, alerte avant de quitter la page |
| Complexité du glisser-déposer au toucher | Moyen | Arbitrage P5 ; l’alternative par le menu est toujours présente |
| Confusion avec le « temps de préparation » | Faible | Nommage technique `checklist` ; libellés distincts à l’écran |
| Libellés libres contenant des données personnelles | Faible | Arbitrage P11 ; aucun libellé dans les journaux |
| Taille de l’entité | Faible | Limites de la section 4.3, contrôlées avant écriture |
| Écart avec la convention If-Match | Faible | ADR-070 explicite, limitée aux opérations ciblées sur les tâches |
| Charge sur le serveur | Faible | Une checklist par requête ; relecture toutes les 30 s seulement pendant que la page est ouverte |

## 19. Arbitrages nécessaires

### P1 — Où stocker les checklists des réservations
- **Contexte** : le cahier des charges demande des opérations ciblées sans écrasement mutuel et l’absence de nouvelle infrastructure.
- **Option A — dans l’entité de la réservation** (propriété JSON).
  - Avantages : suppression et sauvegarde naturelles.
  - Inconvénients : chaque case cochée change la révision de la réservation et `SCHEDULE_VERSION`. Une fiche en cours de modification sur l’autre appareil recevrait alors un 412, et toutes les sessions relirait le planning à chaque case.
- **Option B — une entité `CHECKLIST_<id>` dans la partition `PLANNING`** (recommandée).
  - Avantages : ETag propre ; suppression atomique avec la réservation (même partition) ; aucun impact sur les mécanismes existants.
  - Inconvénients : suppression et restauration à compléter.
- **Option C — une entité par tâche.**
  - Avantage : concurrence native par tâche.
  - Inconvénients : beaucoup d’entités, des transactions limitées à 100 opérations, une initialisation en plusieurs transactions et une complexité disproportionnée.
- **Recommandation : B.**

### P2 — Moment de l’initialisation
- **Option A — à l’ouverture de la page dédiée** (recommandée).
  - Avantages : simple et conforme à « premier accès effectif » ; l’écran montre aussitôt de vraies tâches.
  - Inconvénient : ouvrir la page « pour voir » fige la checklist, et une tâche ajoutée ensuite au modèle ne s’y retrouvera pas.
- **Option B — à la première modification** (première case cochée ou premier ajout).
  - Avantage : le modèle reste « vivant » jusqu’au début réel de la préparation.
  - Inconvénients : il faut afficher un aperçu du modèle puis faire correspondre les identifiants après l’initialisation ; plus complexe et plus fragile.
- **Recommandation : A.** Le cas gênant reste rattrapable par un ajout de tâche spécifique.

### P3 — Concurrence sur la checklist et convention If-Match
- **Option A — If-Match sur la révision de la checklist.**
  - Avantage : conforme à la convention.
  - Inconvénient : deux propriétaires qui cochent en même temps provoquent des 412 en série, ce qui est contraire au cahier des charges.
- **Option B — opérations ciblées par tâche, sans If-Match, fusionnées par le serveur avec l’ETag** (recommandée).
  - Avantage : aucune perte, même en simultané.
  - Inconvénient : écart à la convention, à consigner dans **ADR-070**. Sur une même tâche, la dernière écriture l’emporte.
- **Recommandation : B.**

### P4 — Enregistrement du modèle dans les paramètres
- **Option A — brouillon et bouton « Enregistrer », comme toutes les rubriques** (recommandée).
  - Avantages : cohérent ; protection des modifications non enregistrées ; une seule requête atomique.
  - Inconvénient : il ne faut pas oublier « Enregistrer ».
- **Option B — enregistrement automatique à chaque action**, comme la checklist.
  - Avantage : immédiat.
  - Inconvénients : rompt la convention des paramètres et multiplie les requêtes et les versions de configuration.
- **Recommandation : A.** Le cahier des charges ne demande l’enregistrement automatique que pour la checklist.

### P5 — Réorganisation (glisser-déposer)
- **Option A — menus seulement** (poignée ⠿ qui ouvre « Monter, Descendre, Déplacer vers… »).
  - Avantages : accessible et robuste, sans code de glisser-déposer.
  - Inconvénient : moins direct pour réordonner beaucoup de tâches.
- **Option B — glisser-déposer écrit dans le projet (événements de pointeur, souris et toucher), plus les menus en alternative accessible** (recommandée).
  - Avantage : fidèle à la maquette (poignée ⠿).
  - Inconvénients : environ 150 lignes à écrire et tester, et un risque de conflit avec le défilement au toucher, d’où un appui long sur la poignée.
- **Option C — bibliothèque externe.**
  - Avantage : rapide à intégrer.
  - Inconvénient : nouvelle dépendance, contraire à la consigne.
- **Recommandation : B, limité aux paramètres.** Dans la checklist d’une réservation, les menus suffisent, car le cahier des charges veut une ligne de tâche épurée.

### P6 — Séjours terminés
- **Option A — consultation seule après la date et l’heure de départ, et aucune initialisation rétroactive** (recommandée).
  - Avantages : historique fiable, conforme au cahier des charges, règle simple vérifiée par le serveur.
  - Inconvénient : impossible de corriger une case après coup.
- **Option B — modifiable comme la fiche** (AUD-14).
  - Avantage : cohérent avec la fiche.
  - Inconvénient : l’historique peut changer.
- **Recommandation : A.** Un séjour **en cours** reste modifiable.

### P7 — Tableau de bord pendant un séjour en cours
- **Option A — bloc affiché seulement quand la carte montre la prochaine arrivée** (recommandée).
  - Avantages : aucune nouvelle carte, logique de sélection inchangée, comme le demande le cahier des charges. Pendant une rotation le jour même, la carte montre déjà l’arrivée suivante avec « Encore N heures pour préparer ».
  - Inconvénient : pendant un séjour long, l’avancement de la préparation suivante n’est pas visible sur l’Accueil, mais il l’est dans sa fiche.
- **Option B — sous-bloc « Prochaine arrivée » ajouté pendant un séjour en cours.**
  - Avantage : visibilité permanente.
  - Inconvénient : enrichit la carte au-delà de la maquette.
- **Recommandation : A.**

### P8 — Activation par défaut
- **Option A — désactivée par défaut, pour toutes les installations** (recommandée). La production est la seule installation réelle ; le propriétaire active la fonctionnalité quand le modèle est prêt.
- **Option B — activée pour une nouvelle installation.** Sans intérêt aujourd’hui.
- **Recommandation : A**, comme le réglage « Suivre les versements » (E1).

### P9 — Interrupteur d’activation
- **Option A — interrupteur, comme dans la maquette** (recommandé) : case native `role="switch"`, environ 25 lignes de CSS, accessible.
- **Option B — case à cocher comme les autres réglages** : aucune nouveauté graphique, mais moins fidèle à la maquette.
- **Recommandation : A**, en restant le seul interrupteur de l’application.

### P10 — Réservation « annulée »
- **Option A — retirer ces états et règles, sans objet** (recommandée). La suppression d’une réservation supprime sa checklist.
- **Option B — créer un statut « Annulée ».** Contraire aux décisions A8 et AB02, et hors périmètre.
- **Recommandation : A.**

### P11 — Anonymisation à 24 mois
- **Option A — supprimer la checklist** à l’anonymisation de la réservation (recommandée).
  - Avantages : simple, aucun texte libre résiduel, aucune valeur d’exploitation après 24 mois.
  - Inconvénient : l’historique de préparation disparaît.
- **Option B — effacer seulement les libellés des tâches spécifiques.**
  - Avantage : garde le reste de l’historique.
  - Inconvénient : règle plus fine pour peu d’intérêt.
- **Recommandation : A**, à ajouter aux règles de CONFIDENTIALITE.md (avenant à D3).

### P12 — Numéro de version
- **V0.9.2.0** (recommandée) : évolution fonctionnelle avant la mise en service formelle (1.0.0.0), dans la lignée de V0.9.1.0. L’application installable sur smartphone (manifeste, évoquée après l’incident du 18 décembre) passe à un lot ultérieur.
- **V1.1.0.0** : réservé à une évolution postérieure à la 1.0.0.0. Cela supposerait de faire d’abord la 1.0.0.0, qui dépend d’actions des propriétaires mises de côté pour l’instant.

## 20. Plan d’implémentation

Chaque étape fait l’objet d’un commit après `npm run quality`.

1. **Version** 0.9.2.0 (sur accord), OpenAPI régénérée.
2. **`shared`** : types, limites, validation, états et progression, regroupements, copie du modèle, opérations, format 8 et migration, tests (couverture de 90 % et plus) et compatibilité des formats 1 à 8.
3. **`backend`, modèle** : entité `CHECKLIST_TEMPLATE`, `PUT /settings/preparation`, `/bootstrap` (paramètres), tests et OpenAPI.
4. **`backend`, checklists** : entité, dépôt, service (initialisation avec garde contre les orphelins, opérations avec nouvelles tentatives, consultation seule après le départ, désactivation), routes, suppression liée de la réservation, tests Supertest.
5. **`backend`, sauvegardes, restauration et anonymisation** : document au format 8, `replaceAll`, import, anonymisation (P11) ; tests de concurrence sur Azurite.
6. **`frontend`, rubrique des paramètres** : éditeur, glisser-déposer (P5) et menus, interrupteur, état vide, enregistrement, tests.
7. **`frontend`, résumé** : composants `ProgressBar` et `PreparationSummary`, fiche et Accueil, relecture.
8. **`frontend`, page dédiée** : `useChecklist` (lecture, file d’opérations, reprise, relecture toutes les 30 s), interface, filtre, ajout, menu, consultation seule, erreurs.
9. **Tests navigateur, axe-core, comparaison des styles, mesures**, modèle d’exemple dans la démonstration.
10. **Documentation** (section 14) et recette locale par le propriétaire.
11. **Déploiement en production sur autorisation** : sauvegarde manuelle préalable, procédure de `OPERATIONS_GUIDE.md`, tests de fumée et recette sur smartphone réel.

**Estimation indicative** : 3 à 4 lots de travail de taille comparable à V0.4.x, réalisés dans une seule version.

## 21. Décisions attendues du propriétaire

1. Validation de l’analyse et des maquettes (fidélité, ergonomie, états).
2. Arbitrages P1 à P12, recommandations ci-dessus.
3. Versionnement de `SPEC_PREPARATION_HEBERGEMENT.md` dans le dépôt (aujourd’hui non suivi par Git), avec ce document et les maquettes, au commit documentaire qui suivra la validation.
4. Accord pour démarrer l’implémentation, après validation du plan.
