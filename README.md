# MonPtiSéjour — V0.4.6.1

Anciennement LCDS Host Manager. Application React / TypeScript / Vite et serveur Express (Azure Table Storage, Azurite en local) ; depuis V0.4.6.0, toutes les données sont sur le serveur, aucune dans le navigateur. Installation vide ; données fictives réservées au mode démonstration (`npm run dev:demo`). Architecture dans [docs/](docs/) et roadmap dans [ROADMAP.md](ROADMAP.md). Référence graphique historique : reference.html (V0.1.10.4), tableau de bord chronologique depuis V0.2.3. Référence fonctionnelle : V0.2.7.10.

## Installation locale (Node.js 24.9.0, npm 11.6.0)

Le fichier `package-lock.json` est versionné : installer avec `npm ci`.

```sh
npm ci
npm audit
npm audit --omit=dev
npm run quality
npm run dev        # Azurite, serveur (port 3000) et interface (http://localhost:5173)
npm run dev:demo   # démonstration : données fictives, heure simulée
```

Détails de l'outillage et résultats des contrôles : [QUALITE.md](QUALITE.md). Aucun pipeline CI/CD : déploiement manuel prévu, voir DEPLOYMENT.md.

L'historique ci-dessous conserve les notes de chaque version.

## V0.2.5.10 — Changements
- Tous les chevauchements affichés chronologiquement avec nom, dates et heures d’arrivée et de départ.
- Contrôle dynamique et blocage de l’enregistrement conservés ; modification de sa propre réservation exclue des conflits.
- Vitest épinglé à 5.1.2 ; suppression du pipeline GitLab.

## Validation
Voir RECETTE.md. Les tests autonomes ne nécessitent que Node et TypeScript. Build complet, Vitest, audit et recette navigateur restent à valider après installation.

## V0.2.5.1
Bandeaux continus par semaine, horaires seuls aux extrémités, libellé centré, alignement fixe et espacements 16/24/12 px. Les segments courts utilisent deux lignes et une ellipse si nécessaire.

### V0.2.5.1
Cartes indépendantes pour occupation et calendrier, composant SectionCard et titres harmonisés à 18 px. Version npm 0.2.5-1 (SemVer).

## V0.2.5.2
- En-tête du calendrier compact : bouton Aujourd’hui à droite du titre.
- Durée minimale de deux nuits ; départ initial à J+2, dates antérieures désactivées, départ valide conservé lors du changement d’arrivée.
- Typographie commune des noms et informations voyageurs.
- Vérifier les changements de mois et d’année, les rotations et le rendu mobile.

## V0.2.5.5
Situation actuelle : vérifier le séjour en cours, le prochain séjour, la rotation et son temps restant, l’absence de réservation et le clic vers le détail. Vérifier le pluriel des nuits.

### V0.2.5.5
Composant InfoPanel partagé : situation actuelle, détail et formulaire. Aucun changement métier.

### V0.2.5.5
Sélecteurs de dates avec occupation par demi-journée, contrôle des deux nuits minimum, continuité du séjour et exclusion de la réservation modifiée. Les horaires renseignés déterminent la compatibilité des rotations. Une arrivée modifiée conserve le départ s'il reste compatible, sinon le ramène à J+2.

## V0.2.5.7

- Composant réutilisable StatCard : quatre indicateurs mensuels, grille 4 colonnes sur ordinateur et 2 sur mobile. Calculs et barre existants conservés.

### V0.2.5.7
Infobulles par plateforme sur les réservations et nuitées, suppression des confirmations horaires, véhicules facultatifs (0–5, non renseigné distinct de zéro), format voyageurs partagé hors bébés dans le total. La barre graphique est conservée. reference.html reste le prototype historique.

## V0.2.5.8

- Composant ReservationMetrics partagé : voyageurs détaillés, nuits et véhicules avec icônes.
- Vérifier situation actuelle (disponible, occupé, rotation), prochaines réservations, événements, liste, détail et formulaire.
- Vérifier véhicules non renseignés, 0, 1 et plusieurs ; vérifier le retour à la ligne sur mobile.
- Aucun changement des règles métier ni du calendrier principal.

