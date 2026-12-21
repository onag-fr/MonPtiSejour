# Recette V0.2.5.10 — référence V0.1.10.4

Comparer `reference.html` et l'application Vite sur ordinateur et smartphone (375 px). Tous les contrôles ci-dessous restent à exécuter dans un navigateur.

- [ ] Navigation : Accueil, Calendrier, Réservations, + Ajouter ; menu mobile fixe.
- [ ] Tableau de bord : date simulée, occupation, arrivée/départ, rotations, liste identique à Réservations.
- [ ] Calendrier : demi-journées, rotation, filtres, jour courant sans contour, statistiques indépendantes des filtres, création depuis un jour libre.
- [ ] Réservations : filtres cumulés, recherche, détail, retour avec filtres conservés.
- [ ] Formulaire : calendrier graphique, horaires par 15 minutes, listes voyageurs, confirmations, plateforme obligatoire, bébés hors capacité, chevauchements refusés.
- [ ] Création/modification/suppression : notifications, retour, suppression confirmée, abandon de saisie protégé.
- [ ] Mobile : absence de débordement hors calendrier défilant, accès aux boutons, sélection des dates.
- [ ] Build et tests : npm run check.

Ne pas valider la migration avant réussite de ces contrôles.

- [ ] Chevauchement : nom, dates et horaires de chaque réservation en conflit ; ordre chronologique, disparition du message après correction, enregistrement bloqué tant que conflit.
- [ ] Audit npm complet et production ; validation Vitest 5.1.2 et conservation du lockfile.

## Calendrier V0.2.5.1
- Vérifier alignement aujourd’hui, rotations, séjour d’une nuit, passage dimanche/lundi et changement de mois.
- Vérifier clic sur bandeau, ajout sur demi-journée libre, filtres, défilement mobile et noms longs.

- [ ] Vérifier les titres de section (18 px, gras), les marges et les cartes sur toutes les vues.
- [ ] Vérifier la synchronisation des deux cartes du calendrier et le bouton Aujourd’hui.

## V0.2.5.2
- En-tête du calendrier compact : bouton Aujourd’hui à droite du titre.
- Durée minimale de deux nuits ; départ initial à J+2, dates antérieures désactivées, départ valide conservé lors du changement d’arrivée.
- Typographie commune des noms et informations voyageurs.
- Vérifier les changements de mois et d’année, les rotations et le rendu mobile.

## V0.2.5.5
Situation actuelle : vérifier le séjour en cours, le prochain séjour, la rotation et son temps restant, l’absence de réservation et le clic vers le détail. Vérifier le pluriel des nuits.

- Vérifier les en-têtes InfoPanel, le clic sur le séjour et les sélecteurs de dates dans le formulaire, sur ordinateur et mobile.

### Sélection intelligente des dates
- Vérifier les demi-journées grisées (arrivée à droite, départ à gauche), et une rotation entièrement grisée.
- Vérifier les dates bloquées par les deux nuits minimum, les horaires et les séjours intermédiaires.
- Modifier une réservation : ses propres dates ne doivent pas être grisées.
- Changer l'arrivée : conserver le départ compatible, sinon J+2.
- Vérifier le rendu du calendrier sur mobile et ordinateur.

## V0.2.5.7

- Vérifier les quatre cartes, leurs icônes et les valeurs lors du changement de mois.
- Vérifier la grille 2 × 2 à 600 px et moins, sans débordement.
- Vérifier la barre de répartition et le calendrier inchangés.

### V0.2.5.7
- Vérifier les deux infobulles (survol, clavier, tactile, changement de mois).
- Vérifier l'absence de confirmations horaires dans les trois vues.
- Tester véhicules : À définir, 0, 1 et 5, création puis modification.
- Vérifier la composition des voyageurs partout, y compris les bébés hors total.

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

## V0.2.6 — recette navigateur
- Pour chacune des six sections, vérifier les trois boutons, leur accessibilité clavier et leur disposition mobile.
- Imprimer chaque section : aucune navigation ni commande, titre et date présents; calendrier paysage, vérifier les bandes et les sauts de page.
- Ouvrir les CSV dans Excel : accents, séparateur, filtres, mois, notes multilignes, cellules commençant par une formule neutralisées.
- Partager : aperçu, référence et notes exclues par défaut, inclusion volontaire, copie, e-mail, partage natif si disponible, annulation et fermeture clavier.
- Vérifier les sections vides et les réservations aux limites du mois.
- Validation locale de génération : 64 tests domaine et 5 assertions export réussis; build/Vitest et recette navigateur restent à exécuter après npm install.

## V0.2.6.1
- Vérifier le titre « Le gîte est actuellement » sans deux-points, y compris dans les exports.
- Vérifier l’absence de barre et de ligne de répartition dans Occupation mensuelle.
- Vérifier les quatre indicateurs et les infobulles de répartition par plateforme.

## V0.2.7
- Vérifier les quatre entrées de navigation et la création depuis les deux parcours.
- Modifier nom, logo, couleurs, horaires et limites; recharger et vérifier la persistance.
- Ajouter, renommer, désactiver une plateforme; vérifier calendrier, filtres, exports et historique.
- Télécharger une sauvegarde, modifier les données, restaurer; vérifier le rejet d'un JSON invalide.
- Vérifier les contrastes, la mise en page mobile et les impressions.

## Recette V0.2.7.1
- Vérifier navigation PC/mobile et détail/formulaire.
- Réduire la capacité totale sous le maximum adultes, enregistrer et recharger.
- Vérifier couleurs, plateformes, retour avec modifications non enregistrées.
- Tester sauvegarde et restauration JSON.
- Tests domaine : 64 réussis ; export : 5 assertions réussies. Compilation React et recette navigateur à effectuer.

## V0.2.7.2
- Vérifier les deux pages de paramètres sur PC et mobile, enregistrer puis recharger.
- Vérifier le maximum d’enfants dans le formulaire et le refus d’un dépassement.
- Restaurer une sauvegarde V0.2.7.1 et vérifier les réservations, le maximum d’enfants et le seuil existant (300 min = 5 h).

## V0.2.7.3
Identité visuelle : champs partagés, LogoPicker, aperçu et réinitialisation, présentation responsive. Vérifier import valide/invalide, annulation, enregistrement et rechargement sur PC et mobile.

## V0.2.7.4
- Ajouter deux options, enregistrer, créer une réservation et sélectionner une option. Vérifier les détails et son absence du calendrier, tableau de bord et liste.
- Désactiver une option utilisée : vérifier sa présence dans les détails et son absence des nouvelles réservations. Vérifier la suppression interdite et la restauration JSON.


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

## V0.2.8.0

- Exécuter la procédure QUALITE.md, conserver le lockfile.
- Rejouer la recette V0.2.7.10 sans changement attendu de comportement ni de présentation.
- Vérifier les sauvegardes existantes et la version affichée.
- Restauration : vérifier le texte de la rubrique et le message « Données restaurées. Une sauvegarde de sécurité des données précédentes a été téléchargée. » ; vérifier que le fichier téléchargé contient les données d’avant restauration et que les données restaurées s’affichent après rechargement.
- Restaurer avec un seul onglet ouvert : un onglet ouvert avant la restauration conserve un état obsolète et peut l’écraser (AUD-02, lot 0.2.8.2).

## V0.2.8.1 — Intégrité des données

Avant la recette, télécharger une sauvegarde depuis V0.2.8.0 si possible. Utiliser uniquement des données fictives.

- Démarrage avec les données existantes : l’application s’ouvre normalement, réservations et paramètres identiques, version affichée V0.2.8.1. Dans les outils de développement (Application > Local Storage), vérifier la présence de la copie `lcds-host-manager-v1:avant-migration-format-0`, puis, après une modification, `"schemaVersion":2` dans `lcds-host-manager-v1`.
- Créer, modifier et supprimer une réservation ; recharger. Vérifier filtres, calendrier, détail et événements.
- Restaurer une sauvegarde V0.2.8.0 (format 1) : restaurée sans erreur, identifiants convertis.
- Sauvegarder puis restaurer (format 2) : données identiques.
- Restaurer un fichier invalide (texte quelconque renommé en .json, JSON modifié avec une date impossible) : refus avec motif détaillé, « Aucune donnée n’a été modifiée ».
- Restaurer une sauvegarde contenant un chevauchement ou un nom vide (modifier une copie du fichier) : avertissements listés avant confirmation, restauration possible.
- Réduire le maximum d’adultes sous celui d’une réservation existante : la réservation reste modifiable (note, référence) ; augmenter ses adultes reste bloqué.
- Champs de saisie : nom limité à 200 caractères, référence à 100, notes à 5 000.
- Smartphone en HTTP local (adresse IP du poste) : ajouter une option et une plateforme, créer une réservation.
- Écran de récupération : dans la console, `localStorage.setItem('lcds-host-manager-v1', '{abc')` puis recharger. Vérifier le motif, l’export brut, la restauration d’une sauvegarde (export brut téléchargé avant), puis refaire l’essai et tester la réinitialisation (double confirmation, export brut, données de démonstration).
- Desktop et mobile : messages et listes lisibles, aucun changement visuel ailleurs.

