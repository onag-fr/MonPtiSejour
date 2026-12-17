# PROJECT.md — MonPtiSéjour

## Contexte et objectif
Anciennement LCDS Host Manager, MonPtiSéjour est né du besoin des deux propriétaires des Chambres des Secrets, à Bouconville-Vauclair, de centraliser les réservations Airbnb, Booking.com et directes. Google Agenda était la solution transitoire. L'objectif est un assistant opérationnel simple, rapide et confortable sur ordinateur et smartphone, puis partagé entre les propriétaires grâce à un backend Azure. Une commercialisation éventuelle sera étudiée après retour d'expérience, sans engagement actuel.

## État au 6 décembre 2026
- V0.2.7.10 : référence fonctionnelle validée, fin des ajouts métier.
- V0.2.8.0 : socle qualité validé (ESLint 10, Prettier, lockfile, 0 vulnérabilité npm).
- V0.2.8.1 : intégrité des données (validation, migrations, identifiants, récupération) validée.
- V0.2.8.2 : architecture applicative (dépôt de données, conflits entre onglets, paramètres explicites, découpage en pages) validée.
- V0.2.8.3 : navigation par adresses et protection des modifications non enregistrées validée.
- V0.2.8.4 : qualité de l’interface (textes génériques, confidentialité des exports, contrastes et clavier, CSS organisé) validée.
- V0.2.8.5 : préparation de l’usage réel (horloge réelle et fuseau, installation vide, mode démonstration, exigences de confidentialité) validée.
- V0.2.8.6 : validation technique finale (tests migrés et couverture, parcours de bout en bout, accessibilité automatique, performances) validée ; stabilisation terminée (phase 0.3.x non démarrée).
- Extension du périmètre décidée le 6 décembre 2026 : tarification, revenus et encaissements (V0.2.9.x, voir REVENUE_SPECIFICATION.md et la section dédiée ci-dessous), avant le backend.
- V0.2.9.0 : fondations financières (format de données 3, moteur de calcul en centimes, rubrique « Tarification », modèle compatible Azure Table Storage) validée le 7 décembre 2026.
- V0.2.9.1 : section Tarification du formulaire de réservation (deux modes, montants calculés ou saisis, synthèse du séjour, instantané, taxe manuelle) réalisée le 7 décembre 2026 ; corrections après recette (TVA sur commission et format de données 4, tarification dans le détail, logo vers l'Accueil) ; validée le 7 décembre 2026.
- V0.2.9.2 : versements et statuts financiers (format de données 5), page « Tarification et versements », détail financier, montants dans le CSV du détail, avertissement de suppression ; validée le 7 décembre 2026.
- V0.2.9.3 : taxe de séjour calculée (règles par année, exonérés), commission HT/TVA/TTC et commission réelle TTC (format de données 6), après analyse de deux réservations réelles ; validée le 7 décembre 2026.
- V0.2.9.4 : menu Revenus (synthèse, détail des revenus, filtres, graphiques, totaux toutes années, exports) ; validée le 7 décembre 2026.
- V0.2.9.5 : harmonisation des filtres (listes déroulantes Plateforme et Statut, légende du calendrier), demandée lors de la recette de V0.2.9.4 ; validée le 7 décembre 2026.
- V0.2.9.6 : indicateurs de performance (prix moyen par nuit, revenu net par séjour, RevPAR, taux d’occupation, revenus futurs, évolution vs année précédente) et comparaison des plateformes ; suivi des versements facultatif (réglage, format de données 7) ; validée le 7 décembre 2026.
- V0.2.9.7 : recette finale de la tarification et des revenus (restauration des formats 1 à 7, sécurité des exports, confidentialité, performances) ; réalisée le 7 décembre 2026, validée le 14 décembre 2026 : phase V0.2.9.x close.
- V0.3.0.0 (14 décembre 2026) : architecture cible du backend reçue (`docs/`), analysée (`docs/analysis/ANALYSE_0.3.0.md`) et arbitrée (voir « Décisions du propriétaire (14 décembre 2026, architecture backend) ») ; consolidation documentaire validée par le propriétaire le 14 décembre 2026. Démarrage de V0.3.1.0 (npm Workspaces) autorisé le 14 décembre 2026.
- V0.3.1.0 (14 décembre 2026) : restructuration en npm Workspaces (`frontend`, `shared`, `backend` vide), pureté de `shared` imposée, manifeste de version ; aucun changement fonctionnel (bundle identique hors numéro de version) ; validée le 14 décembre 2026.
- V0.3.2.0 (14 décembre 2026) : fondations du backend Express (configuration, identité Easy Auth et liste autorisée, erreurs RFC 9457, Helmet et CSRF, journaux JSON, `/api/v1/health` et `/api/v1/me`, frontend servi par Express, OpenAPI), sans persistance métier ; paquet ZIP minimal pour le POC ; validée le 14 décembre 2026. Le frontend n'utilise pas encore l'API (V0.4.x).
- V0.3.2.x (14 et 15 décembre 2026) : POC Azure dans un abonnement de bac à sable (App Service B1 et Node 24, déploiement ZIP par Entra, Easy Auth fédérée par identité managée, stockage par VNet Integration et `Microsoft.Storage.Global`, télémétrie filtrée) ; défaut de télémétrie corrigé ; décisions du propriétaire reportées dans les ADR ; ressources supprimées ; validé le 15 décembre 2026 (`docs/analysis/POC_0.3.2.x.md`).
- V0.3.3.0 (15 décembre 2026) : persistance de la configuration côté serveur (Azure Table Storage, Azurite en local, dépôt en mémoire pour les tests) : tables Configuration et Planning, entité SYSTEM, initialisation idempotente, contrôle de concurrence par `CONFIG_VERSION` (ETag `"<n>"`, 428 et 412), points d'accès `/bootstrap`, `/settings`, `/settings/pricing`, `/platforms`, `/options`, suppression logique des plateformes et options ; validée le 17 décembre 2026.
- V0.3.4.0 (17 décembre 2026) : gestion des réservations côté serveur (`/reservations` : filtres, création avec l'identifiant du client, révision dans l'ETag, If-Match, suppression définitive), validation par les règles de `shared` (AUD-14 compris), chevauchements refusés y compris entre deux processus, 50 versements au plus, avertissement de temps de préparation ; validée le 17 décembre 2026.
- V0.3.5.0 (17 décembre 2026) : revenus servis par l'API (`/revenues/summary`, `/monthly`, `/details`, `/platforms`, calculs de `shared` en parité exacte, mode Encaissements refusé sans suivi des versements) et logo dans Blob Storage (`/assets/logo`, format vérifié sur le contenu) ; validée le 17 décembre 2026. Le frontend n'utilise pas encore l'API (V0.4.x).
- V0.3.6.0 (17 décembre 2026) : sauvegardes du serveur (quotidienne à 3 h avec rattrapage, mensuelle, manuelle, compte de sauvegarde distinct), restauration et import sous maintenance persistante avec sauvegarde préalable, reprise après interruption et repli, anonymisation à 24 mois après le départ et anticipée sur demande (décisions D1 à D7), ingestion de la télémétrie par Entra en option ; réalisée, recette et validation du propriétaire en attente. Le frontend n'utilise pas encore l'API (V0.4.x).
- Prototype React/TypeScript/Vite, stockage LocalStorage, horloge réelle de l'hébergement (Europe/Paris) et installation vide ; mode démonstration séparé (`npm run dev:demo`) ; pas encore d'API ni d'authentification (voir CONFIDENTIALITE.md).
- Dépôt Git créé par le propriétaire ; développement local Windows, Node 24.9.0/npm 11.6.0. Déploiement manuel Azure prévu.

## Périmètre fonctionnel validé
### Accueil
Séjour actuel ou prochain séjour, prochains événements (arrivées/départs regroupés), prochaines réservations hors séjour en cours, indicateurs mensuels et alertes de temps de préparation. Exports, impression et partage des sections pertinentes. Pas d'encart Accès rapides.

### Calendrier
Vue mensuelle unifiée ; bandes continues par semaine et par plateforme, arrivée sur demi-journée droite, départ sur demi-journée gauche, jours intermédiaires pleins. Horaires visibles, clic vers détails, création depuis calendrier, week-ends différenciés, jour courant mis en évidence. Les bandes ne sont pas des liens vers les plateformes.

### Réservations
Liste filtrable par listes déroulantes Statut (À venir par défaut, En cours, Terminées, Toutes) et Plateforme (V0.2.9.5), création, consultation, modification et suppression confirmée. Informations générales, dates/heures, voyageurs, véhicules, options et notes complémentaires. Contrôle des chevauchements, durée minimale et capacité ; rotations le même jour possibles si horaires compatibles. Temps de préparation insuffisant : alerte non bloquante. Conservation des filtres au retour et protection des modifications non enregistrées.

### Revenus (V0.2.9.4)
Menu Accueil, Calendrier, Réservations, Revenus, Paramètres. Filtres année, plateforme (y compris désactivée avec historique) et mode Activité / Encaissements, conservés pendant la navigation. Onglets (adresses) : Synthèse (`/revenue` : revenu net, CA brut, commissions TTC, encaissé et restant à encaisser ; revenus mensuels en barres avec total et moyenne mensuelle ; répartition par plateforme en anneau), Détail des revenus (`/revenue/details` : tableau mensuel, total toutes années réalisé/futur, évolution annuelle avec prévision), Comparaison des plateformes (`/revenue/platforms`, V0.2.9.6). Indicateurs de performance et évolution vs année précédente dans la Synthèse (V0.2.9.6). Export CSV, impression et partage par section, sans donnée personnelle. Ni comptabilité ni bénéfice.

### Paramètres
Huit rubriques : Apparence, Configuration de l'hébergement, Horaires des séjours, Identité visuelle, Options de l'hébergement, Plateformes de réservation, Sauvegarde et restauration, Tarification (tarifs par défaut ; commission HT, TVA sur commission, taux TTC informatif et collecteur de taxe par plateforme ; règles de taxe de séjour par année). Nom produit et hébergement distincts, logo personnalisable, thèmes et couleurs. Plateformes et options dynamiques, activables/désactivables ; suppression interdite si utilisées, conservation des références historiques. Options facultatives sans prix ni quantité. URL de gestion facultative par plateforme ; badges avec point coloré, bordure et icône externe si URL, cliquables partout où ils représentent une plateforme sans autre action. Filtres et bandes du calendrier exclus. Ouverture en nouvel onglet sans déclencher l'ouverture de la réservation.

### Évolution approuvée : tarification et revenus (V0.2.9.x, en cours)
Spécification : REVENUE_SPECIFICATION.md. Ajouts prévus : rubrique Paramètres « Tarification » (tarifs semaine/week-end, ménage, commission par plateforme dans la configuration des plateformes, configuration de la taxe de séjour) ; section Tarification du formulaire et du détail ; suivi des versements ; menu « Revenus » (Accueil, Calendrier, Réservations, Revenus, Paramètres) avec graphiques, totaux, indicateurs et comparaison des plateformes ; exports. Ce n'est ni une comptabilité ni un calcul de bénéfice. Les options de l'hébergement restent sans prix.

Décisions du propriétaire (6 décembre 2026) :
- A1 : montants en centimes entiers ; pourcentages arrondis au centime le plus proche (0,5 vers le haut) ; répartition par mois au prorata des nuits, centimes résiduels attribués par la méthode des plus forts restes ; totaux toujours exacts.
- A2 : remises sur les seules nuitées, en pourcentage ou en montant.
- A3 : commission par défaut = taux × chiffre d'affaires brut (nuitées remisées + ménage + prestations), montant réel corrigeable par réservation ; champ « autres frais » (frais de paiement supportés par l'hébergeur).
- A4 : deux modes de saisie : automatique (tarifs) ou montants réels de la plateforme (remise réputée incluse).
- A5 : chaque montant est « calculé » ou « saisi » ; un changement de dates ou de plateforme recalcule les montants calculés et conserve les montants saisis en les signalant « à vérifier » ; action explicite pour réappliquer les tarifs actuels.
- A6 : instantané des tarifs, taux et règles dans chaque réservation ; un changement de paramètres ne modifie jamais les réservations existantes ; pour un séjour passé, les tarifs actuels ne sont que des suggestions.
- A7 : taxe de séjour saisie manuellement (non renseignée, nulle ou montant, collecteur) dès V0.2.9.1 ; calcul automatique dans un lot distinct après validation des règles fiscales ; la taxe n'est jamais un revenu.
- A8 : pas de statut « annulée » : une réservation est toujours annulée avant tout versement, la suppression actuelle suffit ; la confirmation de suppression signale l'existence de versements.
- A9 : remboursements = versements négatifs avec motif, affectés à leur date.
- A10 : statuts financiers : Non renseigné, En attente, Partiellement encaissé, Encaissé, Trop-perçu ; un séjour à 0 € est « Encaissé ».
- A11 : indicateurs sur l'année civile sélectionnée et les nuits calendaires (pas de gestion des indisponibilités) ; nuits affectées à leur mois ; un séjour compte pour la période de son arrivée dans « revenu net par séjour » ; « réalisé » = nuits passées, « futur » = nuits à venir ; dénominateur nul : « — ».
- A12 : modification de la tarification seule par une page dédiée (`/reservations/:id/pricing`) protégée contre la perte de saisie ; section Tarification aussi dans le formulaire.
- A13 : valeurs initiales 129 € / 149 € / 70 €, commissions 15 % (Booking), 15,5 % (Airbnb), 0 % (Direct) présentées comme à vérifier ; une plateforme ajoutée n'a pas de taux tant qu'il n'est pas saisi ; calcul automatique de la taxe désactivé.