## V0.2.5.9
- Vérifier le statut à côté du nom dans les deux listes de réservations.
- Vérifier « Temps entre deux séjours », durée en gras et alerte sous 3 h.
- Vérifier le statut « En préparation » entre deux séjours le même jour.

## V0.2.5.10
- Vérifier le titre « Le gîte est actuellement : » et la suppression du texte estimatif.
- Vérifier les durées de préparation en gras, singulier, pluriel, minutes et alerte sous 3 h.
- Vérifier que seules les réservations à venir figurent dans les prochaines réservations, y compris à l’heure exacte d’arrivée.
- Vérifier les icônes Accueil et Note, les notes multilignes et la valeur Aucune.

## V0.2.6
Six sections disposent des actions impression A4 (calendrier paysage), CSV UTF-8 BOM séparé par point-virgule et partage avec aperçu. Le CSV calendrier couvre le mois et les plateformes sélectionnées; l'impression reproduit la grille visible, y compris les jours adjacents. Le partage exclut par défaut la référence et les notes du détail; copie manuelle possible si le presse-papiers est indisponible. Le partage natif dépend du navigateur et du contexte sécurisé. Les exports sont locaux; aucun serveur supplémentaire.

## V0.2.6.1
- Vérifier le titre « Le gîte est actuellement » sans deux-points, y compris dans les exports.
- Vérifier l’absence de barre et de ligne de répartition dans Occupation mensuelle.
- Vérifier les quatre indicateurs et les infobulles de répartition par plateforme.

## V0.2.7 — paramètres
Six rubriques de configuration, création depuis Réservations ou calendrier, stockage local des réservations et paramètres, sauvegarde JSON version 1. Le premier lancement reprend les données fictives de la version précédente (celle-ci ne persistait pas les modifications). Les images PNG/JPEG/WebP sont stockées dans le même enregistrement local que les paramètres pour une restauration cohérente. SVG non accepté. Les limites existantes sont conservées par défaut (7 bébés dans le sélecteur historique). Les changements de limites ne modifient pas les réservations existantes, mais peuvent empêcher leur réenregistrement. La compilation et la recette navigateur restent à réaliser.

## V0.2.7.1
Navigation desktop sans bandeau, menu parent actif, paramètres modernisés, ColorPicker partagé, sauvegarde/restauration simplifiées. La baisse de capacité ajuste le maximum adultes si nécessaire.

## V0.2.7.2
- Champs de paramètres mutualisés, horaires par quart d’heure et préparation en heures/minutes.
- Maximum d’enfants configurable, migré depuis la capacité totale pour les anciennes sauvegardes et données locales. Les réservations restent intactes.
- Tests ciblés : `npm run test:settings`.

## V0.2.7.3
Identité visuelle : champs partagés, LogoPicker, aperçu et réinitialisation, présentation responsive. Vérifier import valide/invalide, annulation, enregistrement et rechargement sur PC et mobile.

## V0.2.7.4 — MonPtiSéjour
Options configurables, sélection facultative par réservation, affichage dans les détails uniquement. Les options désactivées restent visibles dans les réservations existantes. Les noms personnalisés et la clé de stockage locale sont conservés. Les anciennes sauvegardes sont compatibles.


### V0.2.7.5
Correction de portabilité Windows : les quatre scripts de tests exécutent TypeScript via Node.js et le package local, sans dépendre de la commande tsc dans le PATH. Aucune évolution fonctionnelle.


## V0.2.7.6
- Navigation ordinateur : bordures des boutons rétablies, adaptées au thème.
- Options et plateformes utilisées : bouton de suppression accessible, message explicatif et suppression bloquée. Vérifier également la confirmation pour les éléments inutilisés.

## V0.2.7.7
- Alignement vertical des icônes et libellés des boutons.
- Tri alphabétique automatique des rubriques de configuration (locale française).

## V0.2.7.8
Bouton Retour mutualisé, URL de gestion facultative HTTP/HTTPS, accès rapide sur le tableau de bord et lien dans le détail. Vérifier les URL invalides, les plateformes inactives, les anciennes sauvegardes et la navigation.