## V0.2.8.2 — Architecture applicative

Réorganisation interne sans changement visuel attendu. Rejouer d’abord la recette complète (Accueil, Calendrier, Réservations, détail, formulaire, sept rubriques des paramètres, sauvegarde/restauration, exports), sur ordinateur et mobile.

Deux onglets de l’application ouverts côte à côte (A et B) :
- Créer une réservation dans A : B se met à jour seul avec le message « Données mises à jour depuis un autre onglet. ».
- Ouvrir le formulaire dans B, saisir sans enregistrer, puis modifier une réservation dans A : B affiche le bandeau « Les données ont été modifiées dans un autre onglet » ; enregistrer dans B est refusé avec un message ; « Recharger » demande confirmation puis affiche les données de A.
- Paramètres modifiés sans enregistrer dans B, enregistrement d’un paramètre dans A : bandeau dans B, enregistrement refusé.
- Restaurer une sauvegarde dans A : B se met à jour ou affiche le bandeau ; aucune donnée de A n’est écrasée par B.
- Supprimer dans A une réservation affichée en détail dans B : B indique qu’elle n’existe plus.
- Un seul onglet : créer, modifier, supprimer plusieurs réservations de suite sans aucun refus.
- Ajouter une plateforme dans A : les filtres de B incluent la nouvelle plateforme.

## V0.2.8.3 — Navigation

Adresses à vérifier (barre d’adresse du navigateur) : `/`, `/calendar`, `/reservations`, `/reservations/new`, `/reservations/<id>`, `/reservations/<id>/edit`, `/settings`, `/settings/branding`, `accommodation`, `schedule`, `platforms`, `appearance`, `backup`, `options`.

- Menu principal : chaque entrée change l’adresse ; l’entrée active est mise en évidence (Réservations aussi sur détail et formulaire, Paramètres aussi dans les rubriques).
- Bouton Précédent/Suivant du navigateur : parcourt les pages visitées sans quitter l’application.
- Rechargement (F5) sur chaque adresse : la même page s’affiche. Copier une adresse de détail dans un nouvel onglet : le détail s’affiche ; « Retour » mène alors à la liste.
- Calendrier : clic sur un jour libre → `/reservations/new?date=…` avec la bonne date d’arrivée ; enregistrer revient au calendrier.
- Détail → Modifier → Enregistrer revient au détail ; Supprimer revient à la page d’origine.
- Filtres de la liste, filtres et mois du calendrier, horloge de démonstration : conservés en changeant de page.
- Adresse inconnue (exemples : `/unknown` → Accueil, `/settings/unknown` → menu des paramètres). Identifiant inconnu : message « Cette réservation n’existe plus ».
- Protection (formulaire et paramètres, modifications non enregistrées) : confirmation en cliquant sur une entrée du menu, sur « Retour », sur le bouton Précédent du navigateur ; alerte du navigateur au rechargement ou à la fermeture. Annuler conserve la saisie ; confirmer l’abandonne. Aucune confirmation après enregistrement.
- Mobile en HTTP local : adresses directes et rechargement fonctionnent.

## V0.2.8.4 — Qualité de l’interface

Contrôles automatiques préalables : `npm run test:browser` (27 contrôles). Recette manuelle sur ordinateur et mobile :

- Textes : « L’hébergement est actuellement », « pour préparer l’hébergement », « Temps minimal de préparation de l’hébergement » ; plus aucune mention de « gîte » ni de « lit bébé » dans l’application. Sélecteur de dates : la durée minimale affichée suit le paramètre (la modifier, rouvrir le sélecteur).
- Exports du détail d’une réservation (avec référence et note renseignées) : impression, CSV et partage incluent toujours la référence et la note ; aucune case à cocher (décision du propriétaire).
- Contrastes : texte blanc sur les bandes du calendrier pour toutes les plateformes (décision du propriétaire) ; thème Terracotta légèrement plus foncé ; dans Apparence, saisir une couleur claire (par exemple `#dddddd`) affiche un avertissement sans bloquer l’enregistrement.
- Clavier dans le sélecteur de dates : une tabulation entre dans la grille sur la date choisie ; flèches, Début/Fin, Page précédente/suivante ; Entrée choisit et rend le focus au bouton ; Échap ferme et rend le focus.
- Styles : aucune différence visuelle attendue ailleurs (thèmes, calendrier, paramètres, impression, mobile).

## V0.2.8.5 — Préparation de l’usage réel

Contrôles automatiques préalables : `npm run test:browser` (31 contrôles, builds normal et démonstration).

- Mode normal (`npm run dev`), dans ton navigateur habituel : tes données existantes s’affichent ; plus de « Date et heure de démonstration » sur l’Accueil ; le statut des séjours suit l’heure réelle ; le calendrier s’ouvre sur le mois courant, bouton « Aujourd’hui » ; une nouvelle réservation propose la date du jour.
- Laisser l’Accueil ouvert quelques minutes autour d’une heure d’arrivée ou de départ : le statut change sans recharger.
- Installation vide : ouvrir l’application dans une fenêtre de navigation privée : aucune réservation, paramètres initiaux (Les Chambres des Secrets, 16 h / 11 h, Airbnb, Booking, Direct).
- Mode démonstration (`npm run dev:demo`) : bandeau « Mode démonstration », réservations fictives, horloge réglable ; créer une réservation en démonstration puis revenir en mode normal : elle n’y apparaît pas (stockages distincts).
- Rubrique Sauvegarde : mention « données personnelles des voyageurs, non chiffrées ».
- Lire CONFIDENTIALITE.md, en particulier les décisions à prendre (durée de conservation, contenu des notes).

## V0.2.8.6 — Validation technique finale

Contrôles automatiques préalables : `npm ci` (serveur de développement arrêté), `npm run quality`, `npm run test:browser` (37 contrôles), `npm audit`. Facultatif : `npm run perf`.

- Rejouer rapidement l’ensemble : Accueil, Calendrier, Réservations, détail, formulaire, paramètres, sauvegarde/restauration, desktop et mobile. Aucun changement de comportement attendu.
- Calendrier : numéros des jours hors du mois légèrement plus foncés ; bandes inchangées visuellement.
- Formulaire de réservation : aspect inchangé (titres de section devenus de niveau 2 pour les lecteurs d’écran).
- Accueil : affichage de la situation actuelle (séjour en cours, prochain séjour, temps de préparation) identique.
- Facultatif : un lecteur d’écran (Narrateur de Windows) sur une bande du calendrier annonce « Séjour <nom> », les heures, puis les dates d’arrivée et de départ.

## V0.2.9.0 — Fondations financières

Contrôles automatiques préalables : `npm run quality` (221 tests), `npm run test:browser` (38 contrôles).

- Faire une sauvegarde avant de lancer la version (conversion au format 3).
- Paramètres : la rubrique « Tarification » apparaît en dernier dans le menu (ordre alphabétique). Valeurs initiales : 129, 149, 70 € ; commissions Airbnb 15,50 %, Booking 15 %, Direct 0 % ; collecteur de taxe : Direct « Hébergeur », autres « Non renseigné ».
- Modifier un tarif (« 135,50 »), vider un champ (non renseigné), mettre « 0 » au ménage, modifier une commission, choisir un collecteur ; enregistrer, recharger : valeurs conservées.
- Saisir « 12,345 » ou « abc » : champ signalé, bouton Enregistrer désactivé, message d’erreur.
- Ajouter une plateforme dans « Plateformes de réservation » : elle apparaît dans Tarification avec commission et collecteur non renseignés.
- Désactiver une plateforme : elle reste visible dans Tarification avec la mention « (inactive) ».
- Sauvegarde puis restauration : les paramètres de tarification sont conservés. Restaurer une ancienne sauvegarde (V0.2.8.x) : acceptée, tarifs initiaux ajoutés.
- Aucun autre écran ne change (Accueil, Calendrier, Réservations, formulaire, autres rubriques), sur ordinateur et mobile.

## V0.2.9.1 — Tarification des réservations

Contrôles automatiques préalables : `npm run quality` (239 tests), `npm run test:browser` (43 contrôles, dont l’exemple 497 / 74,55 / 14,91 / 407,54 € dans le formulaire, le détail et le logo).

- Faire une sauvegarde avant de lancer la version (conversion au format 4). Une réservation déjà tarifiée lors de la première recette affiche « TVA sur commission non renseignée » : saisir le taux ou « Réappliquer les tarifs actuels ».

