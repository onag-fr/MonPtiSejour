# ROADMAP.md — Plan de stabilisation et évolution

## Situation au 5 décembre 2026
Référence fonctionnelle V0.2.7.10. V0.2.8.0 validée (commits 3c22bcc et a350d93). V0.2.8.1 validée (commits 32b8d3d à 5e61851). V0.2.8.2 validée (commits 4c4b420 à b25eaf1). V0.2.8.3 validée (commits 94c062e à 93e33e0). V0.2.8.4 validée (commits fac3383 à fcab0ab). V0.2.8.5 validée (commits 6254ba2 à 802157e). V0.2.8.6 validée (commits fa4b04b à 37619bb) : stabilisation terminée et validée le 2026-12-06. Extension du périmètre décidée le 6 décembre 2026 : tarification et revenus (V0.2.9.x, REVENUE_SPECIFICATION.md) avant le backend 0.3.x. Dépôt Git créé. Aucun calendrier de livraison imposé. Un lot à la fois, sans nouvelles fonctionnalités ni refonte visuelle. Voir AGENTS.md et TECHNICAL_AUDIT.md.

| Version | Lot | Constats | Statut |
|---|---|---|---|
| 0.2.7.10 | Référence fonctionnelle | — | Validée fonctionnellement |
| 0.2.8.0 | Socle qualité | 07, 18, 19 | Validée le 2026-12-05 |
| 0.2.8.1 | Intégrité des données | 01, 03, 12, 13, 14, 16 | Validée le 2026-12-05 |
| 0.2.8.2 | Architecture applicative | 02, 08, 09, 10 | Validée le 2026-12-05 |
| 0.2.8.3 | Navigation | 11, 21 | Validée le 2026-12-06 |
| 0.2.8.4 | Qualité interface | 15, 17, 20, 22 | Validée le 2026-12-06 |
| 0.2.8.5 | Préparation usage réel | 04, 05, préparation 06 | Validée le 2026-12-06 |
| 0.2.8.6 | Validation technique finale | 23, 24, 25 | Validée le 2026-12-06 |
| 0.2.9.0 | Format de données 3, rubrique Tarification, moteur de calcul financier | — | Validée le 2026-12-07 |
| 0.2.9.1 | Tarification dans le formulaire, synthèse, instantané, taxe manuelle | — | Validée le 2026-12-07 |
| 0.2.9.2 | Détail financier, page de tarification, versements, statuts financiers | — | Validée le 2026-12-07 |
| 0.2.9.3 | Taxe de séjour calculée, commission HT/TVA/TTC, commission réelle TTC (format 6) | — | Validée le 2026-12-07 |
| 0.2.9.4 | Menu Revenus : filtres, graphiques, totaux, exports, impression, partage | — | Validée le 2026-12-07 |
| 0.2.9.5 | Harmonisation des filtres (listes déroulantes au Calendrier, aux Réservations et aux Revenus) | — | Validée le 2026-12-07 |
| 0.2.9.6 | Indicateurs et comparaison des plateformes, exports, impression, partage | — | Validée le 2026-12-07 |
| 0.2.9.7 | Recette, sécurité/confidentialité, non-régression, performances, validation | — | Réalisée le 2026-12-07, recette en attente |