## V0.2.7.9
- Vérifier les pastilles colorées et bordures neutres des plateformes (tableau de bord, événements, réservations, filtres, accès rapides).
- Vérifier les liens externes uniquement aux emplacements cliquables et les bandes du calendrier inchangées.
- Vérifier le rendu mobile et les thèmes personnalisés.

## V0.2.7.10

Suppression des accès rapides. Les badges des réservations ouvrent les URL de gestion configurées dans un nouvel onglet. Vérifier que le clic sur le badge ne déclenche pas l’ouverture de la réservation, que le reste de la ligne ouvre les détails, que les filtres restent fonctionnels et que le calendrier reste inchangé. Tester aussi la navigation clavier et les plateformes sans URL.

## V0.2.8.0 — Socle de qualité

Prettier et ESLint 10 (TypeScript, React Hooks), lockfile versionné, fins de ligne LF imposées par `.gitattributes`, formatage uniforme des sources sans changement fonctionnel. Voir [QUALITE.md](QUALITE.md) pour les commandes, versions et résultats.

## V0.2.8.1 — Intégrité des données

- Sauvegardes et données locales validées sans plantage : erreurs techniques détaillées (refus), règles métier actuelles non respectées signalées avant confirmation (restauration possible).
- Format des données versionné (`schemaVersion` 2) et migré automatiquement depuis les anciennes données locales et sauvegardes ; clé de stockage inchangée ; copie des données d'origine conservée avant leur première réécriture.
- Identifiants de réservation textuels (UUID pour les nouvelles), compatibles HTTP local sur smartphone.
- Réservations existantes modifiables après un changement de paramètres, tant que dates ou voyageurs ne changent pas.
- Limites techniques et longueurs maximales de saisie.
- Écran de récupération si les données locales sont illisibles : export brut, restauration, réinitialisation confirmée.
- Les sauvegardes créées par V0.2.8.1 ne sont pas lisibles par V0.2.8.0.

Recette : RECETTE.md, section V0.2.8.1.

## V0.2.8.2 — Architecture applicative

- Plusieurs onglets ouverts : un onglet sans saisie en cours se met à jour automatiquement ; sinon un bandeau invite à recharger et l’enregistrement est refusé, ce qui évite d’écraser les données d’un autre onglet.
- Accès aux données via une interface Repository (implémentation LocalStorage), préparant le futur backend.
- Paramètres de l’hébergement passés explicitement (contexte React), sans état global parallèle.
- Application découpée en pages et en rubriques de paramètres, sans changement visuel.

Recette : RECETTE.md, section V0.2.8.2.

## V0.2.8.3 — Navigation

- Chaque page a son adresse (`/calendar`, `/reservations/…`, `/settings/…`) : boutons Précédent/Suivant du navigateur, liens directs et rechargement sur la page courante.
- Modifications non enregistrées (formulaire et paramètres) protégées au changement de page, au retour arrière, au rechargement et à la fermeture de l’onglet.
- Hébergement : réécriture des adresses vers `index.html` nécessaire (voir DEPLOYMENT.md).

Recette : RECETTE.md, section V0.2.8.3.

## V0.2.8.4 — Qualité de l’interface

- Textes génériques (« l’hébergement »), durée minimale affichée selon les paramètres.
- Exports (impression, CSV, partage) : référence et notes toujours incluses.
- Contrastes : avertissement pour les couleurs de thème trop claires, thème Terracotta ajusté ; sélecteur de dates utilisable au clavier.
- CSS nettoyé et découpé en fichiers (`src/styles/`), sans changement visuel.
- Tests navigateur : `npm run test:browser`, `npm run styles:capture`, `npm run styles:compare` (voir QUALITE.md).

Recette : RECETTE.md, section V0.2.8.4.

## V0.2.8.5 — Préparation de l’usage réel

- Horloge réelle de l’hébergement (Europe/Paris), y compris sur un appareil réglé sur un autre fuseau ; durées exactes aux changements d’heure.
- Installation vide au premier lancement ; vos données existantes sont conservées.
- Mode démonstration séparé : `npm run dev:demo` (données fictives, horloge simulée, stockage distinct).
- Confidentialité : voir CONFIDENTIALITE.md ; la sauvegarde indique qu’elle contient des données personnelles non chiffrées.