- Nouvelle réservation Booking du jeudi au dimanche (3 nuits : 1 en semaine, 2 en week-end) : synthèse 1 nuit × 129 € + 2 nuits × 149 €, ménage 70 €, chiffre d’affaires 497,00 €, commission (15 %) − 74,55 €, TVA sur commission (20 %) − 14,91 €, revenu net 407,54 €.
- Passer la plateforme à Airbnb : commission 15,5 % (− 77,04 €), TVA − 15,41 €, revenu net 404,55 € ; à Direct : commission et TVA 0 %, taxe collectée par l’hébergeur.
- Modifier le taux de « TVA sur la commission » (par exemple 0) : synthèse mise à jour, « ↺ Revenir aux paramètres » disponible ; changer de plateforme : le taux saisi est conservé et signalé à vérifier.
- Paramètres → Tarification : nouveau bloc « TVA sur les commissions » (Airbnb 20, Booking 20, Direct 0 ; plateforme ajoutée : non renseigné).
- Modifier le tarif de semaine : « ↺ Revenir aux paramètres » apparaît et remet la valeur des paramètres.
- Cocher « Saisir le montant réel de la commission », saisir un montant, puis changer les dates ou la plateforme : le montant est conservé et le message « Montants saisis à vérifier » s’affiche.
- « Réappliquer les tarifs actuels » : demande de confirmation si des montants ont été saisis, puis retour aux valeurs des paramètres (remise, prestations et taxe conservées).
- Remise en pourcentage puis en euros ; prestations complémentaires et autres frais : synthèse mise à jour.
- Mode « Montants réels de la plateforme » : saisir le montant des nuitées (remise incluse) ; mode « Non renseignée » : confirmation, puis réservation enregistrable sans tarification.
- Taxe de séjour : « Non renseignée » (total avec taxe « — »), « Aucune (0 €) », « Montant » ; collecteur hébergeur : encaissement attendu taxe incluse.
- Saisir « abc » dans un montant : champ signalé, Enregistrer désactivé, message « Vérifiez les montants de la tarification. ».
- Enregistrer, rouvrir en modification : valeurs conservées. Modifier ensuite les tarifs dans Paramètres → Tarification : la réservation existante garde ses valeurs.
- Réservation existante sans tarification (créée avant V0.2.9.1) : modification possible sans tarification ; « Renseigner la tarification » pré-remplit les valeurs.
- Séjour passé : message indiquant que les tarifs actuels sont proposés à titre indicatif.
- Détail d’une réservation tarifiée : section « Tarification » en lecture seule, « Revenu net attendu » en tête, synthèse identique au formulaire ; réservation sans tarification : « Non renseignée ». L’impression du détail n’inclut pas encore la tarification (V0.2.9.2).
- Cliquer sur le logo du bandeau depuis n’importe quelle page : retour à l’Accueil (confirmation si une saisie n’est pas enregistrée) ; au clavier, le logo reçoit le focus.
- Ordinateur et smartphone : section lisible ; les autres écrans ne changent pas (Accueil, Calendrier, liste, autres rubriques des Paramètres), hormis le logo devenu cliquable.

## V0.2.9.2 — Versements et statuts financiers

Contrôles automatiques préalables : `npm run quality` (253 tests), `npm run test:browser` (47 contrôles).

- Faire une sauvegarde avant de lancer la version (conversion au format 5). Les réservations existantes et leur tarification sont conservées.
- Détail d’une réservation tarifée : section « Tarification et versements » : revenu net attendu, statut « En attente », encaissé 0,00 €, restant égal au revenu net ; « Synthèse du séjour » se déplie ; « Aucun versement ».
- « Modifier la tarification et les versements » : page dédiée ; « + Ajouter un versement » propose le restant à encaisser et la date du jour.
- Exemple (Booking jeudi → dimanche, 407,54 €) : acompte de 200 € → « Partiellement encaissé », restant 207,54 € ; second versement de 207,54 € → « Encaissé », restant 0,00 €.
- Remboursement : saisir « -50 » sans motif → message et Enregistrer désactivé ; avec motif → statut « Partiellement encaissé », restant 50,00 €. Versement supérieur au restant → « Trop-perçu » avec avertissement.
- Taxe collectée par l’hébergeur avec un montant : versement taxe incluse (« Dont taxe de séjour ») ; encaissé hors taxe sans la taxe ; écart de taxe signalé une fois le séjour encaissé.
- Cocher « Saisir le montant réel de la TVA sur commission » : le montant saisi remplace le calcul dans la synthèse.
- Quitter la page avec des modifications : confirmation ; Enregistrer : retour au détail, versements listés.
- Impression du détail : tarification, synthèse (même repliée) et versements inclus. CSV du détail : colonnes CA brut, commission, TVA, revenu net, encaissé, restant, statut. Partage : aucun montant.
- Supprimer une réservation avec versements : la confirmation indique leur nombre et le montant encaissé ; annuler ne supprime rien.
- Réservation sans tarification : statut « Non renseigné », versements possibles.
- Sauvegarde puis restauration : versements conservés ; restauration d’une ancienne sauvegarde (formats 1 à 4) acceptée.
- Ordinateur et smartphone : page et détail lisibles ; la liste des réservations, l’Accueil, le Calendrier et les Paramètres ne changent pas.

## V0.2.9.3 — Taxe de séjour calculée et commission TTC

Contrôles automatiques préalables : `npm run quality` (274 tests, dont les réservations réelles Airbnb et Booking), `npm run test:browser` (49 contrôles).

- Faire une sauvegarde avant de lancer la version (conversion au format 6). Les réservations existantes gardent leur taxe (non recalculée).
- Paramètres → Tarification : bloc « TVA sur les commissions » avec « commission TTC : 18,6 % (information) » pour Airbnb ; bloc « Taxe de séjour : règles par année » : 2026, 5 %, 10 %, 4,60 €, « Taux effectif 5,5 % · plafond majoré 5,06 € » ; « + Ajouter une année » crée 2027 (à vérifier) ; enregistrer, recharger.
- Cas Booking réel : nouvelle réservation Booking du 29 au 31 décembre 2026, 2 adultes, 3 enfants, nuit en semaine 111 €, remise 20 % : CA brut 247,60 €, « Taxe de séjour (calculée) 3,91 € », total avec taxe 251,51 €, « Taxe calculée pour 2 personnes sur 5 occupants ».
- Cas Airbnb réel : Airbnb du 27 au 29 novembre 2026, nuit en week-end 111 €, remise 20 % : commission HT 38,38 €, TVA 7,68 €, commission TTC (18,6 %) 46,06 €, revenu net 201,54 €.
- Ajouter un bébé : il compte parmi les occupants et reste exonéré. Saisir un nombre d’exonérés égal au nombre d’occupants : taxe 0,00 € ; supérieur : enregistrement bloqué.
- Séjour en 2027 sans règle 2027 : « Taxe de séjour non calculable : aucune règle pour 2027 », réservation enregistrable.
- Cocher « Saisir la commission réelle TTC » : montant saisi prioritaire, commission théorique et écart affichés ; 0 € accepté.
- Collecteur non renseigné : revenu net affiché, encaissement attendu « — ».
- Modifier les paramètres (taux, règles) : une réservation existante ne change pas ; « Réappliquer les tarifs actuels » (avec confirmation) met à jour ses valeurs.
- Modifier les dates d’une réservation avec commission réelle : montant conservé, signalé « à vérifier ».
- Détail : CSV avec commission HT, TVA, TTC et taxe de séjour ; partage sans montant.
- Ordinateur et smartphone : seuls le formulaire, la page Tarification et versements et la rubrique Tarification changent.

## V0.2.9.4 — Menu Revenus

Contrôles automatiques préalables : `npm run quality` (291 tests), `npm run test:browser` (51 contrôles, axe-core sur 17 pages), `npm run perf`.

- Menu : « Revenus » entre Réservations et Paramètres, sur ordinateur et dans la barre du bas sur smartphone (cinq boutons lisibles).
- Synthèse (année en cours) : les montants des cartes correspondent au détail des réservations tarifées ; « Commissions (TTC), soit x % du CA brut » ; encaissé de l’année et restant à encaisser (toutes années). Une réservation sans tarification complète est signalée, non comptée.
- Revenus mensuels : barres sur douze mois, mois vides à 0, infobulle au survol (ou au toucher), « Voir les données » ; total de l’année et moyenne mensuelle (total ÷ 12).
- Séjour à cheval sur deux mois ou deux années : chaque nuit compte dans son mois et son année.
- Mode « Encaissements » : versements au mois de leur date, hors taxe de séjour ; un remboursement fait baisser le mois (barre sous l’axe si le mois est négatif).
- Filtre de plateforme : graphique et cartes filtrés ; plateforme désactivée avec historique proposée.
- Répartition par plateforme : anneau aux couleurs des plateformes, total au centre, montants et parts dans la légende.
- Détail des revenus : tableau mensuel (CA brut, commissions TTC, autres frais, revenu net, encaissé) ; total toutes années réalisé / futur, restant à encaisser, trop-perçus ; évolution annuelle avec la prévision hachurée.
- Comparaison des plateformes : message indiquant l’arrivée en V0.2.9.5.
- Précédent du navigateur entre les onglets ; lien direct vers `/revenue/details` ; adresse inconnue → Synthèse ; filtres conservés après un passage par un autre menu.
- Exports de chaque section : CSV (montants au format français, aucun nom ni référence), impression avec graphiques, partage.
- Les autres écrans (Accueil, Calendrier, Réservations, Paramètres) sont inchangés, hormis le bouton « Revenus » du menu.