## Évolution V0.2.9.x — Tarification et revenus
Spécification : REVENUE_SPECIFICATION.md ; décisions A1 à A13 : PROJECT.md. Découpage ajusté par rapport à la spécification : exports livrés avec chaque section (au lieu d'un lot dédié). Révision du 7 décembre 2026 (décision C8, REVENUE_SPECIFICATION.md section 12) : taxe de séjour calculée et commission TTC avancées en V0.2.9.3, avant le menu Revenus, pour que les indicateurs s'appuient sur le modèle définitif ; Revenus et indicateurs décalés en V0.2.9.4 et V0.2.9.5 ; l'ancien lot V0.2.9.5 (taxe automatique) est absorbé par V0.2.9.3.

Critères communs à chaque lot : `npm run quality` (couverture ≥ 90 % par fichier, dont le moteur financier) ; `npm run test:browser` étendu aux nouvelles pages, audit axe-core sans violation ; comparaison des styles prouvant l'absence de changement des écrans existants ; compatibilité des sauvegardes (formats 1 à 7) ; recette du propriétaire avant le lot suivant.

- **0.2.9.0** — Format de données 3 (types, migration non destructive, validation conservant les nouveaux champs, limites) ; rubrique Paramètres « Tarification » (tarifs par défaut, commission et collecteur de taxe par défaut dans la configuration des plateformes ; règles de calcul de la taxe reportées en V0.2.9.5, décision du 6 décembre 2026) ; moteur de calcul pur en centimes (nuits semaine/week-end, remises, commission, répartition mensuelle au centime près) ; test de conversion aller-retour vers des entités compatibles Table Storage. Critère : exemple 497 € / 74,55 € / 422,45 € et séjour du 29 décembre au 3 janvier (3 + 2 nuits) exacts.
- **0.2.9.1** — Section Tarification du formulaire (maquette soumise avant implémentation) : deux modes, montants calculés/saisis, comportement sur changement de dates ou de plateforme, synthèse du séjour, instantané, taxe manuelle.
- **0.2.9.2** — Détail financier, page `/reservations/:id/pricing`, versements multiples (remboursements négatifs), statuts financiers, avertissement de suppression si versements.
- **0.2.9.3** — Taxe de séjour calculée (règles par année, plafond par personne et par nuit, exonérés), commission HT/TVA/TTC (taux TTC informatif), commission réelle TTC prioritaire avec théorique conservé ; format de données 6. Critères : cas réels Airbnb (201,54 €) et Booking (3,91 € ; 251,51 €) exacts ; tests complémentaires de la section 12.6 de la spécification.
- **0.2.9.4** — Menu Revenus (navigation desktop/mobile vérifiée), filtres année/plateforme, modes activité/encaissements, barres sur 12 mois, répartition par plateforme, totaux toutes années (réalisé/futur) ; export CSV, impression et partage comme les autres sections, sans données personnelles inutiles. Graphiques SVG sans nouvelle dépendance, accessibles et imprimables. Commissions comptées TTC ; taxe de séjour jamais comptée dans les revenus.
- **0.2.9.5** — Harmonisation des filtres (demande du propriétaire, hors spécification) : listes déroulantes Plateforme et Statut, légende du calendrier.
- **0.2.9.6** — Indicateurs (prix moyen par nuit, revenu net par séjour, RevPAR, occupation, commissions, revenus futurs), carte « Taux d'occupation » de la Synthèse, onglet Comparaison des plateformes (tableau avec total, y compris plateformes désactivées avec historique), comparaison avec l'année précédente (années complètes, prévisions comprises, « — » si vide, décision V4) ; export, impression et partage.
- **0.2.9.7** — Recette fonctionnelle complète, confidentialité (CONFIDENTIALITE.md), non-régression, mesures de performance avec données financières, validation.

## Lot en cours : V0.2.9.7 — recette finale de la tarification et des revenus
- [x] Plan validé par le propriétaire le 2026-12-07 : version 0.2.9.7 dès le début du lot ; défauts mineurs corrigés dans le lot, lot séparé s'ils dépassent une simple correction.
- [x] Non-régression : restauration de bout en bout d'une sauvegarde de chaque format 1 à 7 (`compatibility.test.ts` : migration, validation, calculs, revenus, réexportation sans perte) ; comparaison des styles : seul le numéro de version change sur les 44 vues.
- [x] Sécurité : `npm audit` et `npm audit --omit=dev` : 0 ; protection contre les formules vérifiée pour les noms de plateformes des CSV de revenus (test ajouté) ; limites d'import des données financières déjà testées.
- [x] Confidentialité : CONFIDENTIALITE.md mis à jour (contenu réel des exports vérifié, versements masqués mais conservés, risques financiers) ; AUD-06 reste ouvert.
- [x] Performances : `npm run perf` au format 7 avec suivi des versements et onglets des revenus ; poste instable, mesures alternées avec la référence (QUALITE.md) ; à refaire sur un poste au repos.
- [x] `npm run quality` (315 tests), `npm run test:browser` (54/54) réussis.
- [x] Aucun défaut fonctionnel trouvé par les contrôles automatiques.
- [ ] Recette d'ensemble du propriétaire (RECETTE.md, section V0.2.9.7).
- [ ] Validation du lot et clôture de la phase V0.2.9.x par le propriétaire.

Points à confirmer hors code (décisions C2, C7 et C6) : assiette et taux de commission Booking, collecteur de la taxe Booking, assiette de commission des prestations complémentaires, règles de taxe de séjour 2027 à saisir chaque année.

## Lot terminé : V0.2.9.6 — indicateurs et comparaison des plateformes
- [x] Maquette et décisions I1 à I8 validées le 2026-12-07 (PROJECT.md).
- [x] cb7b51a — calculs purs (indicateurs de l'année, évolution vs année précédente, comparaison des plateformes) et exports.
- [x] 512f3b5 — cartes et rangée d'indicateurs avec évolutions, définitions, onglet Comparaison des plateformes.
- [x] `npm run quality` (302 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (53/53, axe-core sans violation), styles : seule la vue Synthèse des revenus change (42 vues identiques sur 44) ; `npm run perf` : Revenus 71 ms à 5 000 réservations, chargement 1,3 s (QUALITE.md).
- [x] Pendant la recette : réglage « Suivre les versements » demandé (décisions E1 à E3, PROJECT.md), ajouté au lot sans changer de version.
- [x] 0320954 — réglage désactivé par défaut, encaissements, statuts et versements masqués (données conservées) ; format de données 7 ; `npm run quality` (307 tests), `npm run test:browser` (54/54) ; styles : seules les vues détail, revenus et rubrique Tarification changent.
- [x] Recette navigateur réussie selon le propriétaire (indicateurs, comparaison des plateformes et réglage).
- [x] Lot validé par le propriétaire le 2026-12-07. V0.2.9.7 à démarrer sur accord.

## Lot terminé : V0.2.9.5 — harmonisation des filtres
- [x] Demande du propriétaire lors de la recette de V0.2.9.4 ; décisions H1 à H7 validées le 2026-12-07 (PROJECT.md), lot séparé : indicateurs décalés en V0.2.9.6, recette finale en V0.2.9.7.
- [x] 2c3300e — listes déroulantes Plateforme (commune) et Statut, légende du calendrier, filtres « Toutes » par défaut (corrige le masquage d'une plateforme ajoutée après le démarrage), ancien composant à cases supprimé.
- [x] `npm run quality` (291 tests), `npm run test:browser` (52/52, axe-core sans violation sur 17 pages) ; styles : seules les vues Calendrier (écran et impression) et Réservations changent, 36 vues identiques sur 44.
- [x] Recette navigateur réussie selon le propriétaire.
- [x] Lot validé par le propriétaire le 2026-12-07.

## Lot terminé : V0.2.9.4
- [x] Maquette et décisions R1 à R10 validées ; direction visuelle du propriétaire adaptée, décisions V1 à V7, option (a) : V0.2.9.4 puis V0.2.9.5 (2026-12-07, PROJECT.md).
- [x] 94867c5 — calculs purs (`revenue.ts`) et exports (`revenueExport.ts`), répartition nuit par nuit ; CSV : nombres négatifs non préfixés.
- [x] 74b0da6 — menu Revenus, onglets et adresses, filtres conservés, cartes, barres mensuelles, anneau, tableau mensuel, total toutes années, évolution annuelle, exports par section.
- [x] `npm run quality` (291 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (51/51, axe-core sans violation sur 17 pages), `npm run perf` (Revenus : 65 ms à 5 000 réservations ; voir QUALITE.md), styles identiques hors navigation sur les 40 vues existantes ; vues Revenus ajoutées à la capture des styles.
- [x] Recette navigateur réussie selon le propriétaire (« tout fonctionne bien »).
- [x] Lot validé par le propriétaire le 2026-12-07. Demande d'harmonisation des filtres (listes déroulantes au Calendrier et aux Réservations) analysée avant implémentation.

## Lot terminé : V0.2.9.3
- [x] Complément du propriétaire (réservations réelles Airbnb et Booking) analysé ; décisions C1 à C8 et précisions validées le 2026-12-07 (PROJECT.md, REVENUE_SPECIFICATION.md section 12) ; implémentation autorisée avant la recette de V0.2.9.2.
- [x] 3ec4b40 — moteur : commission HT/TVA/TTC, commission réelle TTC, taxe de séjour calculée exacte (BigInt), règles par année, exonérés ; format de données 6 ; Table Storage (règles en JSON) ; CSV du détail.
- [x] 056cc45 — interface : règles annuelles et taux TTC dans Paramètres → Tarification, taxe calculée et exonérés, commission réelle TTC et écart.
- [x] `npm run quality` (274 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (49/49, axe-core sans violation) ; styles : seuls le formulaire et la rubrique Tarification changent.
- [x] Recette navigateur réussie selon le propriétaire (RECETTE.md, sections V0.2.9.2 et V0.2.9.3) ; CSV du détail : colonnes HT et TVA vides lorsque la commission réelle TTC est saisie, comportement attendu (C3), colonnes supplémentaires non souhaitées.
- [x] Lots V0.2.9.2 et V0.2.9.3 validés par le propriétaire le 2026-12-07 ; maquette de V0.2.9.4 soumise avant implémentation.

## Lot terminé : V0.2.9.2
- [x] Maquette et décisions B1 à B8 validées par le propriétaire (2026-12-07, PROJECT.md).
- [x] 3483da4 — versements, statut financier (`paymentSummary`), montant réel de la TVA sur commission, format de données 5, entités de versement Table Storage.
- [x] 1602851 — page `/reservations/:id/pricing`, saisie des versements, détail en lecture seule (imprimé), avertissement de suppression.
- [x] ca5a69b — montants financiers dans le CSV du détail, exclus du partage.
- [x] `npm run quality` (253 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (47/47, axe-core sans violation sur 14 pages, la page dédiée et le détail tarifé) ; styles : seules les vues du détail et du formulaire changent.
- [x] Recette navigateur réussie selon le propriétaire (avec celle de V0.2.9.3).
- [x] Lot validé par le propriétaire le 2026-12-07.

## Lot terminé : V0.2.9.1
- [x] Maquette de la section Tarification validée par le propriétaire (2026-12-07), avec mode « Non renseignée », pré-remplissage des séjours passés avec mention, taux affichés sans zéros superflus.
- [x] 816bbc9 — règles du formulaire (`pricingForm.ts` : pré-remplissage, changements de dates ou de plateforme, réapplication des tarifs) et affichage des taux propres à chaque plateforme.
- [x] a00c8c6 — section Tarification du formulaire (`PricingPanel`) : trois modes, valeurs calculées ou saisies, synthèse, taxe manuelle, saisie invalide bloquante.
- [x] `npm run quality` (230 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (41/41, axe-core sans violation sur 14 pages) ; comparaison des styles : seules les 4 vues du formulaire changent, 36 vues identiques.
- [x] Première recette du propriétaire (2026-12-07) : trois remarques, recommandations validées (décision A14 dans PROJECT.md).
- [x] Corrections : TVA sur la commission (format de données 4, migration non destructive, taux par plateforme, arrondi au centime) ; section Tarification en lecture seule dans le détail ; logo du bandeau vers l'Accueil. `npm run quality` (239 tests), `npm run test:browser` (43/43).
- [x] Nouvelle recette navigateur réussie selon le propriétaire (RECETTE.md, section V0.2.9.1).
- [x] Lot validé par le propriétaire le 2026-12-07.

## Lot terminé : V0.2.9.0
- [x] 3f6f0b8 — documents de référence (périmètre, décisions A1 à A13, découpage V0.2.9.x).
- [x] 8d024e6 — moteur financier pur en centimes (`money.ts`, `finance.ts`) : exemple 497 € / 74,55 € / 422,45 € et séjour du 29 décembre au 3 janvier (3 + 2 nuits) exacts, répartition mensuelle sans perte de centime.
- [x] dde85e1 — format de données 3 (migration non destructive, validation conservant la tarification, limites) et modèle Azure Table Storage testé (`tableStorageModel.ts`) ; constat : logo → Blob Storage.
- [x] e8cb956 — rubrique « Tarification » (tarifs, commission et collecteur de taxe par plateforme ; règles de calcul de la taxe en V0.2.9.5).
- [x] `npm run quality` (221 tests, couverture ≥ 90 % par fichier), `npm run test:browser` (38/38, axe-core sans violation sur 14 pages) ; écrans existants inchangés (comparaison des styles).
- [x] Recette navigateur réussie selon le propriétaire.
- [x] Lot validé par le propriétaire le 2026-12-07 ; maquette de la section Tarification du formulaire soumise avant V0.2.9.1.

## Lot terminé : V0.2.8.6
- [x] Constats confirmés : 100 assertions historiques hors Vitest justifiant un repli global ; pas de couverture mesurée ni de test des parcours paramètres, restauration, suppression, deux onglets ; situation actuelle quadratique (166 ms à 5 000 réservations) ; aucune mesure navigateur.
- [x] Décisions du propriétaire : migration puis suppression des scripts et du repli global ; @vitest/coverage-v8 (90 % par fichier) ; tests navigateur maison plutôt que jsdom/React Testing Library ; axe-core avec exception documentée ; optimisation de la seule situation actuelle ; version 0.2.8.6.
- [x] fa4b04b — 100 assertions migrées fidèlement (`src/historical/`, nombre d'appels assert identique par fichier), scripts et repli global supprimés.
- [x] 8f2818d — couverture ≥ 90 % par fichier ; axe-core sur 13 pages (4 défauts corrigés : libellés de l'horloge de démonstration, contraste des jours hors du mois, nom accessible des bandes, niveaux de titres du formulaire) ; parcours paramètres, plateformes, suppression, restauration, deux onglets.
- [x] aabb3e1 — `npm run perf` ; situation actuelle 166 ms → 4,2 ms (équivalence vérifiée sur 6 000 cas) ; mesures navigateur documentées.
- [x] `npm ci` depuis le lockfile, `npm run quality`, `npm run test:browser` (37/37), `npm audit` : réussis.
- [x] Recette navigateur desktop/mobile réussie selon le propriétaire.
- [x] Lot et sortie de stabilisation validés par le propriétaire le 2026-12-06.

## Lot terminé : V0.2.8.5
- [x] Constats confirmés : horloge figée au 3 décembre 2026 18:30, durées calculées dans le fuseau de l'appareil ; 5 réservations fictives chargées sur une installation vide et à la réinitialisation ; données personnelles en clair (stockage, copies, sauvegardes, exports), sans authentification ni conservation limitée.
- [x] Décisions du propriétaire : démonstration choisie au lancement ; fuseau Europe/Paris fixé dans le code ; paramètres initiaux conservés pour une installation vide ; mention dans la rubrique Sauvegarde ; version 0.2.8.5.
- [x] 6254ba2 — horloge et fuseau de l'hébergement, durées réelles aux changements d'heure (AUD-04).
- [x] d4af6d3 — modes normal et démonstration, installation vide, stockage de démonstration distinct (AUD-04, AUD-05).
- [x] 7ba04fb, 3df695a — CONFIDENTIALITE.md et mention dans la rubrique Sauvegarde (préparation AUD-06). Incident : 7ba04fb publié alors que `format:check` échouait (code de sortie mal vérifié) ; corrigé par 3df695a (mise en forme seule).
- [x] `npm run quality` et `npm run test:browser` réussis ; état final : 100 assertions historiques, 116 tests Vitest, 31 contrôles navigateur (builds normal et démonstration).
- [x] Recette navigateur desktop/mobile réussie selon le propriétaire. Décisions de confidentialité enregistrées (CONFIDENTIALITE.md, section 6) : conservation 24 mois puis anonymisation, notes sans restriction, Azure France Central ; accès aux données à décider.
- [x] Lot validé par le propriétaire le 2026-12-06.

## Lot terminé : V0.2.8.4
- [x] Constats confirmés : « gîte » ×9, « lit bébé », « deux nuits minimum » écrits en dur, code de plateformes propre au gîte ; CSV et impression du détail toujours avec référence et notes ; CSS de 2 304 lignes, 17 classes mortes, 40 sélecteurs dupliqués ; contraste Airbnb 3,05:1 et Terracotta 3,94:1, sélecteur de dates sans flèches.
- [x] Décisions du propriétaire : « l'hébergement » ; Terracotta ajusté et avertissement de contraste. Après essai : référence et notes toujours incluses dans les exports (case retirée), texte blanc sur toutes les bandes du calendrier (contraste Airbnb 3,05:1 accepté) ; CSS complet (code mort, doublons, découpage) ; tests navigateur ajoutés au dépôt ; version 0.2.8.4.
- [x] fac3383 — tests navigateur sans dépendance (`npm run test:browser`, `styles:capture`, `styles:compare`).
- [x] 4d2c847 — textes génériques et durée minimale dynamique (AUD-15).
- [x] 86ac19b — confidentialité homogène des exports (AUD-17).
- [x] 35aef41 — contrastes et sélecteur de dates au clavier (AUD-22).
- [x] f9c911e — CSS nettoyé et découpé en 24 fichiers, rendu identique sur 38 vues (AUD-20).
- [x] `npm run quality` et `npm run test:browser` réussis à chaque commit ; état final après les décisions du propriétaire : 100 assertions historiques, 110 tests Vitest, 27 contrôles navigateur.
- [x] Décisions du propriétaire après essai : référence et notes toujours incluses dans les exports (case retirée) ; texte blanc sur toutes les bandes du calendrier ; fonction de couleur de texte automatique retirée ; test navigateur adapté (27 contrôles) ; nettoyage du profil temporaire du navigateur fiabilisé.
- [x] Recette navigateur desktop/mobile réussie selon le propriétaire, après ses deux décisions (fcab0ab).
- [x] Lot validé par le propriétaire le 2026-12-06.

## Lot terminé : V0.2.8.3
- [x] Constats confirmés : React Router déclaré mais inutilisé, navigation par état (Précédent quitte l'application, pas de lien direct, rechargement vers l'Accueil) ; paramètres non protégés lors d'un changement de page ou d'une fermeture, Précédent jamais intercepté.
- [x] Décisions du propriétaire : adresses propres (réécriture vers index.html côté hébergement), **adresses en anglais** comme proposé par la section 0.2.8.3 ci-dessous, adresse inconnue redirigée vers l'Accueil, filtres conservés en mémoire (pas dans l'adresse), version 0.2.8.3.
- [x] 94c062e — routeur de données, adresses, retour contextuel et protection commune `useUnsavedChangesGuard` (AUD-11, AUD-21). Adresses et protection livrées ensemble pour ne jamais retirer la protection existante du formulaire.
- [x] Rendu HTML des 15 adresses identique aux écrans précédents ; adresses profondes servies par `vite preview`.
- [x] `npm run quality` réussi ; état final : 100 assertions historiques, 98 tests Vitest, build.
- [x] Anomalie bloquante signalée en recette (2026-12-06) : « destroy is not a function » à chaque clic. Cause : effet `useEffect(() => window.scrollTo(0, 0))` renvoyant la Promise de `scrollTo` (navigateurs récents), appelée par React comme nettoyage. Correction : effets à corps entre accolades et règle ESLint dédiée. Reproduite puis vérifiée par un test de fumée Chrome headless (21 contrôles, aucune erreur JavaScript), conservé hors dépôt.
- [x] Recette navigateur desktop/mobile réussie selon le propriétaire après correction du plantage ; exemples d’adresses inconnues passés en anglais (`/unknown`, 93e33e0).
- [x] Lot validé par le propriétaire le 2026-12-06.

## Lot terminé : V0.2.8.2
- [x] Constats confirmés : écriture de la liste complète depuis un onglet obsolète (perte de données), `main.tsx` 535 lignes et `SettingsPage.tsx` 486 lignes, variable globale `settings` lue par 9 fichiers en parallèle de l'état React, accès au stockage sans interface.
- [x] Décisions du propriétaire : paramètres obligatoires pour TypeScript avec repli global réservé aux scripts historiques ; mise à jour automatique sans saisie en cours, sinon bandeau et refus à l'enregistrement ; conflit sur l'ensemble des données ; nouveaux dossiers sans déplacer les modules existants ; version 0.2.8.2.
- [x] 4c4b420 — interface Repository et dépôt LocalStorage (AUD-10).
- [x] ebc5f81 — révision, refus des écritures obsolètes, synchronisation entre onglets (AUD-02).
- [x] 484fdaf — contexte React et paramètres explicites, règle ESLint (AUD-09).
- [x] dd4a167 — découpage en pages, hook de données et rubriques (AUD-08) ; rendu HTML des 14 vues identique avant/après.
- [x] `npm run quality` réussi à chaque commit ; état final : 100 assertions historiques, 93 tests Vitest, build.
- [x] Recette navigateur complète et scénarios deux onglets réussis selon le propriétaire (RECETTE.md, section V0.2.8.2).
- [x] Lot validé par le propriétaire le 2026-12-05.

## Lot terminé : V0.2.8.1
- [x] Constats reproduits sur le code : 6 imports incohérents acceptés, exceptions sur éléments null, blocage des modifications historiques, absence de récupération, schemaVersion 1 figé, identifiants `Date.now()`, textes et collections sans limite. Défaut supplémentaire : `crypto.randomUUID` absent en HTTP local (smartphone).
- [x] Décisions du propriétaire : conversion déterministe des identifiants numériques en texte, UUID pour les nouveaux ; invariants techniques bloquants, règles métier en avertissement (y compris nom vide et absence d'adulte) ; limites proposées ; version 0.2.8.1.
- [x] 32b8d3d — générateur d'identifiants compatible HTTP non sécurisé.
- [x] 6cbfa98 — migrations de format 0 → 1 → 2 et identifiants textuels (AUD-12, AUD-13).
- [x] 84c3639 — validation sans exception, avertissements métier, nettoyage, limites et `maxLength` (AUD-01, AUD-16).
- [x] cd5d7e0 — modification des réservations existantes (AUD-14).
- [x] d6bbf74 — écran de récupération (AUD-03).
- [x] `npm run quality` réussi à chaque commit ; état final : 100 assertions historiques, 80 tests Vitest, build.
- [x] Recette navigateur desktop/mobile réussie selon le propriétaire (RECETTE.md, section V0.2.8.1), dont smartphone en HTTP local et écran de récupération.
- [x] Lot validé par le propriétaire le 2026-12-05.

## Lot terminé : V0.2.8.0
- [x] Configuration Prettier, ESLint et scripts qualité ajoutés dans l'archive.
- [x] Versions Node/npm déclarées et documentation qualité ajoutée.
- [x] `npm install` réussi sur le poste du propriétaire (219 paquets ajoutés).
- [x] `package-lock.json` présent et versionné depuis le premier commit (cbefeb2) ; `npm ci` cohérent.
- [x] `npm audit` : 7 vulnérabilités modérées, toutes en développement, via `minimatch` ← `@typescript-eslint/*` ≤ 8.72.2. `npm audit --omit=dev` : 0.
- [x] ESLint : toute la série 9.x est non supportée. Migration testée puis appliquée : eslint 10.16.0, @eslint/js 10.0.1, typescript-eslint 8.74.0, eslint-plugin-react-hooks 7.1.1 ; configuration inchangée.
- [x] Corrections ciblées : import inutilisé `renameSync` (scripts/test-domain.cjs), `.gitattributes` LF ; `npm run format` appliqué sur 32 fichiers.
- [x] `npm ci`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run check`, `npm run quality` réussis ; `npm audit` : 0 vulnérabilité. Bundle comparé avant/après formatage : aucune différence de logique (voir QUALITE.md).
- [x] Recette navigateur par le propriétaire : fonctionnement conforme, restauration vérifiée ; textes de restauration précisés.
- [x] Commits par le propriétaire : 3c22bcc (outillage, `.gitattributes`, documentation) et a350d93 (formatage Prettier, import inutilisé, textes de restauration), poussés sur origin/main. Lot validé par le propriétaire.

## Lots suivants et critères spécifiques
### 0.2.8.1 — Intégrité
Validation des sauvegardes et limites, récupération, migrations et UUID. Tester les anciennes sauvegardes, données invalides, doublons, références et réservations historiques. Aucune perte de données.
### 0.2.8.2 — Architecture
Découpage progressif des pages et composants, paramètres explicites, Repository local, contrôle de concurrence. Architecture cible indicative : app/, pages/, components/, features/, domain/, repositories/, infrastructure/, hooks/, utils/, styles/, tests/. Ne pas multiplier les abstractions sans besoin. Tester deux onglets et les conflits.
### 0.2.8.3 — Navigation
React Router et protection générique des formulaires. Routes proposées : /, /calendar, /reservations, /reservations/new, /reservations/:id, /reservations/:id/edit, /settings et sous-routes. Tester liens directs, historique, retour, filtres et modifications non enregistrées.
### 0.2.8.4 — Interface
CSS organisé sans refonte, nettoyage des styles inutilisés, textes génériques, contrastes et accessibilité, confidentialité des exports. Recette desktop/mobile et clavier.
### 0.2.8.5 — Usage réel
Horloge réelle et simulée isolées, fuseau explicite, installation vide, exigences de confidentialité. Ne pas assimiler ce lot à une autorisation de mise en production avec données réelles.
### 0.2.8.6 — Validation
Consolider tests unitaires dans Vitest, tests composants/intégration et E2E. React Testing Library, jsdom, Playwright, axe-core et Zod sont des propositions à évaluer, pas des dépendances obligatoires déjà approuvées. Mesurer performances avant optimisation. Objectif proposé : 90 % de couverture des modules métier/validation, pas un objectif global artificiel.

## Critères de sortie de la stabilisation
Bilan au 6 décembre 2026 (V0.2.8.6) :
- [x] Build TypeScript/Vite, ESLint et Prettier conformes : `npm run quality` réussi.
- [x] Installation reproductible (`npm ci` depuis le lockfile) et 0 vulnérabilité (`npm audit`, dont production). Risques restants documentés ci-dessous et dans TECHNICAL_AUDIT.md.
- [x] Tests de non-régression réussis : 192 tests Vitest, dont les 100 assertions historiques migrées à l'identique ; 37 contrôles navigateur.
- [x] Sauvegardes, migrations, récupération et conflits locaux testés (Vitest et navigateur, dont un conflit réel entre deux onglets).
- [x] Règles métier indépendantes de React et de LocalStorage (paramètres explicites, aucun état global) ; Repository opérationnel.
- [x] Navigation et formulaires protégés ; recettes desktop/mobile, clavier, thèmes et calendrier validées lot par lot (V0.2.8.3 et V0.2.8.4), à confirmer pour V0.2.8.6.
- [x] Documentation à jour, pas de régression significative, validation propriétaire de V0.2.8.6 et de la sortie de stabilisation (2026-12-06).

Risques et limites restants, acceptés ou reportés : AUD-06 (données en clair, sans authentification) jusqu'au backend ; contraste du texte des bandes Airbnb (3,05:1) accepté ; rendu de milliers de lignes (Accueil et liste à 5 000 réservations ≈ 1,5 s, décision d'interface à prendre si le volume le justifie ; ≈ 50 ms à 100 réservations) ; fenêtre de course de quelques millisecondes entre onglets (contrôle définitif au backend) ; zones tactiles du calendrier entre 24 et 44 px ; avertissement de build React Router ; décision restante sur les personnes ayant accès aux données.

## Après stabilisation (versions indicatives)
| Version | Phase |
|---|---|
| 0.3.x | Architecture et développement backend Azure : choix services, API, identité, autorisation, persistance, isolation et confidentialité |
| 0.4.x | Intégration frontend/backend, migration et synchronisation multi-appareils |
| 0.9.x | Préproduction, recette, sécurité, supervision, sauvegarde/restauration |
| 1.0.0 | Première production, déploiement manuel et validation |
| Après 1.0 | Retour d'expérience aux Chambres des Secrets ; nouvelles fonctionnalités et commercialisation éventuelle à décider |

## Journal de suivi
| Date | Événement | Résultat / suite |
|---|---|---|
| 2026-12-05 | Gel fonctionnel et audit acceptés | 25 constats, sept lots de stabilisation |
| 2026-12-05 | Livraison 0.2.8.0 et installation locale | 7 vulnérabilités modérées, ESLint obsolète ; contrôles restants |
| 2026-12-05 | Dépôt Git créé, transfert documentaire vers Codex | Reprendre le lot courant, ne pas commencer le suivant |
| 2026-12-05 | Finalisation technique 0.2.8.0 | ESLint 10, 0 vulnérabilité, Prettier appliqué, lint/typecheck/100 assertions/6 Vitest/build réussis ; recette navigateur et validation propriétaire en attente |
| 2026-12-05 | Recette restauration | Restauration conforme ; téléchargement automatique de la sauvegarde de sécurité non expliqué : textes de la rubrique et du message de confirmation précisés (correction mineure validée par le propriétaire). Réservation obsolète constatée probablement via un second onglet (AUD-02, 0.2.8.2) |
| 2026-12-05 | Validation 0.2.8.0 | Commits 3c22bcc et a350d93 poussés (historique distant réécrit avec `--force-with-lease`, contenu identique au commit unique a60aa28 remplacé). AUD-07, 18, 19 clos. V0.2.8.1 à démarrer sur accord |
| 2026-12-05 | Réalisation 0.2.8.1 | Six commits poussés, version 0.2.8.1. 100 assertions historiques, 80 tests Vitest, build réussis. Recette navigateur et validation propriétaire en attente |
| 2026-12-05 | Validation 0.2.8.1 | Recette navigateur conforme selon le propriétaire. AUD-01, 03, 12, 13, 14, 16 clos. V0.2.8.2 à démarrer sur accord |
| 2026-12-05 | Réalisation 0.2.8.2 | Cinq commits poussés, version 0.2.8.2. 100 assertions historiques, 93 tests Vitest, build réussis. Recette navigateur et validation propriétaire en attente |
| 2026-12-05 | Validation 0.2.8.2 | Recette navigateur et scénarios deux onglets conformes selon le propriétaire. AUD-02, 08, 09, 10 clos. V0.2.8.3 à démarrer sur accord |
| 2026-12-05 | Réalisation 0.2.8.3 | Deux commits poussés, version 0.2.8.3. 100 assertions historiques, 98 tests Vitest, build réussis. Recette navigateur et validation propriétaire en attente |
| 2026-12-06 | Recette et validation 0.2.8.3 | Plantage « destroy is not a function » corrigé (c0fa607) et vérifié par test Chrome headless ; recette conforme selon le propriétaire. AUD-11, 21 clos. V0.2.8.4 à démarrer sur accord |
| 2026-12-06 | Réalisation 0.2.8.4 | Six commits poussés, version 0.2.8.4. 100 assertions historiques, 111 tests Vitest, 28 contrôles navigateur, build réussis. Recette et validation propriétaire en attente |
| 2026-12-06 | Validation 0.2.8.4 | Décisions du propriétaire appliquées (fcab0ab) ; recette conforme. AUD-15, 17, 20, 22 clos. V0.2.8.5 lancé |
| 2026-12-06 | Réalisation 0.2.8.5 | Cinq commits poussés, version 0.2.8.5. 100 assertions historiques, 116 tests Vitest, 31 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-06 | Validation 0.2.8.5 | Recette conforme selon le propriétaire ; décisions de confidentialité enregistrées. AUD-04, 05 clos ; AUD-06 préparé, ouvert jusqu’au backend. V0.2.8.6 à démarrer sur accord |
| 2026-12-06 | Réalisation 0.2.8.6 | Quatre commits poussés, version 0.2.8.6. 192 tests Vitest (dont 100 historiques), couverture ≥ 90 % par fichier, 37 contrôles navigateur, axe-core sans violation, 0 vulnérabilité. Incident : `npm ci` interrompu (EPERM) par le serveur de développement en cours, relancé après son arrêt ; précaution ajoutée dans QUALITE.md. Recette et validation propriétaire en attente |
| 2026-12-06 | Validation 0.2.8.6 et sortie de stabilisation | Recette conforme selon le propriétaire. AUD-23, 24, 25 clos ; 24 constats clos sur 25, AUD-06 ouvert jusqu’au backend. Phase 0.3.x non démarrée : nouvelles instructions attendues |
| 2026-12-06 | Extension du périmètre : tarification et revenus | REVENUE_SPECIFICATION.md analysée ; décisions A1 à A13 validées (A8 : pas de statut annulée) ; découpage V0.2.9.0 à V0.2.9.6 validé ; documents de référence mis à jour avant V0.2.9.0 |
| 2026-12-06 | Réalisation 0.2.9.0 | Quatre commits poussés, version 0.2.9.0. 221 tests, 38 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-07 | Validation 0.2.9.0 | Recette conforme selon le propriétaire. Maquette V0.2.9.1 soumise avant implémentation |
| 2026-12-07 | Réalisation 0.2.9.1 | Maquette validée ; trois commits poussés, version 0.2.9.1. 230 tests, 41 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-07 | Recette 0.2.9.1 | Remarques : TVA sur commission, tarification dans le détail, logo vers l'Accueil ; recommandations validées (A14) et corrigées (format de données 4). 239 tests, 43 contrôles navigateur. Nouvelle recette en attente |
| 2026-12-07 | Validation 0.2.9.1 | Recette conforme selon le propriétaire. V0.2.9.2 à démarrer sur accord |
| 2026-12-07 | Réalisation 0.2.9.2 | Décisions B1 à B8 validées ; quatre commits poussés, version 0.2.9.2. 253 tests, 47 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-07 | Complément réservations réelles | Décisions C1 à C8 validées, découpage révisé (taxe calculée en V0.2.9.3, Revenus en V0.2.9.4) ; implémentation de V0.2.9.3 autorisée avant la recette de V0.2.9.2 |
| 2026-12-07 | Réalisation 0.2.9.3 | Trois commits poussés, version 0.2.9.3, format de données 6. 274 tests, 49 contrôles navigateur. Recettes V0.2.9.2 et V0.2.9.3 en attente |
| 2026-12-07 | Validation 0.2.9.2 et 0.2.9.3 | Recettes conformes selon le propriétaire. Maquette V0.2.9.4 (menu Revenus) soumise avant implémentation |
| 2026-12-07 | Réalisation 0.2.9.4 | Décisions R1 à R10 et V1 à V7 (option a) ; trois commits poussés, version 0.2.9.4. 291 tests, 51 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-07 | Validation 0.2.9.4 | Recette conforme selon le propriétaire. Demande : filtres en listes déroulantes au Calendrier et aux Réservations, comme dans Revenus ; proposition soumise |
| 2026-12-07 | Réalisation 0.2.9.5 | Décisions H1 à H7 ; lot séparé (indicateurs en V0.2.9.6, recette finale en V0.2.9.7) ; deux commits poussés, version 0.2.9.5. 291 tests, 52 contrôles navigateur. Recette et validation propriétaire en attente |
| 2026-12-07 | Validation 0.2.9.5 | Recette conforme selon le propriétaire. V0.2.9.6 (indicateurs) à démarrer sur accord, maquette soumise avant implémentation |
| 2026-12-07 | Réalisation 0.2.9.6 | Décisions I1 à I8 ; trois commits poussés, version 0.2.9.6. 302 tests, 53 contrôles navigateur ; performances revenues au niveau de V0.2.8.6 (écart de V0.2.9.4 dû à l’environnement de mesure). Recette et validation propriétaire en attente |
| 2026-12-07 | Suivi des versements facultatif | Question du propriétaire sur les versements ; réglage « Suivre les versements » (E1 à E3), désactivé par défaut, format de données 7, ajouté à V0.2.9.6. 307 tests, 54 contrôles navigateur |
| 2026-12-07 | Validation 0.2.9.6 | Recette conforme selon le propriétaire (« tout semble bon »). V0.2.9.7 (recette finale) à démarrer sur accord |
| 2026-12-07 | Réalisation 0.2.9.7 | Plan accepté ; version 0.2.9.7. Restauration des formats 1 à 7 et sécurité des CSV testées, confidentialité revue, performances mesurées (poste instable). 315 tests, 54 contrôles navigateur, 0 vulnérabilité. Recette et validation propriétaire en attente |

À chaque lot : consigner commit, version, commandes et résultats réels, écarts, risques et décision de validation. Commits et push en avance rapide autorisés après contrôles réussis (voir CLAUDE.md) ; aucun tag, incrément de version ni push forcé sans accord du propriétaire.