Recette : RECETTE.md, section V0.2.8.5.

## V0.2.8.6 — Validation technique finale

- Tests : les 100 assertions historiques sont dans Vitest (`src/historical/`) ; couverture ≥ 90 % par fichier des modules métier (`npm run test:coverage`).
- Tests navigateur étendus : parcours complets, conflit entre deux onglets, audit d’accessibilité axe-core (`npm run test:browser`).
- Calcul de la situation actuelle accéléré (5 000 réservations : 166 ms → 4 ms) ; mesures avec `npm run perf` (voir QUALITE.md).
- Corrections d’accessibilité : contraste des jours hors du mois, nom des bandes du calendrier pour les lecteurs d’écran et la commande vocale.

Recette : RECETTE.md, section V0.2.8.6.

## V0.2.9.0 — Fondations financières

- Nouvelle rubrique Paramètres « Tarification » : tarifs par défaut (nuit en semaine, nuit en week-end, ménage), commission et collecteur de la taxe de séjour par plateforme. Valeurs initiales indicatives, à vérifier.
- Format de données 3 : vos données et sauvegardes existantes sont converties sans perte ; les réservations existantes restent sans tarification.
- Moteur de calcul financier (centimes, remises, commission, revenu net, répartition par mois) prêt pour les lots suivants ; modèle de données compatible Azure Table Storage.

Recette : RECETTE.md, section V0.2.9.0.

## V0.2.9.1 — Tarification des réservations

- Nouvelle section « Tarification » dans le formulaire de réservation, entre les options et les informations complémentaires.
- Trois modes : calcul automatique à partir des tarifs des paramètres, montants réels communiqués par la plateforme (remise incluse), ou tarification non renseignée.
- Chaque nouvelle réservation reprend les tarifs, la commission et le collecteur de taxe de sa plateforme ; ces valeurs sont enregistrées avec la réservation et ne changent plus si les paramètres changent.
- Un montant modifié à la main est conservé lors d’un changement de dates ou de plateforme, et signalé « à vérifier » ; « ↺ Revenir aux paramètres » et « Réappliquer les tarifs actuels » permettent de revenir aux valeurs des paramètres.
- Remise en pourcentage ou en euros, prestations complémentaires, autres frais, commission réelle, taxe de séjour saisie manuellement et collecteur.
- Synthèse du séjour : nuits, ménage, chiffre d’affaires brut, taxe, commission, TVA sur la commission, revenu net attendu, encaissement attendu.
- TVA sur la commission déduite du revenu net : taux par plateforme dans Paramètres → Tarification (20 % Airbnb et Booking, 0 % Direct, à vérifier), arrondi au centime. Format de données 4 : conversion automatique sans perte.
- Détail de la réservation : section Tarification en lecture seule avec le revenu net attendu.
- Le logo du bandeau ramène à l’Accueil.

Recette : RECETTE.md, section V0.2.9.1.

## V0.2.9.2 — Versements et statuts financiers

- Nouvelle page « Tarification et versements », ouverte depuis le détail d’une réservation : modification de la tarification seule et saisie des versements (date, montant, part de taxe de séjour, libellé). Un remboursement se saisit en négatif avec son motif.
- Statut financier calculé : Non renseigné, En attente, Partiellement encaissé, Encaissé, Trop-perçu ; encaissé hors taxe et restant à encaisser ; écart de taxe signalé.
- Montant réel de la TVA sur commission saisissable (facture mensuelle).
- Détail de la réservation : section « Tarification et versements » en lecture seule, incluse à l’impression ; montants dans le CSV du détail, jamais dans le partage.
- La confirmation de suppression signale les versements de la réservation.
- Format de données 5 : conversion automatique sans perte.

Recette : RECETTE.md, section V0.2.9.2.

## V0.2.9.3 — Taxe de séjour calculée et commission TTC

