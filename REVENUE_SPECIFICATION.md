# MonPtiSéjour — Spécifications fonctionnelles : revenus

**Statut :** périmètre fonctionnel approuvé, conception détaillée à valider avant implémentation.

## 1. Contexte et objectif

MonPtiSéjour est une application de gestion des réservations Airbnb, Booking et directes. Le frontend React/TypeScript a terminé sa stabilisation (V0.2.8.x, validée le 6 décembre 2026). Le backend Azure n'est pas encore développé ; Azure Table Storage a été retenu pour la future persistance.

L'objectif est d'ajouter la tarification des séjours, le suivi des revenus et des encaissements, ainsi que des tableaux de bord financiers, avant le développement du backend. Il ne s'agit pas d'un logiciel de comptabilité ni d'un calcul de bénéfice fiscal.

À la date de cette spécification, aucune réservation réelle n'a encore été saisie dans l'outil. Le propriétaire saisira manuellement toutes ses réservations, y compris les séjours passés, pour obtenir un historique exhaustif. Ne pas générer de données financières fictives dans les données réelles.

Lire préalablement `CLAUDE.md`, `AGENTS.md`, `PROJECT.md`, `TECHNICAL_AUDIT.md`, `ROADMAP.md` et les documents de recette existants. Respecter les conventions et l'identité visuelle actuelles.

## 2. Définitions financières

- **Montant des nuitées** : somme des tarifs des nuits, après remises applicables.
- **Chiffre d'affaires brut (CA)** : nuitées remisées + ménage + prestations complémentaires, hors taxe de séjour et hors frais facturés directement au voyageur par la plateforme.
- **Commission** : frais supportés par l'hébergeur, estimés ou saisis selon le décompte réel de la plateforme.
- **Revenu net de commissions** : CA brut moins commissions et éventuels frais de paiement supportés par l'hébergeur. Ce n'est pas un bénéfice net : les charges d'exploitation et impôts ne sont pas déduits.
- **Encaissement** : montant effectivement reçu, associé à une date réelle de versement. Distinguer la part de taxe de séjour éventuellement reçue pour reversement.
- **Restant à encaisser** : revenu net attendu moins encaissements nets de taxe, avec signalement des écarts et trop-perçus.

Tous les montants sont en EUR. Utiliser des centimes entiers ou une arithmétique décimale fiable ; définir les arrondis explicitement et garantir la conservation des totaux.

## 3. Paramètres — Tarification

Ajouter un menu « Tarification » dans Paramètres, en respectant l'ordre alphabétique et les composants existants.

### 3.1 Tarifs par défaut

| Paramètre | Valeur initiale indicative |
|---|---:|
| Nuit en semaine (dimanche à jeudi inclus) | 129 € |
| Nuit en week-end (vendredi et samedi) | 149 € |
| Frais de ménage par séjour | 70 € |

Le jour de début de chaque nuit détermine son tarif. La date de départ n'est pas une nuit facturable. Les valeurs sont modifiables et ne constituent pas des tarifs imposés aux plateformes. Prévoir un prix nul explicite distinct d'un prix non renseigné.

### 3.2 Commissions par plateforme

Étendre le système dynamique de plateformes existant : taux configurable par plateforme, y compris les plateformes ajoutées ultérieurement. Présenter ces paramètres dans Tarification sans dupliquer leur source de vérité.

| Plateforme | Taux indicatif |
|---|---:|
| Booking | 15 % |
| Airbnb | 15,5 % |
| Direct | 0 % |

Ces taux sont des hypothèses de configuration, pas des taux contractuels confirmés. Vérifier les factures, le modèle de commission Airbnb et l'éventuelle TVA sur les frais avant utilisation réelle. Permettre de corriger le montant exact de commission par réservation. Ne pas coder ces taux en dur dans les calculs.

### 3.3 Taxe de séjour