Décisions du propriétaire (7 décembre 2026, recette V0.2.9.1) :
- A14 : TVA sur la commission déduite du revenu net (revenu net = CA brut − commission HT − TVA sur commission − autres frais) ; montant = taux × commission HT (calculée ou saisie), arrondi au centime (0,5 vers le haut) ; taux par plateforme dans Paramètres → Tarification (20 % Airbnb et Booking, 0 % Direct, à vérifier ; non renseigné pour une plateforme ajoutée), instantané modifiable dans chaque réservation ; 0 % si la TVA est récupérée. Format de données 4 : tarifications existantes avec TVA non renseignée (incomplètes, revenu calculé sans TVA). Exemple : 497 € / 74,55 € / 14,91 € / 407,54 €. Écart possible de quelques centimes avec une facture mensuelle ; saisie du montant réel en V0.2.9.2.
- Détail de la réservation : section Tarification en lecture seule avec le revenu net attendu (anticipation partielle de V0.2.9.2) ; impression, CSV et partage inchangés jusqu'en V0.2.9.2.
- Logo du bandeau : lien vers l'Accueil.

Décisions du propriétaire (7 décembre 2026, V0.2.9.2) :
- B1 : versements rangés dans la réservation (format 5, 100 au plus) ; une entité par versement côté Azure Table Storage. **Amendée le 14 décembre 2026 (arbitrage AB04, ADR-062)** : côté serveur, versements dans une propriété JSON de l'entité de réservation, 50 au plus par réservation, sans entité dédiée.
- B2 : versement = date réelle, montant signé (remboursement négatif), part de taxe de séjour incluse de même signe et au plus égale au montant, libellé facultatif, motif obligatoire pour un remboursement.
- B3 : statut = encaissé hors taxe (montants − parts de taxe) comparé au revenu net attendu ; restant = attendu − encaissé ; écart de taxe signalé (hébergeur collecteur) sans changer le statut.
- B4 : montant réel de la TVA sur commission saisissable, prioritaire sur le calcul.
- B5 : détail en lecture seule ; modification sur la page dédiée ; pas de versement dans le formulaire de création.
- B6 : pas de statut financier dans la liste des réservations (menu Revenus en V0.2.9.3).
- B7 : impression du détail avec tarification et versements ; CSV du détail avec les montants ; partage sans montants.
- B8 : la confirmation de suppression signale les versements, supprimés avec la réservation.