- Taxe de séjour calculée automatiquement pour un meublé non classé : prix de chaque nuit après remise (hors ménage) divisé par le nombre d’occupants, taux communal, plafond par personne et par nuit, majoration départementale, multiplié par les personnes non exonérées (enfants et bébés exonérés par défaut, nombre modifiable). Arrondi final au centime.
- Paramètres → Tarification : règles de taxe par année (2026 : 5 %, majoration 10 %, plafond 4,60 €, à vérifier chaque année) ; taux de commission TTC affiché à titre d’information.
- Commission détaillée en HT, TVA et TTC ; commission réelle TTC saisissable, prioritaire, avec le montant théorique et l’écart.
- Les réservations existantes ne sont pas recalculées. Format de données 6 : conversion automatique sans perte.

Recette : RECETTE.md, section V0.2.9.3.

## V0.2.9.4 — Menu Revenus

- Nouveau menu « Revenus » entre Réservations et Paramètres, sur ordinateur et smartphone.
- Filtres : année, plateforme, mode « Activité » (revenus nets des nuits, chaque nuit dans son mois) ou « Encaissements » (versements à leur date, hors taxe de séjour). Les filtres sont conservés pendant la navigation.
- Synthèse : revenu net, chiffre d’affaires brut, commissions TTC, encaissé et restant à encaisser ; revenus mensuels en barres avec total et moyenne mensuelle ; répartition par plateforme.
- Détail des revenus : tableau mensuel, total toutes années (réalisé et futur, restant à encaisser) et évolution annuelle, la part prévisionnelle hachurée.
- Export CSV, impression et partage par section, sans nom ni référence de voyageur.
- La comparaison des plateformes et les indicateurs arrivent en V0.2.9.6.

Recette : RECETTE.md, section V0.2.9.4.

## V0.2.9.5 — Filtres harmonisés

- Calendrier, Réservations et Revenus : filtre « Plateforme » en liste déroulante (toutes les plateformes ou une seule), à la place des cases à cocher.
- Réservations : filtre « Statut » en liste déroulante (À venir par défaut).
- Calendrier : légende des couleurs des plateformes sous la grille.
- Une plateforme ajoutée apparaît désormais immédiatement dans les listes et le calendrier.

Recette : RECETTE.md, section V0.2.9.5.

## V0.2.9.6 — Indicateurs et comparaison des plateformes

- Synthèse des revenus : revenu net et chiffre d’affaires avec leur évolution par rapport à l’année précédente, commissions TTC, taux d’occupation (nuits réservées sur les nuits de l’année).
- Indicateurs de performance : prix moyen par nuit, revenu net par séjour, RevPAR (revenu par nuit disponible), encaissé et restant, revenus futurs ; définitions consultables sous les cartes.
- Comparaison des plateformes : réservations, nuits, chiffre d’affaires, commissions, revenu net, revenu net par séjour et par nuit, avec une ligne Total.
- Export CSV, impression et partage des nouvelles sections, sans donnée personnelle.
- Nouveau réglage Paramètres → Tarification : « Suivre les versements et les encaissements », désactivé par défaut. Désactivé, l’application n’affiche ni versements, ni statut financier, ni encaissé ou restant à encaisser ; les revenus d’activité restent calculés et les versements déjà saisis sont conservés. Format de données 7 : conversion automatique sans perte.

Recette : RECETTE.md, section V0.2.9.6.

## V0.2.9.7 — Recette finale de la tarification et des revenus
- Aucune nouvelle fonctionnalité : vérification de l’ensemble des lots V0.2.9.0 à V0.2.9.6.
- Restauration testée pour les sauvegardes de chaque format (1 à 7), sécurité des exports CSV, revue de confidentialité (CONFIDENTIALITE.md), mesures de performance (QUALITE.md).

Recette : RECETTE.md, section V0.2.9.7.

## V0.3.1.0 — Organisation du projet en espaces de travail
- Aucune nouveauté visible : application, données, mode démonstration et sauvegardes inchangés ; seul le numéro de version affiché change.
- Le code est réparti en trois paquets npm : `frontend/` (l'application), `shared/` (règles métier, calculs financiers, validation, migrations, réutilisables par le futur backend) et `backend/` (vide jusqu'à V0.3.2.0). Les commandes restent les mêmes, à lancer depuis la racine du dépôt.
- La version du produit est lue dans `version.json`.