Prévoir une configuration modifiable : mode proportionnel ou forfaitaire, taux de base, majorations, plafond applicable, tarif fixe le cas échéant, année/période de validité et collecteur (plateforme ou hébergeur). Les mineurs sont exonérés ; le nombre d'occupants servant au calcul proportionnel peut inclure les mineurs et bébés, indépendamment des règles de capacité de l'application.

Pour Bouconville-Vauclair, l'hypothèse précédemment évoquée pour un meublé non classé en 2026 est un taux de 5 %, majoration départementale de 10 %, plafond de base de 4,60 € (soit 5,06 € après majoration). **Ces valeurs, le classement du gîte, l'assiette, les exonérations et les règles d'arrondi doivent être vérifiés avant activation.** Source à consulter : https://chemindesdames.taxesejour.fr/. Ne pas considérer ces valeurs comme validées ni les appliquer rétroactivement à d'autres années.

Permettre la saisie du montant réel communiqué par la plateforme et distinguer taxe non renseignée, nulle et collectée. La taxe n'est jamais un revenu. Ne pas bloquer la saisie d'un séjour historique si le calcul automatique de taxe n'est pas disponible.

## 4. Création et modification d'une réservation

Ajouter une section « Tarification » au formulaire et aux détails de réservation, éditable indépendamment des autres informations si compatible avec l'architecture actuelle.

- Récupérer les valeurs par défaut de la configuration et de la plateforme sélectionnée.
- Calculer automatiquement le nombre de nuits semaine/week-end à partir des dates du séjour.
- Permettre de modifier les deux tarifs, le ménage, les prestations complémentaires, les remises commerciales (pourcentage ou montant), la commission et la taxe.
- Prévoir un mode de calcul automatique et une saisie des montants réels de la plateforme pour les promotions, tarifs variables et séjours historiques. Ne pas déduire deux fois une remise déjà intégrée dans le montant réel.
- Afficher la base de calcul de la commission ; par défaut estimation sur le CA brut, avec correction manuelle si l'assiette ou les frais réels diffèrent.
- En cas de changement de plateforme ou de dates, recalculer les valeurs dérivées mais ne pas écraser silencieusement les montants saisis manuellement. Définir et présenter le comportement avant implémentation.
- Réutiliser les options d'hébergement existantes sans leur attribuer automatiquement un prix. Les prestations complémentaires peuvent être saisies séparément dans ce lot.

### 4.1 Synthèse du séjour

Afficher : détail des nuits semaine/week-end, tarifs unitaires, remise, ménage, prestations, CA brut, taxe de séjour, total du séjour avec taxe (hors frais voyageurs non connus), commission, revenu net attendu et encaissement attendu avec taxe si collectée par l'hébergeur.

Exemple de contrôle : 1 nuit à 129 € + 2 nuits à 149 € + 70 € de ménage = 497 € de CA ; commission de 15 % = 74,55 € ; revenu net = 422,45 €, hors taxe et autres frais.

### 4.2 Historisation

Enregistrer dans chaque réservation un instantané des tarifs, taux, montants, remises, règles fiscales utilisées et éventuelles corrections manuelles. Modifier les paramètres ne doit jamais modifier les anciennes réservations. Les montants calculés et saisis doivent être distinguables. Pour un séjour passé, les tarifs actuels ne sont que des suggestions à confirmer ou remplacer par les valeurs historiques réelles.

## 5. Suivi des versements

Dans les détails, afficher revenu net attendu, montant encaissé, restant à encaisser, date(s) de versement et collecteur de taxe.

Prévoir plusieurs versements par réservation pour les acomptes, soldes et paiements partiels. Chaque versement comporte un montant, une date et, si nécessaire, la part de taxe incluse. Prévoir la correction des saisies et signaler les écarts ; définir le traitement des remboursements avant implémentation. Ne jamais supposer qu'un séjour terminé est payé.

Statuts financiers calculés indépendamment du statut du séjour :

- Non renseigné : tarification absente ou incomplète.
- En attente : revenu attendu connu, aucun versement reçu.
- Partiellement encaissé : versements inférieurs au montant attendu.
- Encaissé : montant attendu intégralement reçu (traiter explicitement les séjours gratuits et les trop-perçus).