Décisions du propriétaire (7 décembre 2026, complément issu de deux réservations réelles ; REVENUE_SPECIFICATION.md section 12) :
- C1 : commission calculée en HT, puis TVA, puis TTC ; taux TTC uniquement informatif (jamais appliqué).
- C2 : assiette de commission par défaut = CA brut ; à confirmer pour les prestations complémentaires et pour Booking.
- C3 : commission réelle TTC prioritaire sur le calcul, montant théorique conservé pour comparaison, pas de ventilation HT/TVA reconstituée ; 0 € valide, distinct de non renseigné.
- C4 : taxe de séjour proportionnelle calculée nuit par nuit (prix après remise hors ménage / occupants × taux communal, plafond par personne et par nuit, majoration, × personnes non exonérées), précision exacte, arrondi final au centime ; montant réel prioritaire ; règles enregistrées dans la réservation.
- C5 : occupants = adultes + enfants + bébés ; enfants et bébés exonérés par défaut ; autres exonérations saisissables (0 à occupants) ; règles de capacité inchangées.
- C6 : taux, majoration et plafond paramétrables par année d'application (2026 : 5 %, 10 %, 4,60 €), à vérifier chaque année.
- C7 : taux Booking (15 % HT, TVA 20 %) et collecteur de taxe Booking à confirmer ; collecteur non renseigné : encaissement attendu taxe incluse indéterminé, revenu net calculable.
- C8 : découpage révisé : V0.2.9.3 taxe calculée et commission TTC ; V0.2.9.4 Revenus (avec export, impression et partage) ; V0.2.9.5 indicateurs ; V0.2.9.6 recette (renumérotés V0.2.9.6 et V0.2.9.7 par la décision H7).