Recette : RECETTE.md, section V0.3.1.0.

## V0.3.2.0 — Fondations du backend
- Aucun changement dans l'application : elle fonctionne toujours avec le stockage du navigateur ; seul le numéro de version change. Le serveur sera branché à l'interface en V0.4.x.
- Nouveau serveur Express (`backend/`) : santé publique minimale, identité des propriétaires (Easy Auth en production, identité simulée en développement), erreurs normalisées, en-têtes de sécurité, journaux sans données personnelles ; il peut aussi servir l'application.
- `npm run dev:api` lance le serveur en développement ; `npm run package` construit le paquet déployable (préparation du POC Azure).

Recette : RECETTE.md, section V0.3.2.0.

## V0.3.3.0 — Persistance de la configuration (backend)
- Aucun changement dans l'application : elle fonctionne toujours avec le stockage du navigateur ; seul le numéro de version change. Le serveur sera branché à l'interface en V0.4.x.
- Le serveur enregistre la configuration (paramètres, tarification, plateformes, options) dans Azure Table Storage, ou dans Azurite (émulateur local) en développement : points d'accès `/api/v1/bootstrap`, `/settings`, `/settings/pricing`, `/platforms`, `/options`, protection contre les modifications concurrentes, suppression logique des plateformes et options utilisées.
- `npm run azurite` lance l'émulateur local (données fictives dans `.azurite/`) ; `npm run dev:api` s'y connecte.

Recette : RECETTE.md, section V0.3.3.0.

## V0.3.4.0 — Gestion des réservations (backend)
- Aucun changement dans l'application : elle fonctionne toujours avec le stockage du navigateur ; seul le numéro de version change.
- Le serveur gère désormais les réservations : liste filtrée (statut, période, plateforme), création, consultation, modification et suppression définitive, avec les mêmes règles que l'interface (durée minimale, capacité, chevauchements, réservations historiques), un avertissement de temps de préparation et une protection contre les modifications simultanées (y compris entre deux serveurs).
- L'interface utilisera ces fonctions en V0.4.x.

Recette : RECETTE.md, section V0.3.4.0.

## V0.3.5.0 — Revenus et logo (backend)
- Aucun changement dans l'application : elle fonctionne toujours avec le stockage du navigateur ; seul le numéro de version change.
- Le serveur calcule les revenus (synthèse, mois, détail toutes années, comparaison des plateformes) avec exactement les mêmes calculs que la page Revenus, et conserve le logo de l'hébergement (PNG, JPEG ou WebP de 2 Mo au plus).
- `npm run azurite` lance désormais aussi le stockage de fichiers de l'émulateur (Blob).

Recette : RECETTE.md, section V0.3.5.0.

## V0.3.6.0 — Sauvegardes, restauration et confidentialité (backend)
- Aucun changement dans l'application : elle fonctionne toujours avec le stockage du navigateur ; seul le numéro de version change.
- Le serveur sauvegarde ses données chaque jour à 3 h (avec rattrapage au démarrage) et sur demande ; il sait analyser, importer ou restaurer une sauvegarde en mode maintenance, en gardant une sauvegarde préalable et en reprenant seul après une interruption.
- Les réservations sont anonymisées 24 mois après le départ (nom, référence, notes, libellés des versements), ou plus tôt sur demande ; dates et montants sont conservés.

Recette : RECETTE.md, section V0.3.6.0.

## V0.4.1.0 — Client API et état du serveur
- En utilisation habituelle (`npm run dev`, démonstration), rien ne change : les données restent dans le navigateur.
- Nouveau mode serveur (`npm run dev:full` : émulateur, serveur et application ensemble) : le pied de page indique l'utilisateur connecté, et des bandeaux signalent une session expirée (avec reconnexion dans un nouvel onglet, sans perdre la saisie en cours), une maintenance, un accès refusé ou un serveur injoignable. Les données passeront sur le serveur à partir de la version suivante.

Recette : RECETTE.md, section V0.4.1.0.