## 6. Menu principal — Revenus

Ordre : Accueil, Calendrier, Réservations, **Revenus**, Paramètres. Adapter la navigation desktop et mobile sans refonte graphique. Réutiliser les couleurs dynamiques des plateformes et les composants existants.

### 6.1 Revenus mensuels

- Filtre par année et par plateforme (toutes par défaut).
- Deux modes : revenus nets d'activité et encaissements réels. Ne jamais mélanger ces deux notions.
- Graphique en barres sur les douze mois, avec montants en euros, mois sans activité à zéro et infobulles.
- Graphique de répartition par plateforme (anneau ou équivalent), montants et pourcentages ; gérer les données vides.
- Cartes de synthèse : total annuel et moyenne mensuelle (total annuel / 12, libellé explicite).
- Les graphiques et indicateurs doivent être calculés à partir des mêmes données et filtres, sans chiffres codés en dur.

### 6.2 Total des revenus

Toutes années confondues, indépendamment du filtre annuel : CA brut, commissions et frais, revenus nets cumulés, encaissements nets de taxe, restant à encaisser. Distinguer les revenus des séjours futurs et les revenus déjà réalisés ; ne pas présenter une prévision comme un versement.

### 6.3 Indicateurs complémentaires

Sur la période sélectionnée, afficher :

| Indicateur | Définition |
|---|---|
| Prix moyen par nuit (ADR) | Montant des nuitées remisées / nuits correspondantes |
| Revenu net par séjour | Revenu net / nombre de séjours concernés |
| RevPAR adapté au gîte | Montant des nuitées remisées / nuits disponibles |
| Taux d'occupation | Nuits réservées / nuits disponibles |
| Commissions cumulées | Frais de plateforme sur la période |
| Revenus futurs | Revenu net attendu des séjours à venir |

Définir les dénominateurs et le périmètre temporel de façon cohérente. En l'absence de gestion des indisponibilités, utiliser les nuits calendaires et le préciser ; ne pas introduire un module de blocage de dates dans ce lot. En cas de dénominateur nul, afficher « — ». Les indicateurs d'occupation et de prix moyen doivent signaler les données financières manquantes si elles affectent le calcul.

### 6.4 Performance des plateformes

Tableau comparatif dynamique : nombre de réservations, nuits, CA brut, commissions, revenus nets, revenu net par séjour, revenu net par nuit. Appliquer le filtre annuel et préciser les règles de comptage des séjours à cheval sur deux périodes. Utiliser les plateformes configurées, y compris les anciennes plateformes désactivées qui possèdent un historique.

### 6.5 Export, impression et partage

Réutiliser les actions existantes de MonPtiSéjour : export CSV, impression, partage. Respecter les filtres et le périmètre de chaque section, afficher la période et le mode de calcul, éviter d'exporter des données personnelles inutiles. Prévoir un CSV compatible avec les usages français et protéger contre les injections de formules.

## 7. Règles d'affectation temporelle

**Revenus d'activité :** répartir les nuitées selon leur date réelle et leur prix applicable. Répartir ménage, prestations, remises globales et commissions au prorata des nuits (ou selon leur affectation explicite si disponible). Garantir que la somme des allocations en centimes correspond exactement au total du séjour ; documenter l'attribution des centimes résiduels.

**Encaissements :** affecter chaque versement à sa date réelle, indépendamment des dates de séjour. Exclure la taxe de séjour du revenu encaissé.

Exemple : séjour du 29 décembre au 3 janvier = cinq nuits, trois en décembre et deux en janvier. Un versement intégral le 5 janvier apparaît uniquement dans les encaissements de janvier.

Utiliser les dates civiles locales de l'hébergement pour éviter les décalages de jour liés aux fuseaux horaires. Distinguer séjours passés, en cours et futurs. Les réservations annulées ne doivent pas contribuer aux revenus prévisionnels ; le traitement des sommes conservées/remboursées doit être arbitré en cohérence avec la politique actuelle de suppression des réservations.