## V0.2.9.5 — Filtres harmonisés

Contrôles automatiques préalables : `npm run quality` (291 tests), `npm run test:browser` (52 contrôles).

- Calendrier : liste « Plateforme » (Toutes les plateformes par défaut) au-dessus de la grille ; choisir Booking : seules les bandes Booking restent, la légende n’affiche que Booking ; revenir à « Toutes ».
- Calendrier : légende des couleurs (Airbnb, Booking, Direct) sous la grille, non cliquable ; incluse à l’impression.
- Réservations : listes « Statut » (À venir par défaut) et « Plateforme » ; combiner un statut et une plateforme ; le nombre de réservations suit ; la recherche fonctionne avec les filtres.
- Revenus : même liste « Plateforme » qu’ailleurs.
- Changer de menu puis revenir : filtres conservés (Calendrier et Réservations).
- Ajouter une plateforme dans Paramètres : proposée immédiatement dans les filtres ; une plateforme désactivée avec des réservations reste proposée avec « (inactive) ».
- Smartphone : listes lisibles, deux par ligne aux Réservations.
- Aucun autre écran ne change.

## V0.2.9.6 — Indicateurs et comparaison des plateformes

Contrôles automatiques préalables : `npm run quality` (307 tests), `npm run test:browser` (54 contrôles), `npm run perf`.

- Faire une sauvegarde avant de lancer la version (conversion au format 7).

- Synthèse : quatre cartes (revenu net, chiffre d’affaires brut, commissions TTC avec part du CA, taux d’occupation « x nuits / 365 ») ; sous le revenu net, le CA et l’occupation : évolution « vs année précédente » (flèche et signe, vert en hausse, rouge en baisse) ou « — » si l’année précédente est vide.
- Indicateurs de performance : prix moyen par nuit, revenu net par séjour, RevPAR, encaissé (restant à encaisser), revenus futurs (nombre de séjours à venir) ; « — » quand il n’y a rien à diviser ; « Définitions des indicateurs » se déplie.
- Vérifier à la main un cas simple : une année avec une seule réservation tarifée de 2 nuits : occupation 2 / 365 = 0,5 %, prix moyen = nuitées ÷ 2, RevPAR = nuitées ÷ 365.
- Une réservation sans tarification : comptée dans l’occupation, signalée, absente des montants.
- Filtre de plateforme : cartes et indicateurs filtrés.
- Comparaison des plateformes : une ligne par plateforme (y compris désactivée avec historique), triée par revenu net, ligne Total égale au revenu net de la Synthèse (toutes plateformes) ; séjour à cheval sur deux années : nuits partagées, séjour compté à l’arrivée.
- Exports des sections Synthèse, Indicateurs et Comparaison : CSV avec l’année, l’année précédente et l’évolution ; impression ; partage ; aucun nom ni référence.
- Smartphone : cartes sur deux colonnes, tableau de comparaison défilant horizontalement.
- Les autres écrans ne changent pas (hormis le numéro de version).
- Suivi des versements (Paramètres → Tarification) : case décochée par défaut. Décochée : détail d’une réservation avec une section « Tarification » (revenu net attendu, synthèse) sans statut, encaissé ni versements, bouton « Modifier la tarification » ; page de tarification sans versements ; Revenus sans « Encaissements » ni cartes Encaissé / Restant (rangée de 4 indicateurs) ; Détail des revenus sans colonne ni lignes d’encaissement ; CSV du détail sans colonnes Encaissé, Restant, Statut.
- Cocher la case et enregistrer : tout réapparaît, y compris les versements saisis auparavant ; décocher à nouveau : ils sont masqués, pas supprimés (sauvegarde : versements présents).

## V0.2.9.7 — Recette finale de la tarification et des revenus