## V0.4.2.0 — Paramètres sur le serveur
- En utilisation habituelle (`npm run dev`, démonstration), rien ne change.
- En mode serveur (`npm run dev:full`), les paramètres sont lus et enregistrés sur le serveur : identité visuelle et logo, hébergement, horaires, apparence, plateformes, options et tarification (enregistrée en une seule fois). Les réservations restent dans le navigateur jusqu'à la version suivante, séparées de celles du mode habituel. Une modification faite par une autre session est reprise automatiquement, ou signalée par un bandeau si une saisie est en cours. Après une session expirée, « Réessayer » termine l'enregistrement. La restauration d'une sauvegarde viendra avec les sauvegardes du serveur.

Recette : RECETTE.md, section V0.4.2.0.

## V0.4.3.0 — Réservations sur le serveur
- En utilisation habituelle (`npm run dev`, démonstration), rien ne change, sauf une limite de 50 versements par réservation à la saisie (comme sur le serveur).
- En mode serveur (`npm run dev:full`), les réservations sont lues et enregistrées sur le serveur : liste, calendrier, Accueil, formulaire, tarification et versements, suppression. Plus aucune donnée n'est gardée dans le navigateur ; les réservations d'essai saisies en 0.4.2 ne sont pas reprises. Une réservation créée, modifiée ou supprimée par une autre session est reprise automatiquement, ou signalée par un bandeau si une saisie est en cours ; un chevauchement apparu entre-temps est refusé sans perdre la saisie.

Recette : RECETTE.md, section V0.4.3.0.

## V0.4.4.0 — Revenus calculés par le serveur
- En utilisation habituelle (`npm run dev`, démonstration), rien ne change.
- En mode serveur (`npm run dev:full`), les chiffres de la page Revenus (synthèse, détail, comparaison des plateformes, exports) sont calculés par le serveur. Les chiffres sont identiques à ceux calculés dans le navigateur : les deux utilisent les mêmes fonctions. Pendant la lecture, « Chargement des revenus… » s'affiche ; en cas d'échec, « Réessayer ». L'Accueil ne change pas.

Recette : RECETTE.md, section V0.4.4.0.

## V0.4.5.0 — Sauvegardes du serveur
- En utilisation habituelle (`npm run dev`, démonstration), rien ne change, sauf un avertissement avant le téléchargement d'une sauvegarde (fichier non chiffré contenant des données personnelles et financières).
- En mode serveur (`npm run dev:full`), la rubrique Sauvegarde gère les sauvegardes du serveur : dernière et prochaine sauvegarde automatique, « Sauvegarder maintenant », liste avec téléchargement (précédé du même avertissement) et restauration, import d'un fichier (formats 1 à 7). Le contenu est analysé avant toute modification ; avertissements et résumé sont présentés avant confirmation ; une sauvegarde préalable est faite automatiquement.

Recette : RECETTE.md, section V0.4.5.0.

## V0.4.6.0 — Tout sur le serveur
- `npm run dev` lance désormais l'ensemble : émulateur de stockage, serveur et application. Il n'existe plus de mode sans serveur ; plus aucune donnée n'est enregistrée dans le navigateur.
- `npm run dev:demo` lance la démonstration sur le serveur : données fictives (importées au premier lancement ; `npm run dev:demo -- --reset` les rétablit), heure simulée du 3 décembre 2026 à 18 h 30, affichée sur l'Accueil (le réglage de l'heure disparaît).
- Si un navigateur contient encore des données d'une version précédente, un bandeau le signale : la rubrique Sauvegarde permet de les télécharger, de les importer sur le serveur ou de les supprimer de ce navigateur.
- 50 versements au plus par réservation, partout.

Recette : RECETTE.md, section V0.4.6.0.

## V0.4.6.1 — Heure de démonstration réglable
- En démonstration (`npm run dev:demo`), la date et l'heure se règlent de nouveau sur l'Accueil ; tout suit (situation de l'hébergement, réservations à venir, statuts, Revenus). « Réinitialiser » revient au 3 décembre 2026 à 18 h 30 ; un redémarrage aussi.

Recette : RECETTE.md, section V0.4.6.1.