## 8. Compatibilité, intégrité et architecture

- Étendre le modèle de réservation et les paramètres sans casser les sauvegardes existantes, même si aucune réservation réelle n'est actuellement enregistrée.
- Une ancienne réservation sans tarification reste valide et porte le statut « Non renseigné ». Aucun revenu fictif ni rétrocalcul silencieux. Afficher le nombre de réservations financières incomplètes et un état vide pertinent.
- Préserver les données existantes, la clé LocalStorage, les règles de capacité, les dates, les horaires, les options et les fonctionnalités actuelles.
- Centraliser les calculs dans des fonctions métier pures et testables, indépendantes de React et du stockage. Ne pas dupliquer les calculs dans les graphiques et formulaires.
- Préparer la future persistance Azure Table Storage via les abstractions existantes ou prévues, sans implémenter le backend ni déployer de ressources Azure dans ce lot.
- Valider les montants, pourcentages, dates, valeurs manquantes et incohérences ; aucun NaN ni total négatif non justifié. Prévoir les migrations et le versionnement des sauvegardes selon les conventions du projet.
- Respecter les règles de sécurité, confidentialité et qualité du dépôt. Pas de nouvelle dépendance sans justification et validation ; privilégier les composants existants.

## 9. Roadmap proposée

*Découpage initial de la spécification ; découpage en vigueur : ROADMAP.md (révisé le 7 décembre 2026, section 12.6).*

À intégrer dans ROADMAP.md après validation explicite du plan. Terminer la stabilisation V0.2.8.x avant le nouveau lot, sauf décision contraire du propriétaire.

| Version | Périmètre |
|---|---|
| V0.2.9.0 | Paramètres de tarification et fondations du modèle financier |
| V0.2.9.1 | Calcul financier, formulaire et synthèse des réservations |
| V0.2.9.2 | Détails financiers, corrections et suivi des versements |
| V0.2.9.3 | Menu Revenus, filtres, graphiques et totaux |
| V0.2.9.4 | Indicateurs et comparaison des plateformes |
| V0.2.9.5 | Export, impression et partage |
| V0.2.9.6 | Recette fonctionnelle, sécurité, non-régression et validation |
| V0.3.x | Backend Azure (hors périmètre de cette spécification) |

La gestion des dépenses, de la rentabilité réelle, de la fiscalité, des paiements automatisés et des intégrations Airbnb/Booking est hors périmètre.

## 10. Critères d'acceptation et tests

- Séjours semaine, week-end, mixtes, à cheval sur deux mois/années et changement d'heure ; date de départ exclue.
- Remises nulles, en montant et en pourcentage ; commission nulle, modifiée et réelle ; ménage et prestations facultatifs ; exemple chiffré de la section 4.1.
- Taxe forfaitaire/proportionnelle, exonérations, plafonds et collecteurs après validation des règles fiscales ; taxe exclue des revenus.
- Historisation : changement de paramètres sans effet sur les réservations existantes ; saisie d'un séjour passé avec ses tarifs réels.
- Versements multiples, partiels, complets, écarts, dates distinctes du séjour et taxe incluse.
- Cohérence exacte entre synthèses, graphiques, tableaux et exports ; allocations intermensuelles sans perte de centime ; filtres et états vides.
- Compatibilité des sauvegardes antérieures, import/export et restauration ; données financières absentes sans erreur.
- Non-régression des fonctionnalités existantes et affichage responsive PC/smartphone.
- Exécuter les contrôles de formatage, lint, typecheck, tests, build et qualité disponibles ; documenter les résultats réellement obtenus.

## 11. Première intervention demandée à Claude Code

Ne pas commencer immédiatement l'implémentation. Lire cette spécification et le référentiel du dépôt, puis :