Décisions du propriétaire (7 décembre 2026, menu Revenus) :
- R1 : menu Revenus entre Réservations et Paramètres, adresse `/revenue`, navigation desktop/mobile inchangée dans sa présentation.
- R2 : filtres année (années d'activité ou d'encaissement et année en cours, par défaut l'année en cours), plateforme (toutes par défaut, y compris désactivées avec historique), mode Activité / Encaissements, conservés pendant la navigation.
- R3 : barres mensuelles en une seule série (couleur du thème), mois vides à 0, infobulle, tableau de données ; montants négatifs sous l'axe.
- R4 : répartition par plateforme avec montant et part ; montants négatifs ou nuls listés sans part ; état vide.
- R5 : activité = nuits affectées à leur mois (revenu net : CA brut − commission TTC − autres frais) ; encaissements = versements à leur date, hors taxe, remboursements déduits ; réservations à tarification incomplète exclues de l'activité (nombre affiché), leurs versements comptés.
- R6 : total toutes années (filtre de plateforme appliqué, filtre d'année ignoré) : réalisé (nuits passées) et futur ; restant à encaisser des réservations dont le revenu attendu est connu ; trop-perçus à part.
- R7 : moyenne mensuelle = total annuel ÷ 12, arrondie au centime, libellé explicite.
- R8 : export CSV, impression et partage par section, sans donnée personnelle, avec période, mode et plateforme.
- R9 : graphiques SVG sans dépendance, description pour lecteurs d'écran, tableau de données, identité jamais portée par la seule couleur.
- R10 : indicateurs, comparaison des plateformes et statut financier dans la liste hors de ce lot.
- V1 : direction visuelle proposée par le propriétaire (cartes, barres, anneau, tableau des plateformes, onglets) adaptée à l'identité existante (composants, polices, couleurs du thème et des plateformes, badges au lieu des logos). V2 : option (a), V0.2.9.4 puis V0.2.9.5. V3 : anneau (plus de 5 plateformes : « Autres »). V4 : comparaison avec l'année précédente sur années complètes, prévisions comprises, en V0.2.9.5. V5 : évolution annuelle en barres, prévision en teinte claire hachurée. V6 : une adresse par onglet. V7 : exports par section.

Décisions du propriétaire (7 décembre 2026, harmonisation des filtres, V0.2.9.5) :
- H1 : filtre de plateforme en liste déroulante (Toutes les plateformes ou une seule) au Calendrier, aux Réservations et aux Revenus ; perte de la sélection multiple acceptée.
- H2 : légende non cliquable des couleurs sous le calendrier (les filtres ne la portent plus).
- H3 : statut des réservations en liste déroulante (Toutes, À venir par défaut, En cours, Terminées) ; recherche inchangée.
- H4 : plateformes proposées : actives et désactivées ayant des réservations, marquées « (inactive) ».
- H5 : filtres conservés pendant la navigation.
- H6 : pas de filtre d'année au Calendrier ni aux Réservations.
- H7 : lot séparé V0.2.9.5 ; indicateurs en V0.2.9.6, recette finale en V0.2.9.7.

Décisions du propriétaire (7 décembre 2026, indicateurs, V0.2.9.6) :
- I1 : Synthèse : revenu net, CA brut, commissions TTC, taux d’occupation ; rangée « Indicateurs de performance » : prix moyen par nuit, revenu net par séjour, RevPAR, encaissé (et restant), revenus futurs.
- I2 : évolution vs année précédente sur années complètes, prévisions comprises : % pour les montants et prix, points pour l’occupation, « — » si l’année précédente est vide ; commissions, encaissé et revenus futurs non comparés.
- I3 : écart présenté par une flèche, un signe et un texte, vert en hausse, rouge en baisse.
- I4 : réservations sans tarification complète comptées dans l’occupation, pas dans les montants ; nombre signalé.
- I5 : comparaison des plateformes (filtre d’année appliqué, filtre de plateforme ignoré) : nuits et montants à la date des nuits, réservations et revenu net par séjour à l’arrivée, montants sur réservations tarifées, plateformes désactivées avec historique, ligne Total.
- I6 : définitions des indicateurs repliables. I7 : export, impression et partage des nouvelles sections. I8 : nuits disponibles = nuits du calendrier, sans gestion des indisponibilités ; pas de statut financier dans la liste.

Décisions du propriétaire (7 décembre 2026, suivi des versements, V0.2.9.6) :
- E1 : réglage « Suivre les versements et les encaissements » (Paramètres → Tarification), désactivé par défaut et réactivable ; désactivé : ni saisie des versements, ni statut financier, ni encaissé, restant ou trop-perçus, ni mode Encaissements, ni colonnes d’encaissement dans le CSV du détail ; revenus d’activité, indicateurs et comparaison inchangés ; versements déjà saisis conservés et réaffichés à la réactivation ; avertissement de suppression maintenu.
- E2 : format de données 7, conversion non destructive (réglage ajouté, désactivé).
- E3 : ajout au lot V0.2.9.6 pendant sa recette, sans changement de version.

### Règles de configuration initiale
Les Chambres des Secrets : capacité 8 adultes/enfants au total, 7 adultes maximum, bébé compté séparément ; nombre de véhicules facultatif, zéro distinct d'inconnu. Arrivée 16 h, départ 11 h par défaut, horaires personnalisables par pas de 15 minutes ; durée minimale initiale 2 nuits. Ces valeurs sont configurables, pas des invariants universels. Les réservations historiques doivent rester lisibles après modification des paramètres.

## Architecture actuelle
Dépôt en npm Workspaces depuis V0.3.1.0, lockfile unique à la racine ; version du produit dans `version.json` (manifeste, AB14). `shared/src/` (modules purs, sans React, DOM, Node ni Azure, imposé par `shared/tsconfig.json` et ESLint ; importés par `@monptisejour/shared/<module>`) : `domain.ts` (règles métier), `settings.ts` (configuration), `dataContent.ts` (analyse des données : JSON, migration, validation), `migrations.ts` (versions du format des données), `validation.ts` et `limits.ts` (validation et bornes techniques), `ids.ts` (identifiants), `money.ts` et `finance.ts` (montants en centimes et moteur financier), `pricingForm.ts` (règles du formulaire de tarification), `revenue.ts` (revenus et encaissements), `clock.ts` (horloge et fuseau de l'hébergement), `tableStorageModel.ts` (correspondance préparatoire avec Azure Table Storage, à réécrire selon DATA_MODEL.md), `runtime.d.ts` (API communes au navigateur et à Node). `frontend/src/` : `main.tsx` (démarrage) ; `app/` (coque de l'application, navigation, contexte des paramètres) ; `hooks/useAppData.ts` (données, enregistrement et synchronisation entre onglets) ; `pages/` (Accueil, Calendrier, Réservations, Détail, Revenus) ; `pages/settings/` (paramètres et leurs rubriques) ; `repositories/` (interface d'accès aux données et implémentation LocalStorage) ; `backup.ts` (fichiers de sauvegarde et d'export brut) ; `sectionExport.ts` et `revenueExport.ts` (exports) ; `colors.ts` (contrastes) ; `components/` (interface, dont `BackupRestore`, `RecoveryScreen` et `charts/`) ; `styles/` (24 feuilles de style importées dans l'ordre par `styles/index.css`) ; `frontend/scripts/` (tests navigateur et mesures : `test-browser.mjs`, `style-snapshot.mjs`, `perf.mjs`). `backend/` (depuis V0.3.2.0 ; persistance de la configuration depuis V0.3.3.0 : `storage/`, `configuration/`, `planning/`, `persistence.ts` ; réservations depuis V0.3.4.0 : `planning/model.ts`, `service.ts`, `routes.ts` ; revenus et logo depuis V0.3.5.0 : `revenues/`, `assets/image.ts`, `storage/blobStore.ts` ; sauvegardes, restauration et anonymisation depuis V0.3.6.0 : `backups/`, `privacy/`, `jobs/scheduler.ts`) : `src/config.ts` (configuration technique validée), `identity.ts` (Easy Auth ou identité simulée, liste autorisée), `security.ts` (Helmet, politique de sécurité du contenu, CSRF, `no-store`), `problem.ts` (erreurs RFC 9457), `logger.ts` (journaux JSON, traçabilité), `contracts.ts` (contrats Zod), `openapi.ts` (description OpenAPI, versionnée dans `backend/openapi/openapi.json`), `app.ts` (application Express : `/api/v1`, frontend compilé), `server.ts` (démarrage) ; `vite.config.ts` (regroupement en `dist/server.js`) ; `scripts/` (`dev.mjs`, `smoke-test.mjs`). `scripts/Build-Package.ps1` à la racine : paquet ZIP. Tests Vitest (`*.test.ts` à côté de leur module, configuration unique `vitest.config.ts` à la racine) ; les tests qui importent des modules du frontend, dont les assertions historiques (`frontend/src/historical/`), restent dans le frontend. Navigation React Router (`app/paths.ts`, adresses en anglais) et protection commune des modifications (`hooks/useUnsavedChangesGuard.ts`). Voir audit pour les limites.

## Hors périmètre et perspectives
Pas de moteur de réservation public, paiement, channel manager, tarification dynamique, automatisation des messages ni accès aux comptes/messageries des plateformes. Les liens externes ne constituent pas une intégration. Synchronisation/import iCal, PWA, gestion opérationnelle étendue : perspectives à revalider, non livrées. Tarification et revenus : intégrés au périmètre (V0.2.9.x) ; restent hors périmètre les dépenses, la rentabilité réelle, la fiscalité, les paiements automatisés et les intégrations Airbnb/Booking. Les tarifs sont saisis par l'hébergeur : il ne s'agit pas de tarification dynamique. Backend : ni multi-hébergement, ni multi-locataire, ni gestion des comptes, ni audit métier, ni Terraform ou autre IaC, ni pipeline CI/CD, ni environnement Azure de développement permanent (décisions du 14 décembre 2026).

## Architecture cible
Référentiel détaillé : `docs/` (HLD, LLD, modèle de données, API, sécurité, supervision, coûts, déploiement, exploitation) et registre des décisions `docs/adr/ARCHITECTURE_DECISIONS.md` (ADR-001 à ADR-069). Analyse et arbitrages : `docs/analysis/ANALYSE_0.3.0.md` et bilan `docs/analysis/ANALYSE_0.3.0.0.md`. Résumé :
- Application privée, strictement mono-hébergement et mono-locataire, réservée aux deux propriétaires ; un seul environnement Azure (production), développement, démonstration et tests en local avec Azurite.
- Monolithe modulaire en npm Workspaces (`frontend`, `backend`, `shared`) : React/Vite et Express 5/TypeScript sur App Service Linux B1 en France Central, Node 24, déployé manuellement par un ZIP unique. Règles métier, validation, migrations et calculs financiers du frontend actuel mutualisés dans `shared` et réutilisés par le backend, qui fait autorité.
- Easy Auth Microsoft Entra ID mono-locataire, utilisateurs affectés explicitement, authentification multifacteur, liste des identités autorisées vérifiée par le backend, un seul niveau d'autorisation ; deux identités managées, aucun secret de stockage ; VNet Integration et point de terminaison `Microsoft.Storage.Global`.
- Persistance **Azure Table Storage** en deux tables : `Configuration` (partition `CONFIGURATION` : `SETTINGS` en une entité, `PLATFORM_<id>`, `OPTION_<id>`, `CONFIG_VERSION`, entité technique `SYSTEM`) et `Planning` (partition `PLANNING` : `RESERVATION_<id>` avec tarification, instantané financier et versements, `SCHEDULE_VERSION`). Contrôle de concurrence : ETag global de `CONFIG_VERSION` pour la configuration, ETag de chaque réservation, `SCHEDULE_VERSION` pour l'intégrité du planning, ETag de `SYSTEM` pour l'état technique ; transactions par partition, mutex applicatif, mode maintenance persistant. Plateformes et options en suppression logique (Active, Désactivée, Supprimée), sans changement des règles métier. Logo dans Azure Blob Storage. Montants en centimes, dates `AAAA-MM-JJ`, fuseau Europe/Paris. La correspondance préparée en V0.2.9.0 (`tableStorageModel.ts`, une partition et une entité par versement) est remplacée par ce modèle ; ses contrôles des contraintes du service sont réutilisés.
- API REST `/api/v1` (RFC 9457, If-Match obligatoire, OpenAPI 3.1 enrichie à chaque lot), revenus calculés à la demande par les fonctions partagées, point d'accès public minimal `/api/v1/health`.
- Sauvegardes quotidiennes dans un compte dédié en France South, restauration et import manuel sous mode maintenance ; production initialisée à vide (greenfield), sans migration automatique du LocalStorage.
- Application Insights (traçabilité technique sans donnée personnelle, rétention 30 jours), alertes par e-mail, budget cible 20 € HT par mois.
- Pas de données personnelles réelles avant validation des mesures de protection (AUD-06, CONFIDENTIALITE.md).

Décisions du propriétaire (14 décembre 2026, architecture backend) : arbitrages AB01 à AB22 de `docs/analysis/` (anciennement A1 à A22, renommés pour les distinguer des décisions fonctionnelles A1 à A14 ci-dessus ; convention : A et B = décisions fonctionnelles, AB = arbitrages de conception du backend, ADR = décisions d'architecture) :
- AB01 : recette de V0.2.9.7 et clôture de V0.2.9.x avant toute implémentation du backend.
- AB02 : pas de statut « Annulée » ni de point d'accès `/cancel` (décision A8 confirmée) ; statuts À venir, En cours, Terminée calculés.
- AB03 : deux tables, Configuration et Planning ; paramètres en une entité ; réservations avec données financières et versements.
- AB04 : versements en JSON dans la réservation, 50 au plus, libellés de 200 caractères, ETag de la réservation, taille sérialisée validée (amende B1).
- AB05 : greenfield, sans migration automatique du LocalStorage ni reprise des données de test ; import manuel d'une sauvegarde conservé (format 7 si proportionné) ; identifiants historiques valides et prédéfinis conservés, UUID pour les nouveaux.
- AB06 : Zod pour les contrats d'échange uniquement ; règles métier, avertissements, AUD-14 et calculs dans `shared`.
- AB07 : points d'accès de revenus conservés (`summary`, `monthly`, `platforms`, `details`), calculés par `shared`, sans table.
- AB08 : mutex applicatif, ETags, `SCHEDULE_VERSION`, `CONFIG_VERSION`, transactions atomiques, maintenance persistante ; le mutex n'est jamais la seule garantie.
- AB09 : pas d'audit métier ; traçabilité technique dans Application Insights (identifiant Entra, opération, ressource, date, résultat, corrélation), sans contenu ni montant, rétention 30 jours, non échantillonnée.
- AB10 : deux propriétaires, un seul niveau d'autorisation, Easy Auth, affectation explicite, vérification des identités par le backend, MFA par les mécanismes gratuits s'ils suffisent.
- AB11 : sauvegardes en France South, `Microsoft.Storage.Global` ; revue seulement en cas d'impossibilité technique ou de restriction de souscription.
- AB12 : `/health` public minimal, sans information sensible ; stockage de sauvegarde indisponible sans effet sur la disponibilité.
- AB13 : anonymisation à 24 mois en V0.3.6.0, idempotente et reprenable ; règles validées le 17 décembre 2026 (décisions D3 et D4 du lot V0.3.6.0, CONFIDENTIALITE.md).
- AB14 : versions du produit à quatre segments (0.3.0.0 … 1.0.0.0), paquets npm en SemVer, manifeste applicatif.
- AB15 : Azurite pour le développement, la démonstration, l'intégration et les tests navigateur ; dépôt en mémoire pour les tests unitaires ; LocalStorage métier retiré en 0.4.x.
- AB16 : POC Azure après V0.3.2.0, temporaire, chaque action Azure soumise à autorisation.
- AB17 : règles Git de CLAUDE.md conservées ; actions Azure et opérations destructives soumises à autorisation.
- AB18 : documents Markdown versionnés ; archives ZIP et répertoires temporaires exclus.
- Précisions : paquet unique = ZIP déployable ; bootstrap = démarrage du frontend ; OpenAPI progressive ; expiration de session sans perte silencieuse de saisie ni persistance durable ; suppressions de plateformes et d'options protégées contre les écritures concurrentes ; nouvelles dépendances justifiées et validées ; nomenclature Azure définie par le propriétaire ; calculs financiers et leurs tests préservés.
- AB19 : suppression logique des plateformes et options (états Active, Désactivée, Supprimée), sans verrou distribué ; comportement fonctionnel inchangé (élément utilisé non supprimable mais désactivable, historique consultable) ; mécanisme complémentaire contre la création concurrente d'une réservation défini en 0.3.3.0 et 0.3.4.0 (ADR-067).
- AB20 : entité `SYSTEM` (table Configuration) avec son ETag : version du schéma, maintenance persistante (motif, date), identifiant, état et reprise d'une restauration, date de modification ; non modifiable par le frontend, jamais écrasée par une restauration (ADR-068).
- AB21 : 50 versements au plus côté backend ; import refusé avec un message explicite au-delà ou si une taille sérialisée dépasse les limites, sans troncature, fichier entier validé avant toute modification ; limite du prototype inchangée jusqu'à son harmonisation en V0.4.x.
- AB22 : export manuel JSON non chiffré conservé, sans chiffrement applicatif, avec un avertissement explicite avant le téléchargement et des réponses non mises en cache ; sauvegardes automatiques chiffrées au repos par Azure Storage (ADR-069).
- Décisions issues du POC Azure (15 décembre 2026, `docs/analysis/POC_0.3.2.x.md`) : Easy Auth en mode « anonyme autorisé », 401 produit par le backend sur `/api` et redirection des pages HTML vers la connexion (0.4.1.0, ADR-007, ADR-065) ; France South à vérifier sur l'abonnement de production, repli North Europe (ADR-009) ; provisionnement par le portail ou Azure CLI (ADR-051) ; déploiement par un compte de service dédié, jamais par un compte personnel (ADR-052).
- Contrôle de concurrence validé : ETag global de `CONFIG_VERSION` (mis à jour dans la même transaction que toute modification des paramètres, plateformes et options), ETag de la réservation, `SCHEDULE_VERSION`, ETag de `SYSTEM` ; mécanismes détaillés définis dans les lots d'implémentation.