Contrôles automatiques préalables : `npm run quality` (315 tests, dont la restauration de bout en bout d'une sauvegarde de chaque format 1 à 7 et la protection des CSV de revenus contre les formules), `npm run test:browser` (54 contrôles, axe-core sans violation), comparaison des styles (44 vues : seul le numéro de version change), `npm audit` (0 vulnérabilité), `npm run perf` (QUALITE.md).

Recette d'ensemble, à faire avec des données fictives ou une copie de sauvegarde, sur ordinateur puis sur smartphone. Faire une sauvegarde avant de commencer.

1. **Paramètres → Tarification** : tarifs, taux de commission HT et TVA (taux TTC affiché à titre indicatif), collecteur de taxe, règle de taxe 2026 ; ajouter une règle 2027, enregistrer.
2. **Création d'une réservation Airbnb** du 27 au 29 novembre 2026, 2 nuits à 111 €, remise 20 %, ménage 70 € : CA brut 247,60 €, commission HT 38,38 €, TVA 7,68 €, TTC 46,06 €, revenu net 201,54 €.
3. **Réservation Booking** du 29 au 31 décembre 2026, mêmes montants, 2 adultes et 3 enfants, taxe calculée : 3,91 € ; total facturé 251,51 €.
4. **Commission réelle TTC** saisie sur une réservation : prioritaire, écart avec le théorique affiché ; 0 € accepté.
5. **Modification des paramètres** (tarifs, taux) : les réservations existantes ne changent pas ; « Réappliquer les tarifs actuels » demande confirmation.
6. **Changement de dates** d'une réservation avec montants saisis : montants conservés et signalés « à vérifier ».
7. **Séjour passé** saisi avec ses tarifs réels : accepté, tarifs actuels seulement proposés.
8. **Suivi des versements désactivé** (par défaut) : ni statut, ni encaissé, ni versements ; Revenus en mode Activité seul.
9. **Suivi activé** : acompte, solde, remboursement avec motif ; statuts En attente, Partiellement encaissé, Encaissé, Trop-perçu ; mode Encaissements des Revenus ; désactiver de nouveau : versements masqués, conservés.
10. **Revenus** : Synthèse, Détail et Comparaison cohérents entre eux (même revenu net total pour l'année et toutes plateformes) ; filtres année et plateforme ; séjour à cheval sur deux mois et sur deux années réparti nuit par nuit.
11. **Exports** : CSV, impression et partage de chaque section des Revenus (aucun nom, référence ni note) ; détail d'une réservation : impression et CSV avec montants, partage sans montant.
12. **Suppression** d'une réservation avec versements : avertissement, puis suppression.
13. **Sauvegarde et restauration** : télécharger une sauvegarde, la restaurer ; restaurer une ancienne sauvegarde (avant V0.2.9.0 si disponible) : réservations sans tarification « Non renseignées », aucun montant inventé.
14. **Non-régression** : Accueil, Calendrier (filtres, bandes, création depuis le calendrier), Réservations (filtres, recherche), protection des modifications non enregistrées, thèmes, deux onglets.
15. **Smartphone** : menu à cinq entrées, formulaire de tarification, graphiques lisibles, tableaux défilants.

## V0.3.1.0 — Restructuration en espaces de travail npm

Restructuration technique, sans changement fonctionnel ni graphique. Contrôles automatiques préalables : `npm ci` et `npm ls` (mêmes versions de dépendances), `npm audit` (0 vulnérabilité), `npm run quality` (315 tests, couverture identique), `npm run test:browser` (54 contrôles), comparaison des styles (44 vues : seul le numéro de version change), bundles identiques avant le changement de version.

**Arrêter tout `npm run dev` en cours**, puis récupérer le dépôt et lancer `npm ci` à la racine (les dépendances changent de place).

1. **Démarrage** : `npm run dev` ; l'application s'ouvre comme avant, vos données locales sont présentes ; l'en-tête affiche « V0.3.1.0 ».
2. **Démonstration** : `npm run dev:demo` ; bandeau et données fictives inchangés.
3. **Parcours rapide** : Accueil, Calendrier, Réservations (création, modification, suppression), Revenus, Paramètres (dont Tarification), sauvegarde et restauration : comportements identiques.
4. **Smartphone** : l'application reste accessible et identique.
5. **Contrôles** (facultatif) : `npm run quality` et `npm run test:browser` réussis depuis la racine.

## V0.3.2.0 — Fondations du backend

Aucun changement visible dans l'application (seul le numéro de version change) ; le serveur n'est pas encore utilisé par l'interface. Contrôles automatiques préalables : `npm run quality` (355 tests dont 40 du backend, serveur compilé réellement démarré), `npm run test:browser` et `npm run test:browser:api` (54 contrôles chacun, sans violation de la politique de sécurité du contenu), `npm audit` (0), `npm run package` (paquet extrait et démarré).

**Arrêter tout `npm run dev` en cours**, puis lancer `npm ci` à la racine (nouvelles dépendances).

1. **Application** : `npm run dev` ; l'application est inchangée, l'en-tête affiche « V0.3.2.0 ».
2. **Serveur en développement** : dans un second terminal, `npm run dev:api` ; ouvrir http://localhost:3000/api/v1/health : `{"status":"ok"}` ; puis http://localhost:5173/api/v1/me (via le frontend) : utilisateur local simulé.
3. **Application servie par le serveur** (facultatif) : `npm run build`, puis dans PowerShell, à la racine du dépôt : `$env:FRONTEND_DIST = "$PWD\frontend\dist"; npm run start` (chemin absolu) ; ouvrir http://localhost:3000 : application identique (en mode développement, identité simulée).
4. **Paquet** (facultatif) : `npm run package` ; un ZIP apparaît dans `artifacts/`, et le script affiche « Serveur compilé : OK. ».

## V0.3.3.0 — Persistance de la configuration

Aucun changement visible dans l'application (seul le numéro de version change) ; le serveur n'est pas encore utilisé par l'interface. Contrôles automatiques préalables : `npm run quality` (433 tests, dont les contrats des partitions et des dépôts exécutés contre Azurite ; serveur compilé démarré avec Azurite ; test de concurrence entre deux processus), `npm run test:browser:api` (54 contrôles), `npm run package` (paquet extrait et démarré), `npm audit` (7 modérées en développement, 2 en production, exceptions documentées dans QUALITE.md).

**Arrêter tout `npm run dev` en cours**, puis lancer `npm ci` à la racine (nouvelle dépendance de développement : Azurite).

1. **Application** : `npm run dev` ; l'application est inchangée, l'en-tête affiche « V0.3.3.0 ».
2. **Émulateur** : dans un deuxième terminal, `npm run azurite` ; le message indique 127.0.0.1:10002 et le dossier `.azurite`.
3. **Serveur** : dans un troisième terminal, `npm run dev:api` ; ouvrir http://localhost:3000/api/v1/health : `{"status":"ok"}`, puis http://localhost:3000/api/v1/bootstrap : paramètres initiaux, plateformes Airbnb, Booking et Direct, version 1, date et heure de l'hébergement.
4. **Persistance** : arrêter puis relancer `npm run dev:api` ; le bootstrap renvoie toujours la version 1, sans doublon. Les modifications par l'API se vérifient avec un outil HTTP (en-têtes `If-Match`, `Origin` et `x-monptisejour-request`, voir `backend/openapi/openapi.json`) ; l'interface les utilisera en V0.4.x.
5. Arrêter les terminaux (Ctrl+C). Le dossier `.azurite/` peut être supprimé sans risque (données fictives, exclu de Git).

## V0.3.4.0 — Gestion des réservations côté serveur

Aucun changement visible dans l'application (seul le numéro de version change) ; le serveur n'est pas encore utilisé par l'interface. Contrôles automatiques préalables : `npm run quality` (490 tests, dont les règles de `shared` appliquées par le serveur, les révisions, les chevauchements et la parité financière des deux réservations réelles ; 19 contrôles de concurrence entre deux processus sur Azurite).

**Arrêter tout `npm run dev` en cours**, puis lancer `npm ci` à la racine.

1. **Application** : `npm run dev` ; l'application est inchangée, l'en-tête affiche « V0.3.4.0 ».
2. **Serveur** : dans un deuxième terminal `npm run azurite`, puis dans un troisième `npm run dev:api`.
3. **Réservations par l'API** : dans une fenêtre PowerShell (données fictives) :

   ```powershell
   $api = 'http://localhost:3000/api/v1/reservations'
   $h = @{ Origin = 'http://localhost:3000'; 'x-monptisejour-request' = '1' }
   $r = @{ id = [guid]::NewGuid().ToString(); name = 'Voyageur fictif'; platform = 'Airbnb'; start = '2027-03-01'; end = '2027-03-04'; arrival = '16:00'; departure = '11:00'; adults = 2; children = 0; babies = 0; reference = ''; welcome = ''; notes = '' }
   (Invoke-RestMethod -Method Post -Uri $api -Headers $h -ContentType 'application/json' -Body ($r | ConvertTo-Json)).version   # 1
   (Invoke-RestMethod $api).reservations.Count                                                                                  # 1
   $r2 = $r.Clone(); $r2.id = [guid]::NewGuid().ToString(); $r2.start = '2027-03-02'
   try { Invoke-RestMethod -Method Post -Uri $api -Headers $h -ContentType 'application/json' -Body ($r2 | ConvertTo-Json) } catch { $_.ErrorDetails.Message }   # "code":"OVERLAP"
   Invoke-RestMethod -Method Delete -Uri "$api/$($r.id)" -Headers ($h + @{ 'If-Match' = '"1"' })
   (Invoke-RestMethod $api).reservations.Count                                                                                  # 0
   ```

   Résultats attendus : version 1, une réservation, refus du chevauchement (`OVERLAP`), puis aucune réservation après la suppression.
4. Arrêter les terminaux (Ctrl+C). Le dossier `.azurite/` peut être supprimé sans risque (données fictives, exclu de Git).

## V0.3.5.0 — Revenus et logo côté serveur

Aucun changement visible dans l'application (seul le numéro de version change) ; le serveur n'est pas encore utilisé par l'interface. Contrôles automatiques préalables : `npm run quality` (519 tests, dont la parité exacte des revenus avec les calculs de la page Revenus et la cohérence du logo en cas d'échec), `npm run package` (paquet extrait et démarré).

**Arrêter tout `npm run dev` et tout `npm run azurite` lancés avant ce lot** (Azurite démarre désormais aussi le stockage de fichiers), puis lancer `npm ci` à la racine.

1. **Application** : `npm run dev` ; l'application est inchangée, l'en-tête affiche « V0.3.5.0 ».
2. **Serveur** : dans un deuxième terminal `npm run azurite` (le message indique les tables et le Blob), puis dans un troisième `npm run dev:api`.
3. **Revenus et logo par l'API** : dans une fenêtre PowerShell (image fictive d'un pixel) :

   ```powershell
   $base = 'http://localhost:3000/api/v1'
   $h = @{ Origin = 'http://localhost:3000'; 'x-monptisejour-request' = '1' }
   (Invoke-RestMethod "$base/revenues/summary").year                    # année en cours
   (Invoke-RestMethod "$base/revenues/monthly").values.Count            # 12
   [IO.File]::WriteAllBytes("$env:TEMP\logo-test.png", [Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='))
   $v = (Invoke-RestMethod "$base/bootstrap").version
   (Invoke-RestMethod -Method Put -Uri "$base/assets/logo" -Headers ($h + @{ 'If-Match' = "`"$v`"" }) -ContentType 'image/png' -InFile "$env:TEMP\logo-test.png").logoContentType   # image/png
   ```

   Ouvrir ensuite http://localhost:3000/api/v1/assets/logo : l'image (un pixel) s'affiche. Pour le retirer : `Invoke-RestMethod -Method Delete -Uri "$base/assets/logo" -Headers ($h + @{ 'If-Match' = "`"$($v + 1)`"" })`.
4. Arrêter les terminaux (Ctrl+C). Le dossier `.azurite/` peut être supprimé sans risque (données fictives, exclu de Git).

## V0.3.6.0 — Sauvegardes, restauration et anonymisation côté serveur

Aucun changement visible dans l'application (seul le numéro de version change) ; le serveur n'est pas encore utilisé par l'interface. Contrôles automatiques préalables : `npm run quality` (575 tests, dont la restauration interrompue à chaque étape puis reprise, le repli sur la sauvegarde préalable, l'anonymisation après restauration et un essai sur Azurite à plus de 100 réservations), `npm run package` (paquet extrait et démarré). Données fictives uniquement.

**Arrêter tout `npm run dev`, `npm run azurite` et `npm run dev:api` encore ouverts avant `npm ci`** (sinon Windows bloque des fichiers et l'installation échoue), puis lancer `npm ci` à la racine.

1. **Application** : `npm run dev` ; l'application est inchangée, l'en-tête affiche « V0.3.6.0 ».
2. **Serveur** : dans un deuxième terminal `npm run azurite`, puis dans un troisième `npm run dev:api`. Au démarrage, le serveur fait une sauvegarde de rattrapage (la dernière a plus de 24 h).
3. **Sauvegardes, import et anonymisation par l'API** : dans une fenêtre PowerShell :

   ```powershell
   $base = 'http://localhost:3000/api/v1'
   $h = @{ Origin = 'http://localhost:3000'; 'x-monptisejour-request' = '1' }
   Invoke-RestMethod "$base/backups/status"                            # dernière sauvegarde, prochaine à 3 h
   $m = Invoke-RestMethod -Method Post -Uri "$base/backups" -Headers $h; $m.id   # sauvegarde manuelle
   (Invoke-RestMethod "$base/backups").backups | Format-Table id, createdAt, reservations
   Invoke-WebRequest "$base/backups/$($m.id)/download" -OutFile "$env:TEMP\sauvegarde-test.json"
   $v = Invoke-RestMethod -Method Post -Uri "$base/backups/validate" -Headers $h -ContentType 'application/json' -InFile "$env:TEMP\sauvegarde-test.json"
   $v.valid; $v.summary                                                # True et le résumé
   Invoke-RestMethod -Method Post -Uri "$base/backups/import" -Headers ($h + @{ 'X-Backup-Sha256' = $v.sha256; 'X-Accept-Warnings' = 'true' }) -ContentType 'application/json' -InFile "$env:TEMP\sauvegarde-test.json"
   (Invoke-RestMethod "$base/bootstrap").maintenance                   # False : maintenance levée
   ```

   L'import restaure la sauvegarde qui vient d'être prise (contenu identique) et crée une sauvegarde préalable (`preRestore`). Anonymisation anticipée d'une réservation fictive, puis suppression :

   ```powershell
   $id = [guid]::NewGuid().ToString()
   $body = @{ id = $id; name = 'Voyageur fictif'; platform = 'Direct'; start = '2024-03-04'; end = '2024-03-07'; arrival = '16:00'; departure = '11:00'; adults = 2; children = 0; babies = 0; reference = 'TEST'; welcome = ''; notes = 'note fictive'; vehicleCount = $null } | ConvertTo-Json
   $c = Invoke-RestMethod -Method Post -Uri "$base/reservations" -Headers $h -ContentType 'application/json' -Body $body
   $a = Invoke-RestMethod -Method Post -Uri "$base/reservations/$id/anonymize" -Headers ($h + @{ 'If-Match' = "`"$($c.version)`"" })
   $a.reservation | Select-Object name, reference, notes               # « Voyageur anonymisé », vides
   Invoke-RestMethod -Method Delete -Uri "$base/reservations/$id" -Headers ($h + @{ 'If-Match' = "`"$($a.version)`"" })
   ```

   (Dans Windows PowerShell 5.1, l'accent de « anonymisé » peut s'afficher mal dans la console ; la donnée est correcte.)
4. Arrêter les terminaux (Ctrl+C). Le dossier `.azurite/` peut être supprimé sans risque (données fictives, exclu de Git).

## V0.4.1.0 — Client API et état du serveur

Contrôles automatiques préalables : `npm run quality` (590 tests), `npm run test:browser` et `npm run test:browser:api` (54/54 chacun), `npm run test:browser:server` (14/14 : session expirée, maintenance, accès refusé, serveur injoignable, saisie conservée, accessibilité), comparaison des styles en mode local (aucune différence sur 44 vues), `npm run package`.

**Arrêter tout serveur encore ouvert** (`npm run dev`, `azurite`, `dev:api`) avant `npm ci`, puis lancer `npm ci` à la racine.

1. **Mode habituel, inchangé** : `npm run dev`, ouvrir http://localhost:5173. L'application fonctionne comme avant (en-tête « V0.4.1.0 », pied de page « Stockage local · Données propres à ce navigateur »). Créer, modifier puis supprimer une réservation fictive, enregistrer un paramètre : tout se comporte comme avant. Arrêter (Ctrl+C).
2. **Mode serveur** : `npm run dev:full` (un seul terminal : émulateur, serveur et application), puis ouvrir http://localhost:5173. Le pied de page se termine par « Connecté : Utilisateur local », sans bandeau.
3. Arrêter `npm run dev:full` (Ctrl+C). **Serveur injoignable**, en trois terminaux pour n'arrêter que le serveur : `npm run azurite`, `npm run dev:api`, puis `npm run dev:server --workspace=frontend` ; ouvrir http://localhost:5173/reservations/new et saisir un nom sans enregistrer. Arrêter seulement `npm run dev:api` (Ctrl+C), puis revenir sur l'onglet du navigateur (cliquer ailleurs puis dans la page) : le bandeau « Serveur injoignable » apparaît, la saisie est toujours là, la page reste utilisable.
4. Relancer `npm run dev:api`, revenir sur l'onglet puis cliquer « Réessayer » : le bandeau disparaît, la saisie est toujours là. Quitter le formulaire (« Retour », confirmer l'abandon).
5. Arrêter les trois terminaux (Ctrl+C). La session expirée, l'accès refusé et la maintenance sont vérifiés par `npm run test:browser:server` (réponses simulées et maintenance posée dans l'émulateur) ; la redirection réelle vers la connexion Microsoft ne pourra être vérifiée que sur Azure (0.9.x).


## V0.4.2.0 — Paramètres sur le serveur

Contrôles automatiques préalables : `npm run quality` (614 tests), `npm run test:browser` et `npm run test:browser:api` (54/54 chacun), `npm run test:browser:server` (30/30 : rubriques enregistrées sur le serveur, logo de près de 2 Mo, Tarification en une requête, plateformes et options, autre session, session expirée puis rejeu, maintenance, rubrique Sauvegarde, accessibilité), comparaison des styles en mode local (seul le numéro de version change sur 44 vues), `npm run package`.

**Arrêter tout serveur encore ouvert** (`npm run dev`, `azurite`, `dev:api`, `dev:full`) avant `npm ci`, puis lancer `npm ci` à la racine.

1. **Mode habituel, inchangé** : `npm run dev`, ouvrir http://localhost:5173 (en-tête « V0.4.2.0 », pied de page « Stockage local · Données propres à ce navigateur »). Modifier puis enregistrer un paramètre : comportement inchangé. Arrêter (Ctrl+C).
2. **Mode serveur** : `npm run dev:full`, ouvrir http://localhost:5173. Pied de page : « Paramètres sur le serveur · Réservations propres à ce navigateur · Connecté : Utilisateur local ». Les réservations du mode habituel n'apparaissent pas (stockage distinct).
3. **Identité visuelle** : changer le nom de l'hébergement, choisir un logo (PNG, JPEG ou WebP de 2 Mo au plus), enregistrer : « Paramètres enregistrés. » Recharger la page (F5) : nom et logo sont conservés (lus sur le serveur). Rétablir le logo par défaut, enregistrer, recharger : plus de logo.
4. **Autres rubriques** : Configuration de l'hébergement, Horaires, Apparence, Tarification (par exemple « Suivre les versements »), Plateformes (ajouter puis supprimer une plateforme), Options (ajouter une option) : enregistrer chaque rubrique puis recharger la page, les valeurs sont conservées. Une plateforme ou une option utilisée par une réservation ne peut toujours pas être supprimée.
5. **Autre session** : ouvrir un second navigateur (ou une fenêtre de navigation privée) sur http://localhost:5173/settings/accommodation. Dans le premier, modifier la durée minimale et enregistrer. Revenir sur le second (cliquer dans la page) : la valeur est mise à jour avec le message « Paramètres mis à jour par une autre session. » Recommencer en ayant une saisie en cours dans le second : un bandeau « modifiées ailleurs » s'affiche, et l'enregistrement est refusé sans perdre la saisie ; « Recharger » affiche les valeurs à jour.
6. **Sauvegarde et restauration** (mode serveur) : « Sauvegarder » télécharge toujours le fichier ; la restauration est remplacée par la mention de sa disponibilité avec les sauvegardes du serveur.
7. Arrêter `npm run dev:full` (Ctrl+C). La session expirée suivie du rejeu par « Réessayer » et la maintenance sont vérifiés par `npm run test:browser:server` (réponses simulées, maintenance posée dans l'émulateur).

## V0.4.3.0 — Réservations sur le serveur

Contrôles automatiques préalables : `npm run quality` (628 tests), `npm run test:browser` et `npm run test:browser:api` (54/54 chacun), `npm run test:browser:server` (45/45 : création, modification, liste, calendrier, suppression, autre session, chevauchement apparu entre-temps, session expirée puis rejeu, maintenance, 50 versements au plus, aucune donnée dans le navigateur, accessibilité), comparaison des styles en mode local (seul le numéro de version change sur 44 vues), `npm run package`.

**Arrêter tout serveur encore ouvert** (`npm run dev`, `azurite`, `dev:api`, `dev:full`) avant `npm ci`, puis lancer `npm ci` à la racine. Lancer les commandes depuis un terminal dont le chemin commence par `C:\` majuscule (QUALITE.md).

1. **Mode habituel, inchangé** : `npm run dev`, ouvrir http://localhost:5173 (en-tête « V0.4.3.0 », pied de page « Stockage local · Données propres à ce navigateur »). Créer, modifier puis supprimer une réservation : comportement inchangé. Arrêter (Ctrl+C).
2. **Mode serveur** : `npm run dev:full`, ouvrir http://localhost:5173. Pied de page : « Données enregistrées sur le serveur · Connecté : Utilisateur local ». Les réservations d'essai de la recette 0.4.2 n'apparaissent plus (décision D2).
3. **Création et modification** : créer une réservation, puis la modifier ; recharger la page (F5) : elle est conservée, dans la liste, au calendrier et à l'Accueil.
4. **Tarification et versements** : activer « Suivre les versements » (Paramètres → Tarification), ouvrir la page de tarification d'une réservation, ajouter des versements, enregistrer, recharger : ils sont conservés. Au 50e versement, le bouton d'ajout disparaît.
5. **Autre session** : ouvrir un second navigateur (ou une fenêtre privée) sur la liste des réservations. Dans le premier, créer une réservation ; revenir sur le second (cliquer dans la page) : elle apparaît avec le message « Données mises à jour par une autre session. » Ouvrir ensuite la même réservation en modification dans les deux, enregistrer dans le premier puis dans le second : le second est refusé (« modifiée ailleurs »), sa saisie reste affichée et un bandeau propose de recharger.
6. **Chevauchement** : dans le second, commencer une nouvelle réservation sur des dates libres sans l'enregistrer ; dans le premier, créer une réservation sur les mêmes dates ; enregistrer dans le second : refus « Chevauchement avec une réservation enregistrée entre-temps », saisie conservée.
7. **Suppression** : supprimer une réservation (confirmation) : elle disparaît, y compris après rechargement.
8. Arrêter `npm run dev:full` (Ctrl+C). La session expirée suivie du rejeu, la maintenance et la suppression déjà faite ailleurs sont vérifiées par `npm run test:browser:server`.

## V0.4.4.0 — Revenus calculés par le serveur

Contrôles automatiques préalables : `npm run quality` (636 tests), `npm run test:browser` et `npm run test:browser:api` (54/54 chacun), `npm run test:browser:server` (54/54 : réservations réelles anonymisées Airbnb 201,54 € et Booking 203,03 €, réservation sans tarification, filtre de plateforme, détail, comparaison des plateformes, mode Encaissements, échec puis « Réessayer », réservation ajoutée par une autre session, Accueil, accessibilité), comparaison des styles en mode local (seul le numéro de version change sur 44 vues), `npm run package`.

**Arrêter tout serveur encore ouvert** avant `npm ci`, puis lancer `npm ci` à la racine depuis un terminal en `C:\` (QUALITE.md).

1. **Mode habituel, inchangé** : `npm run dev`, ouvrir http://localhost:5173/revenue (en-tête « V0.4.4.0 ») : les revenus s'affichent immédiatement, comme avant. Arrêter (Ctrl+C).
2. **Mode serveur** : `npm run dev:full`, ouvrir http://localhost:5173. Créer deux ou trois réservations avec une tarification (dont une avec une remise), et une sans tarification.
3. **Revenus** : ouvrir Revenus. « Chargement des revenus… » peut s'afficher brièvement. Vérifier la Synthèse (revenu net, CA brut, commissions, occupation, indicateurs, revenus mensuels, répartition), puis Détail des revenus et Comparaison des plateformes ; la réservation sans tarification est signalée. Changer de plateforme et d'année : les chiffres suivent.
4. **Exports** : exporter en CSV une section et imprimer une autre : les montants sont ceux affichés.
5. **Encaissements** (facultatif) : activer « Suivre les versements » (Paramètres → Tarification), saisir un versement sur une réservation, puis choisir le mode Encaissements dans Revenus : le versement apparaît dans son mois.
6. **Autre session** : dans un second navigateur, ajouter une réservation tarifée ; revenir sur Revenus dans le premier (cliquer dans la page) : les chiffres sont mis à jour, avec le message « Données mises à jour par une autre session. »
7. Arrêter `npm run dev:full` (Ctrl+C). L'échec de lecture suivi de « Réessayer » est vérifié par `npm run test:browser:server`.

## V0.4.5.0 — Sauvegardes du serveur

Contrôles automatiques préalables : `npm run quality` (642 tests), `npm run test:browser` et `npm run test:browser:api` (55/55 chacun, dont l'avertissement avant téléchargement), `npm run test:browser:server` (59/59 : liste et sauvegarde manuelle, téléchargement précédé de l'avertissement, restauration d'une sauvegarde du serveur, import des formats 1 à 7, fichier illisible refusé, avertissements avant confirmation, maintenance, accessibilité), comparaison des styles en mode local (seul le numéro de version change sur 44 vues), `npm run package`.

**Arrêter tout serveur encore ouvert** avant `npm ci`, puis lancer `npm ci` à la racine depuis un terminal en `C:\` (QUALITE.md).

1. **Mode habituel** : `npm run dev`, Paramètres → Sauvegarde et restauration (en-tête « V0.4.5.0 »). « Sauvegarder » affiche d'abord l'avertissement (données personnelles et financières, fichier non chiffré) : « Annuler » ne télécharge rien, « OK » télécharge. La restauration depuis un fichier est inchangée. Arrêter (Ctrl+C).
2. **Mode serveur** : `npm run dev:full`, même rubrique : dernière sauvegarde et prochaine sauvegarde automatique (3 h), liste des sauvegardes du serveur.
3. **Sauvegarde et téléchargement** : « Sauvegarder maintenant » ajoute une ligne « Manuelle » ; « Télécharger » affiche l'avertissement, puis télécharge le fichier.
4. **Restauration** : créer une réservation, « Sauvegarder maintenant », supprimer la réservation, puis « Restaurer… » sur la sauvegarde créée : résumé (format, date, nombre de réservations), puis « Confirmer la restauration » et la confirmation. Message « Données restaurées. Sauvegarde préalable : … » ; la réservation est de retour ; une ligne « Avant restauration » apparaît.
5. **Import** : « Choisir un fichier… » avec une sauvegarde téléchargée (ou un fichier de `frontend/scripts/fixtures/`, données fictives) : résumé, avertissements éventuels, puis « Confirmer l'import ». Un fichier qui n'est pas une sauvegarde est refusé sans rien modifier.
6. **Autre session** (facultatif) : pendant une restauration, un second navigateur affiche le bandeau de maintenance, puis les données à jour.
7. Arrêter `npm run dev:full` (Ctrl+C).

## V0.4.6.0 — Tout sur le serveur

Contrôles automatiques préalables : `npm run quality`, `npm run test:browser` (52/52 sur la démonstration et le mode normal, 63/63 en mode serveur, dont la purge des anciennes données), comparaison des styles sur la démonstration servie par le serveur (différences attendues seulement), `npm run perf` contre le serveur, `npm run package`.

**Arrêter tout serveur encore ouvert** avant `npm ci`, puis lancer `npm ci` à la racine depuis un terminal en `C:\` (QUALITE.md).

1. **Développement** : `npm run dev` (lance l'émulateur, le serveur et l'application ; patienter jusqu'à l'adresse http://localhost:5173). En-tête « V0.4.6.0 », pied de page « Données enregistrées sur le serveur · Connecté : Utilisateur local ». Les données saisies lors des recettes précédentes en mode serveur sont toujours là.
2. **Anciennes données du navigateur** : si vous aviez utilisé ce navigateur avec le mode habituel avant cette version, un bandeau « Des données d’une ancienne version… » s'affiche. « Gérer ces données » ouvre la rubrique Sauvegarde : chaque élément est listé avec son nombre de réservations. Essayer « Télécharger » (avertissement, puis fichier), éventuellement « Importer sur le serveur… » (remplace les données du serveur, après confirmation), puis « Supprimer de ce navigateur » (deux confirmations) : le bandeau disparaît.
3. **Parcours habituels** : créer, modifier, supprimer une réservation ; Calendrier, Revenus, Paramètres : comportement inchangé.
4. **Démonstration** : arrêter (Ctrl+C), puis `npm run dev:demo` : bandeau de démonstration, Accueil « Date et heure de démonstration : 03/12/2026 à 18:30 », réservations fictives. Les données de démonstration sont séparées de celles de développement. `npm run dev:demo -- --reset` rétablit les données fictives.
5. **Mobile** (si possible) : ouvrir l'application depuis le téléphone sur le réseau local (adresse du poste, port 5173) et parcourir les pages principales.
6. Arrêter (Ctrl+C).

## V0.4.6.1 — Heure de démonstration réglable

Contrôles automatiques préalables : `npm run quality` (632 tests), `npm run test:browser` (53/53 sur la démonstration et le mode normal, dont l'heure de démonstration ; 63/63 en mode serveur), comparaison des styles (Accueil de démonstration identique à V0.4.5.0, hors version et pied de page).

1. `npm run dev:demo`, ouvrir http://localhost:5173 (en-tête « V0.4.6.1 »). L'Accueil affiche « Date et heure de démonstration » avec une date et une heure modifiables (3 décembre 2026, 18 h 30).
2. Choisir une date pendant un séjour fictif (par exemple au milieu d'une réservation du calendrier) : la situation de l'hébergement devient « Occupé » ; choisir une date lointaine : « Aucune réservation à venir. » Le message « Heure de démonstration modifiée. » s'affiche.
3. Revenus : l'année en cours et les revenus futurs suivent la date choisie.
4. Dans un second onglet de démonstration, revenir sur l'onglet (cliquer dans la page) : il affiche la même heure.
5. « Réinitialiser » revient au 3 décembre 2026 à 18 h 30. Arrêter (Ctrl+C) : au prochain `npm run dev:demo`, l'heure repart du 3 décembre.
6. `npm run dev` (hors démonstration) : aucun réglage d'heure sur l'Accueil.

## V0.9.1.0 — Déconnexion, « Apparence et identité », icône

Contrôles automatiques préalables : `npm run quality` (638 tests), `npm run test:browser` (56/56 sur la démonstration et le mode normal ; 70/70 en mode serveur, dont la déconnexion derrière Easy Auth simulé, la rubrique fusionnée et l'icône), comparaison des styles (voir ROADMAP.md).

Recette sur Azure, après le déploiement (`https://monptisejour.fr`) :
1. **Icône** : l'onglet affiche la maison verte dès le chargement de la page de connexion de l'application ; sur smartphone, « Ajouter à l'écran d'accueil » affiche la même icône, carrée et pleine.
2. **Logo** : dans « Apparence et identité », choisir un logo et enregistrer : l'onglet l'affiche ; « Rétablir le logo par défaut » puis enregistrer : la maison verte revient.
3. **Rubrique fusionnée** : Paramètres compte sept rubriques ; « Apparence et identité » réunit le nom de l'application, le nom de l'hébergement, le logo, les thèmes, les couleurs et l'aperçu ; un seul « Enregistrer ». L'ancienne adresse `/settings/branding` ouvre cette rubrique.
4. **Déconnexion** : « Se déconnecter » à droite de l'en-tête (icône seule sur smartphone). Avec une saisie non enregistrée, une confirmation s'affiche ; « Annuler » laisse sur la page. Sans saisie : page de déconnexion de Microsoft ; en revenant sur l'application, la connexion redemande le compte, le mot de passe et la MFA.
5. En développement (`npm run dev`) et en démonstration : aucun bouton « Se déconnecter ».

## V0.9.2.0 — Préparation de l’hébergement

Contrôles automatiques préalables : `npm run quality` (687 tests, couverture ≥ 90 % par fichier, concurrence entre deux processus sur Azurite), `npm run test:browser` (56/56 sur la démonstration et le mode normal ; 88/88 en mode serveur, dont 18 contrôles de la préparation), comparaison des styles (voir ROADMAP.md).

Recette locale (`npm run dev:demo` : checklist par défaut d’exemple activée, checklist en cours pour le séjour du 4 décembre ; puis `npm run dev` : installation vide), sur ordinateur et sur smartphone :
1. **Paramètres** : « Préparation de l’hébergement » figure dans le menu (huit rubriques, ordre alphabétique). Interrupteur d’activation ; checklist par défaut en cartes ; ajouter une catégorie, des tâches (Entrée ajoute et garde le champ ouvert), une tâche sans catégorie ; renommer ; réordonner par la poignée ⠿ (glisser à la souris ; sur smartphone, appui long puis glisser ; ou toucher la poignée pour « Monter », « Descendre », « Vers … ») ; supprimer une catégorie qui contient des tâches : trois choix. Rien n’est enregistré avant « Enregistrer » ; quitter avec des modifications : confirmation.
2. **Fiche de réservation** : section « Préparation de l’hébergement » après les options : état, « N tâches réalisées sur M », pourcentage, barre, « Accéder à la checklist ». Pour une réservation jamais ouverte, le total est celui de la checklist par défaut (rien n’est créé).
3. **Checklist** : à la première ouverture, copie de la checklist par défaut. Cocher et décocher (texte barré et atténué, compteurs et barre aussitôt à jour, pas de message de réussite) ; recharger la page : avancement retrouvé. Replier une catégorie ; « Masquer les tâches terminées » (compteurs inchangés, « Toutes les tâches sont terminées. » dans une catégorie terminée). « Ajouter une tâche » : formulaire intégré, catégorie « Tâches spécifiques » par défaut, « Ajouter » inactif tant que le libellé est vide. Menu ⋮ : modifier, changer de catégorie, monter, descendre, supprimer (confirmation). À 100 % : « L’hébergement est prêt ! ». Décocher une tâche : l’état redevient « Préparation en cours ».
4. **Indépendance** : ajouter une tâche à la checklist par défaut puis enregistrer : une checklist déjà ouverte ne change pas ; une réservation jamais ouverte la reçoit à l’ouverture.
5. **Deux appareils** : ouvrir la même checklist sur deux appareils, cocher des tâches différentes : aucune perte ; l’autre appareil voit les changements au retour sur l’onglet (ou sous 30 s).
6. **Réseau coupé** (mode avion pendant la checklist) : la case reste cochée, un bandeau signale que la modification n’est pas enregistrée ; au retour du réseau (ou « Réessayer »), elle est envoyée. Quitter la page avant : confirmation.
7. **Tableau de bord** : la carte « Prochain séjour » affiche l’état, le compteur, la barre et « Commencer » ou « Continuer la préparation » ; une fois prêt, « Hébergement prêt — N tâches réalisées sur N » cliquable. Pendant un séjour en cours, la carte n’affiche pas de préparation.
8. **Séjour terminé** : la checklist s’affiche en consultation seule ; sans checklist, « Aucune checklist n’a été créée pour ce séjour. ».
9. **Désactivation** : désactiver puis enregistrer : plus aucune section ni bloc ; réactiver : les checklists réapparaissent intactes.
10. **Impression** de la fiche et de l’Accueil : inchangée (la préparation n’y figure pas).
11. **Sauvegarde** : télécharger une sauvegarde du serveur : elle contient la checklist par défaut et les checklists ; l’importer : elles sont rétablies.

## V0.9.3.0 — Gestion des tâches de l’hébergement

Contrôles automatiques préalables : `npm run quality` (742 tests, couverture ≥ 90 % par fichier, concurrence entre deux processus sur Azurite), `npm run test:browser` (56/56 ; 118/118 en mode serveur, dont 22 contrôles des tâches), comparaison des styles (QUALITE.md).

Recette locale (`npm run dev:demo` : gestion des tâches activée, catégories et tâches fictives ; puis `npm run dev` : installation vide, gestion désactivée), sur ordinateur et sur smartphone :
1. **Activation** : sans activation, ni entrée « Tâches » ni carte au tableau de bord. Paramètres → « Gestion des tâches » (neuf rubriques, ordre alphabétique) : interrupteur, catégories (ajouter : Entrée garde le champ ouvert ; renommer ; réordonner par la poignée ⠿ : glisser à la souris, appui long sur smartphone, ou toucher la poignée pour « Monter » / « Descendre »). Rien n’est enregistré avant « Enregistrer ». L’entrée « Tâches » apparaît avant « Paramètres ».
2. **Badge du menu** : nombre de tâches à réaliser sur l’entrée « Tâches », rouge à chiffre blanc, après le libellé sur ordinateur, en bas à droite de l’icône sur smartphone ; présent sur toutes les pages, sélectionnée ou non ; absent à zéro ; ne bouge pas pendant un enregistrement ni après un échec ; indépendant des filtres de la page.
3. **Page Tâches** : à chaque entrée par le menu, « À réaliser », recherche vide, toutes les catégories. Compteurs « À réaliser » et « Terminées » ; cartes par catégorie dans l’ordre configuré, « Sans catégorie » en dernier ; replier une carte ; rechercher sans tenir compte des majuscules ni des accents (« decoration ») ; filtrer par catégorie ; états vides.
4. **Coche** : seule la case change l’état (un clic sur l’intitulé ne fait rien ; zone tactile confortable autour de la case sur smartphone). Dans « À réaliser », cocher : « Enregistrement… », puis la tâche disparaît ; compteurs, badge et tableau de bord changent ensemble. « Terminées » : texte barré ; décocher : la tâche revient dans « À réaliser » (aucune nouvelle tâche). Mode avion : la case revient à son état, un bandeau propose « Réessayer ».
5. **Création** : « Nouvelle tâche », intitulé seul, « Enregistrer » : retour à la liste « À réaliser », nouvelle tâche visible. Intitulé vide : « L’intitulé est obligatoire. ». Depuis le tableau de bord : retour au tableau de bord.
6. **Fiche** : le chevron ouvre la fiche ; modifier l’intitulé, la catégorie, la description (un lien https devient cliquable sous la description, nouvel onglet) ; « Tâche terminée » ; « Créée le … » (et « terminée le … ») ; « Annuler » n’enregistre rien ; quitter avec des modifications : confirmation ; retour à la liste avec ses filtres. « Supprimer » : confirmation, suppression définitive.
7. **Deux appareils** : cocher des tâches différentes sur deux appareils : aucune perte ; l’autre appareil (badge compris) se met à jour au retour sur l’onglet ou sous une minute. Modifier la même fiche sur les deux : le second est prévenu, sa saisie est conservée, « Afficher la version actuelle ».
8. **Catégorie supprimée** : supprimer une catégorie qui contient des tâches : confirmation, puis ses tâches sont dans « Sans catégorie » après « Enregistrer ».
9. **Tableau de bord** : carte « Tâches à réaliser » après « Prochains événements » : nombre, trois tâches les plus récentes avec leur catégorie, coche directe (la suivante prend la place), « Voir toutes », « Ajouter une tâche ». Impression de l’Accueil inchangée (la carte n’y figure pas).
10. **Désactivation** : désactiver puis enregistrer : entrée, badge et carte disparaissent ; réactiver : tâches intactes.
11. **Sauvegarde** : le résumé de l’analyse indique le nombre de tâches ; importer un ancien fichier (formats 1 à 8) : avertissement « … les N tâches actuelles seront supprimées par la restauration » avant confirmation.
12. **Préparation de l’hébergement** : inchangée (rubrique, fiche, checklist, tableau de bord).