1. Vérifier l'état réel du code, de Git et de la roadmap V0.2.8.x.
2. Identifier les impacts sur le modèle de données, les paramètres, les formulaires, la navigation, les sauvegardes et les tests.
3. Proposer le modèle financier, les règles de calcul, les maquettes cohérentes avec l'interface actuelle et le découpage technique par version.
4. Identifier les arbitrages restants : taxe et commissions réelles, mode de saisie manuelle, arrondis, remboursements/annulations, changements de dates et de plateforme, périmètre exact des indicateurs.
5. Proposer les mises à jour de PROJECT.md, ROADMAP.md et des documents de recette, sans les appliquer avant accord.
6. Fournir un plan d'action, les risques et les critères de validation de chaque lot.

Attendre la validation explicite du propriétaire avant toute modification. Ne pas modifier le code, les dépendances, les documents de référence, ni réaliser de commit/push pendant cette première analyse. Communiquer en français et distinguer constats vérifiés, hypothèses et propositions.

## 12. Complément du 7 décembre 2026 — réservations réelles, TVA et taxe de séjour

Complément issu de l'analyse de deux réservations réelles (Airbnb et Booking). Il précise les sections 3.2, 3.3 et 4 sans modifier le périmètre. Décisions C1 à C8 validées par le propriétaire le 7 décembre 2026 (détail dans PROJECT.md).

### 12.1 Commission des plateformes

- Paramètres par plateforme, modifiables dans chaque réservation : commission HT, TVA sur commission ; le **taux TTC** (HT × (1 + TVA)) est **uniquement informatif** (C1).
- Calcul : commission HT = taux × assiette, arrondie au centime ; TVA = taux × commission HT arrondie, arrondie au centime ; TTC = HT + TVA. Ne jamais appliquer le taux TTC : 247,60 € × 18,6 % = 46,05 €, alors qu'Airbnb facture 46,06 € (38,38 + 7,68).
- Assiette par défaut : CA brut (nuitées remisées + ménage + prestations) (C2). Confirmée pour Airbnb (nuitées remisées + ménage) ; **à confirmer** pour les prestations complémentaires et pour Booking.
- Frais de traitement des paiements : champ « Autres frais ».
- Commission réelle TTC (C3) : prioritaire sur le calcul ; montant théorique conservé et affiché pour comparaison (écart) ; aucune ventilation HT/TVA reconstituée lorsque seul le TTC est connu ; 0 € est une valeur valide, distincte de « non renseigné ». Les montants réels HT et TVA restent saisissables séparément.
- Valeurs confirmées pour Airbnb : 15,5 % HT, TVA 20 %, 18,6 % TTC. Valeurs Booking (15 % HT, TVA 20 %) : **hypothèses à confirmer** (C7).

### 12.2 Taxe de séjour proportionnelle (meublé de tourisme non classé)

