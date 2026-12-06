# PROJECT.md — MonPtiSéjour

## Contexte et objectif
Anciennement LCDS Host Manager, MonPtiSéjour est né du besoin des deux propriétaires des Chambres des Secrets, à Bouconville-Vauclair, de centraliser les réservations Airbnb, Booking.com et directes. Google Agenda était la solution transitoire. L'objectif est un assistant opérationnel simple, rapide et confortable sur ordinateur et smartphone, puis partagé entre les propriétaires grâce à un backend Azure. Une commercialisation éventuelle sera étudiée après retour d'expérience, sans engagement actuel.

## État au 5 décembre 2026
- V0.2.7.10 : référence fonctionnelle validée, fin des ajouts métier.
- V0.2.8.0 : socle qualité validé (ESLint 10, Prettier, lockfile, 0 vulnérabilité npm).
- V0.2.8.1 : intégrité des données (validation, migrations, identifiants, récupération) validée.
- V0.2.8.2 : architecture applicative (dépôt de données, conflits entre onglets, paramètres explicites, découpage en pages) validée.
- V0.2.8.3 : navigation par adresses et protection des modifications non enregistrées validée.
- V0.2.8.4 : qualité de l’interface (textes génériques, confidentialité des exports, contrastes et clavier, CSS organisé) validée.
- V0.2.8.5 : préparation de l’usage réel (horloge réelle et fuseau, installation vide, mode démonstration, exigences de confidentialité) validée.
- V0.2.8.6 : validation technique finale (tests migrés et couverture, parcours de bout en bout, accessibilité automatique, performances) validée ; stabilisation terminée (phase 0.3.x non démarrée).
- Prototype React/TypeScript/Vite, stockage LocalStorage, horloge réelle de l'hébergement (Europe/Paris) et installation vide ; mode démonstration séparé (`npm run dev:demo`) ; pas encore d'API ni d'authentification (voir CONFIDENTIALITE.md).
- Dépôt Git créé par le propriétaire ; développement local Windows, Node 24.9.0/npm 11.6.0. Déploiement manuel Azure prévu.

## Périmètre fonctionnel validé
### Accueil
Séjour actuel ou prochain séjour, prochains événements (arrivées/départs regroupés), prochaines réservations hors séjour en cours, indicateurs mensuels et alertes de temps de préparation. Exports, impression et partage des sections pertinentes. Pas d'encart Accès rapides.

### Calendrier
Vue mensuelle unifiée ; bandes continues par semaine et par plateforme, arrivée sur demi-journée droite, départ sur demi-journée gauche, jours intermédiaires pleins. Horaires visibles, clic vers détails, création depuis calendrier, week-ends différenciés, jour courant mis en évidence. Les bandes ne sont pas des liens vers les plateformes.

### Réservations
Liste filtrable (À venir par défaut, En cours, Terminées, Toutes et plateformes), création, consultation, modification et suppression confirmée. Informations générales, dates/heures, voyageurs, véhicules, options et notes complémentaires. Contrôle des chevauchements, durée minimale et capacité ; rotations le même jour possibles si horaires compatibles. Temps de préparation insuffisant : alerte non bloquante. Conservation des filtres au retour et protection des modifications non enregistrées.

### Paramètres
Sept rubriques : Apparence, Configuration de l'hébergement, Horaires des séjours, Identité visuelle, Options de l'hébergement, Plateformes de réservation, Sauvegarde et restauration. Nom produit et hébergement distincts, logo personnalisable, thèmes et couleurs. Plateformes et options dynamiques, activables/désactivables ; suppression interdite si utilisées, conservation des références historiques. Options facultatives sans prix ni quantité. URL de gestion facultative par plateforme ; badges avec point coloré, bordure et icône externe si URL, cliquables partout où ils représentent une plateforme sans autre action. Filtres et bandes du calendrier exclus. Ouverture en nouvel onglet sans déclencher l'ouverture de la réservation.

### Règles de configuration initiale
Les Chambres des Secrets : capacité 8 adultes/enfants au total, 7 adultes maximum, bébé compté séparément ; nombre de véhicules facultatif, zéro distinct d'inconnu. Arrivée 16 h, départ 11 h par défaut, horaires personnalisables par pas de 15 minutes ; durée minimale initiale 2 nuits. Ces valeurs sont configurables, pas des invariants universels. Les réservations historiques doivent rester lisibles après modification des paramètres.

## Architecture actuelle
`src/main.tsx` : démarrage ; `app/` : coque de l'application (`App.tsx`, navigation) et contexte des paramètres ; `hooks/useAppData.ts` : données, enregistrement et synchronisation entre onglets ; `pages/` : Accueil, Calendrier, Réservations, Détail ; `pages/settings/` : paramètres et leurs sept rubriques ; `repositories/` : interface d'accès aux données et implémentation LocalStorage ; `domain.ts` : règles métier ; `settings.ts` : configuration ; `dataContent.ts` : analyse des données (JSON, migration, validation) ; `backup.ts` : fichiers de sauvegarde et d'export brut ; `migrations.ts` : versions du format des données ; `validation.ts` et `limits.ts` : validation et bornes techniques ; `ids.ts` : identifiants ; `sectionExport.ts` : exports ; `components/` : interface (dont `BackupRestore` et `RecoveryScreen`) ; `styles/` : 24 feuilles de style par responsabilité, importées dans l’ordre par `styles/index.css` ; `colors.ts` : contrastes ; `scripts/` : tests historiques et tests navigateur (`test-browser.mjs`, `style-snapshot.mjs`) ; `src/**/*.test.ts` : Vitest. Navigation React Router (`app/paths.ts`, adresses en anglais) et protection commune des modifications (`hooks/useUnsavedChangesGuard.ts`). Voir audit pour les limites.

## Hors périmètre et perspectives
Pas de moteur de réservation public, paiement, channel manager, tarification dynamique, automatisation des messages ni accès aux comptes/messageries des plateformes. Les liens externes ne constituent pas une intégration. Synchronisation/import iCal, PWA, gestion opérationnelle ou financière étendue : perspectives à revalider, non livrées. Le cahier des charges initial évoquait certaines de ces pistes ; le gel fonctionnel actuel prévaut.

## Architecture cible (à décider)
API et persistance Azure centralisées, authentification, autorisation côté serveur, isolation par hébergement si nécessaire, sauvegardes et supervision. Couche Repository et règles métier indépendantes du frontend. Aucun service Azure précis n'est encore arrêté. Fuseau horaire de l'hébergement explicite (Europe/Paris pour le gîte). Pas de données personnelles réelles avant validation des mesures de protection.