Règle confirmée par une réservation Booking réelle (source : https://heraultmediterranee.taxesejour.fr/ ; valeurs locales : https://chemindesdames.taxesejour.fr/, à vérifier chaque année).

1. Montant des nuitées après remises commerciales, nuit par nuit (le ménage est exclu).
2. Prix par occupant et par nuit = prix de la nuit / nombre d'occupants (adultes + enfants + bébés) (C5).
3. Application du taux communal (5 %).
4. Plafond par personne et par nuit (4,60 € en 2026, avant majoration), appliqué à chaque nuit.
5. Majoration départementale (10 %), soit un taux effectif de 5,5 % et un plafond majoré de 5,06 €.
6. Multiplication par le nombre de personnes non exonérées, pour chaque nuit.
7. Arrondi du total au centime (0,5 vers le haut), sans arrondi intermédiaire (calcul exact en entiers).

Exonérations : enfants et bébés par défaut ; nombre de personnes exonérées modifiable dans chaque réservation, entre 0 et le nombre d'occupants. Les règles de capacité de l'hébergement restent inchangées. Taux, majoration et plafond sont paramétrables **par année d'application** ; chaque nuit utilise la règle de son année ; sans règle pour une année, la taxe n'est pas calculable (signalé). Statuts de la taxe : calculée, montant réel (prioritaire, communiqué par la plateforme), aucune (0 €), non renseignée. La taxe n'est jamais un revenu.

Collecteur : plateforme ou hébergeur. Collecteur non renseigné : revenu net calculable, encaissement attendu taxe incluse **indéterminé**, aucune hypothèse automatique. Collecteur Booking : à confirmer.

### 12.3 Historisation et précision

- Instantané dans chaque réservation : tarifs, taux de commission et de TVA, règles de taxe utilisées, montants réels. Une modification des paramètres globaux ne recalcule jamais une réservation existante.
- Une modification volontaire d'une réservation (dates, voyageurs, tarifs) recalcule les montants théoriques à partir des paramètres **enregistrés dans la réservation** ; « Réappliquer les tarifs actuels » (avec confirmation) met à jour l'instantané.
- Les montants réels saisis ne sont jamais écrasés silencieusement : ils sont conservés et signalés « à vérifier ».
- Montants en centimes entiers ; taux en points de base ; taxe calculée en arithmétique entière exacte ; arrondi propre à chaque calcul ; totaux cohérents avec le détail. Montants calculés, montants réels confirmés et montants encaissés distingués.

### 12.4 Cas de test — réservation Airbnb réelle

Du 27/11/2026 au 29/11/2026, 2 nuits à 111,00 €, remise 20 %, ménage 70,00 €, commission 15,5 % HT, TVA 20 %.

| Indicateur | Montant |
|---|---:|
| Nuitées avant remise | 222,00 € |
| Remise | 44,40 € |
| Nuitées après remise | 177,60 € |
| CA brut | 247,60 € |
| Commission HT | 38,38 € |
| TVA sur commission | 7,68 € |
| Commission TTC | 46,06 € |
| Revenu net | 201,54 € |

Taxe de séjour non visible sur le justificatif : non validée pour ce cas.

### 12.5 Cas de test — réservation Booking réelle

Du 29/12/2026 au 31/12/2026, 2 nuits à 111,00 €, remise 20 %, ménage 70,00 €, 2 adultes, 3 enfants mineurs, 0 bébé, taux communal 5 %, majoration 10 %.

| Indicateur | Montant |
|---|---:|
| Nuitées avant remise | 222,00 € |
| Remise | 44,40 € |
| Nuitées après remise | 177,60 € |
| CA brut | 247,60 € |
| Taxe de séjour | 3,91 € |
| Total facturé au voyageur | 251,51 € |

Vérification : 88,80 € / 5 occupants = 17,76 € ; × 5,5 % = 0,9768 € par adulte et par nuit ; × 2 adultes × 2 nuits = 3,9072 € ; arrondi : 3,91 €. Commission Booking, TVA, assiette et frais de paiement : à confirmer à réception des justificatifs. Ce cas ne valide pas toutes les situations fiscales (notamment les tarifs différents selon les nuits, couverts par des tests du calcul).

### 12.6 Découpage révisé (C8)

| Version | Périmètre |
|---|---|
| V0.2.9.3 | Taxe de séjour calculée, commission HT/TVA/TTC et commission réelle TTC (format de données 6) |
| V0.2.9.4 | Menu Revenus : filtres, graphiques, totaux, exports, impression et partage |
| V0.2.9.5 | Harmonisation des filtres (ajout du 7 décembre 2026, hors spécification) |
| V0.2.9.6 | Indicateurs et comparaison des plateformes, avec exports, impression et partage |
| V0.2.9.7 | Recette fonctionnelle, sécurité, non-régression, performances et validation |

Tests complémentaires exigés : les deux réservations réelles, un bébé, uniquement des personnes exonérées, plafond appliqué, tarifs différents selon les nuits, commission réelle différente et égale à zéro, collecteur non renseigné, paramètres globaux modifiés sans effet sur l'historique, modification d'une réservation avec montants réels, migration depuis le format précédent.
