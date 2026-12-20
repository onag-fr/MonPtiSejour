# CONFIDENTIALITE.md — Données personnelles

Préparation du constat AUD-06 (V0.2.8.5, 6 décembre 2026). Ce document décrit les données personnelles traitées par MonPtiSéjour, où elles se trouvent aujourd'hui, les risques et les exigences à satisfaire avant tout usage en production. Il ne constitue pas un avis juridique ; les obligations RGPD applicables aux propriétaires (responsables du traitement) sont à confirmer.

**Statut : AUD-06 reste ouvert.** Il sera clôturé avec le backend (authentification, autorisation, chiffrement, sauvegardes). Tant que ces mesures n'existent pas, l'application reste un prototype local : ne pas la présenter comme prête à traiter des données réelles en production.

## 1. Données traitées

| Catégorie | Champs | Remarques |
|---|---|---|
| Voyageurs | Nom du voyageur | Identifie une personne |
| Séjour | Dates et horaires, plateforme, référence de réservation | La référence permet de retrouver la réservation sur la plateforme |
| Composition | Nombres d'adultes, d'enfants, de bébés, de véhicules | Présence d'enfants et de bébés |
| Prestations | Options choisies, mode d'accueil | |
| Notes libres | Texte saisi librement (5 000 caractères maximum) | **Risque principal** : peut contenir des données sensibles (santé, régime, situation personnelle) ou des coordonnées |
| Hébergement | Nom, logo, couleurs, URL de gestion des plateformes | Pas de donnée sur les voyageurs |
| Tâches de l’hébergement (V0.9.3.0) | Intitulés (150 caractères), descriptions (5 000 caractères, liens compris), catégories, état et dates de création, de modification et de réalisation | Sans lien avec les réservations ni les voyageurs ; texte libre : règle d’usage, n’y saisir aucune donnée de voyageur. Conservées jusqu’à leur suppression par un propriétaire (tâches terminées comprises), non anonymisées. Jamais dans les journaux ni la télémétrie (identifiants seuls), jamais imprimées ni exportées ; incluses dans les sauvegardes |
| Préparation de l’hébergement (V0.9.2.0) | Checklist par défaut (catégories et tâches) ; checklist de chaque réservation : tâches copiées, tâches spécifiques saisies librement (150 caractères), cases cochées et dates de réalisation | La checklist par défaut ne concerne pas les voyageurs. Les tâches spécifiques sont du texte libre et peuvent contenir un prénom ou un besoin particulier (« lit bébé pour … ») : rattachées à une réservation, ce sont des données personnelles. Jamais dans les journaux ni la télémétrie (identifiants seuls), jamais imprimées ni exportées ; incluses dans les sauvegardes |
| Finances (V0.2.9.x) | Tarification, commission, taxe de séjour, versements (montants, dates, libellés et motifs de remboursement) par réservation ; montants dans l’impression et le CSV du détail, jamais dans le partage ; libellés des versements dans l’impression seulement | Rattachées à un voyageur nommé : données personnelles (revenus des propriétaires, motifs de remboursement). Les exports de revenus (synthèse, détail, indicateurs, comparaison) sont agrégés : ni nom, ni référence, ni note, ni date de séjour ; seuls les noms de plateformes y figurent |

Aucune adresse électronique, aucun numéro de téléphone, aucune donnée de paiement ne figure dans le modèle de données. Les notes libres peuvent néanmoins en contenir.

## 2. Emplacements des données (état V0.2.9.7)

| Emplacement | Contenu | Protection actuelle |
|---|---|---|
| Stockage du navigateur (LocalStorage, clé `lcds-host-manager-v1`) | Toutes les données | Aucune : en clair, lisible par toute personne ayant accès à la session du navigateur |
| Copie avant migration (`…:avant-migration-format-N`) | Données au format précédent | Idem ; conservée sans limite de durée |
| Stockage de démonstration (`…:demonstration`) | Données fictives uniquement | Sans objet |
| Depuis V0.4.6.0 | Aucune donnée métier écrite dans le navigateur ; les anciennes données ci-dessous ne sont plus lues que pour être téléchargées, importées sur le serveur ou supprimées (rubrique Sauvegarde, bandeau tant qu'elles existent) | Purge sur action explicite de l'utilisateur, double confirmation |
| Stockage du mode serveur (`…:serveur`, V0.4.2.0) | Réservations saisies en mode serveur et copie des paramètres du serveur en 0.4.2 ; depuis V0.4.3.0, ni lu ni écrit (aucune donnée métier dans le navigateur en mode serveur), laissé intact | Idem stockage du navigateur ; mode de développement, sans donnée réelle ; purge en 0.4.6 |
| Sauvegardes JSON téléchargées | Toutes les données | Fichier non chiffré, là où l'utilisateur l'enregistre (y compris dossiers synchronisés OneDrive, Google Drive…) ; depuis V0.4.5.0, avertissement d'ADR-069 confirmé avant chaque téléchargement (deux modes) ; en mode serveur, fichiers produits par le serveur |
| Export des données brutes (écran de récupération) | Contenu brut du stockage | Fichier non chiffré |
| Exports CSV, impression, partage, copie, e-mail | Données d'une section, référence et notes incluses (décision du propriétaire, V0.2.8.4) ; montants du détail dans l’impression et le CSV | Aucune ; transitent par le presse-papiers ou la messagerie. Protection contre les formules dans les CSV, y compris les noms de plateformes des exports de revenus (test V0.2.9.7) |
| Suivi des versements désactivé (V0.2.9.6) | Versements déjà saisis | Conservés dans le stockage et les sauvegardes, seulement masqués à l’écran et dans les exports : désactiver le réglage ne supprime rien |
| Réseau | Aucune donnée envoyée : application statique sans serveur ni service tiers (graphiques dessinés localement, sans bibliothèque ni service externe) | Accès au poste de développement en HTTP non chiffré sur le réseau local |

## 3. Risques actuels

- Appareil perdu, volé ou partagé : données lisibles sans authentification.
- Extensions du navigateur ayant accès aux pages : lecture possible du stockage.
- Sauvegardes et exports conservés indéfiniment, parfois synchronisés dans un service de stockage en ligne.
- Notes libres contenant des données sensibles non nécessaires.
- Données financières (revenus, commissions, remboursements) rattachées aux voyageurs : mêmes risques que les autres données, avec un intérêt particulier pour un tiers (revenus des propriétaires).
- Aucune durée de conservation : les séjours anciens restent indéfiniment.
- Aucun journal des accès ni des modifications.

## 4. Règles d'usage recommandées dès maintenant

1. Utiliser l'application sur un appareil personnel verrouillé, jamais sur un poste partagé.
2. Notes libres : aucune restriction de contenu (décision des propriétaires, 6 décembre 2026) ; rester attentif au fait qu'elles figurent dans les exports et les sauvegardes.
3. Conserver les sauvegardes dans un dossier non partagé et supprimer les anciennes ; éviter les dossiers synchronisés publics.
4. Partager ou exporter le détail d'une réservation uniquement avec les personnes concernées (référence et notes incluses).
5. Utiliser `npm run dev:demo` (données fictives) pour toute démonstration.

## 5. Exigences pour la clôture d'AUD-06 (backend Azure)

| Domaine | Exigence |
|---|---|
| Authentification | Compte individuel par propriétaire, authentification multifacteur (Easy Auth Entra ID, mécanismes Entra gratuits s'ils suffisent ; décision AB10 du 14 décembre 2026) |
| Autorisation | Contrôles côté serveur : utilisateurs affectés à l'application et liste des identités autorisées vérifiée par le backend, un seul niveau d'autorisation. Application strictement mono-hébergement : l'isolement est celui de l'instance (ADR-021) |
| Transport | HTTPS uniquement, en-têtes de sécurité |
| Stockage | Chiffrement au repos ; hébergement Azure dans la région **France Central** (décision des propriétaires) |
| Sauvegardes | Automatiques, chiffrées au repos (Azure Storage), compte dédié en France South, restauration testée ; sauvegardes locales JSON chiffrées ou supprimées au profit du serveur. **Amendée le 14 décembre 2026 (AB22, ADR-069)** : l'export manuel JSON reste non chiffré, sans chiffrement applicatif ; avertissement explicite avant le téléchargement (« Ce fichier de sauvegarde peut contenir des données personnelles et financières. Il n'est pas chiffré. Veillez à le conserver dans un emplacement sécurisé et à le supprimer lorsqu'il n'est plus nécessaire. ») ; réponses de téléchargement non mises en cache ; téléchargement tracé |
| Journalisation | Traçabilité technique dans Application Insights (décision AB09 du 14 décembre 2026) : pour les opérations sensibles, identifiant Entra de l'utilisateur (donnée personnelle pseudonymisée), type d'opération, identifiant technique de la ressource, date et heure, résultat, identifiant de corrélation ; aucun contenu de réservation, nom, montant, jeton ni secret ; rétention 30 jours, sans échantillonnage volontaire. Ni table d'audit, ni interface de consultation, ni historique des modifications |
| Conservation | **24 mois après le départ** (décision des propriétaires), puis anonymisation automatique des noms, références et notes, idempotente et reprenable (V0.3.6.0, AB13) ; règles détaillées à valider avant implémentation (section 8) ; purge des copies avant migration et du stockage local lors du retrait du LocalStorage métier (V0.4.6.0), la production étant initialisée à vide sans migration automatique (AB05) |
| Droits des personnes | Recherche, export et suppression des données d'un voyageur ; modalités à préciser avec les règles de conservation (AB13) |
| Minimisation | Champs strictement nécessaires ; notes libres sans restriction de contenu (décision des propriétaires) |
| Sous-traitance | Contrat de sous-traitance avec l'hébergeur (Microsoft Azure) ; registre des traitements tenu par les propriétaires |
| Information | Mention d'information des voyageurs (conditions de réservation directe, règlement intérieur) |

## 6. Décisions des propriétaires

| Sujet | Décision | Date |
|---|---|---|
| Durée de conservation | 24 mois après le départ, puis anonymisation des noms, références et notes | 6 décembre 2026 |
| Contenu des notes libres | Aucune restriction | 6 décembre 2026 |
| Région d’hébergement | Azure France Central | 6 décembre 2026 |
| Personnes ayant accès aux données | Les deux propriétaires uniquement, un seul niveau d'autorisation, sans référentiel applicatif des utilisateurs (AB10) | 14 décembre 2026 |
| Journalisation | Pas d'audit métier ; traçabilité technique dans Application Insights, 30 jours (AB09) | 14 décembre 2026 |
| Sauvegardes du serveur | Compte dédié en France South, séparation régionale volontaire (AB11) | 14 décembre 2026 |
| Export manuel des sauvegardes | Fichier JSON non chiffré conservé, avec avertissement avant le téléchargement ; pas de chiffrement applicatif pour le moment (AB22) | 14 décembre 2026 |
| Règles d'anonymisation | 24 mois après le départ ; nom remplacé, référence, notes et libellés des versements effacés, mode d'accueil réinitialisé, motif d'un remboursement remplacé ; dates, composition, options, tarification et montants conservés (D3) | 17 décembre 2026 |
| Droits des personnes | Anonymisation anticipée d'une réservation sur demande ; recherche par nom et export avec l'interface en 0.4.x (D4) | 17 décembre 2026 |

La conservation de 24 mois sera mise en œuvre côté serveur avec le backend (V0.3.x) ; le prototype local ne supprime ni n’anonymise rien automatiquement.

## 7. Mesures appliquées dans le prototype

- V0.2.8.1 : validation et limites des données importées, écran de récupération sans écrasement.
- V0.2.8.5 : installation réelle vide, données de démonstration isolées dans un stockage distinct ; mention dans la rubrique Sauvegarde : le fichier contient des données personnelles non chiffrées.
- V0.2.9.x : exports de revenus agrégés sans donnée de voyageur ; montants jamais dans le partage (B7) ; limites des données financières à l’import (100 versements par réservation, montants ≤ 1 000 000 €, libellés ≤ 200 caractères, 50 règles de taxe) ; aucune donnée financière fictive dans l’installation réelle.
- V0.2.9.7 (revue) : contenu des exports vérifié dans le code et par les tests (`sectionExport.test.ts`, `revenueExport.test.ts`) ; restauration des sauvegardes de chaque format (1 à 7) testée de bout en bout (`compatibility.test.ts`). Aucun changement de mesure : AUD-06 reste ouvert jusqu’au backend.

## 8. Cible backend : anonymisation et droits des personnes (à valider, AB13)

**Règles validées le 17 décembre 2026 (décisions D3 et D4) et mises en œuvre côté serveur en V0.3.6.0** : propositions ci-dessous retenues telles quelles ; seules les obligations légales de conservation restent à vérifier par les propriétaires. Le prototype local n'anonymise toujours rien. Points (propositions retenues entre parenthèses) :

- Point de départ du délai de 24 mois (date de départ du séjour, conformément à la décision du 6 décembre 2026).
- Données anonymisées (nom du voyageur, référence de réservation, notes, mode d'accueil, libellés et motifs des versements) ; depuis V0.9.2.0 (arbitrage P11, validé le 20 décembre 2026), la checklist de préparation de la réservation est supprimée (tâches spécifiques en texte libre, aucune valeur d’exploitation après 24 mois).
- Notes et champs libres (effacés plutôt que filtrés, faute de pouvoir détecter leur contenu).
- Données conservées (dates, plateforme, composition, options, tarification, versements : nécessaires aux revenus et aux indicateurs, sans nom).
- Obligations légales de conservation (comptables, fiscales, taxe de séjour) : à vérifier par les propriétaires ; elles peuvent imposer de conserver certains montants plus longtemps, sans identité.
- Droits des personnes (recherche par nom ou référence, export du détail, suppression ou anonymisation anticipée sur demande).
- Sauvegardes : une sauvegarde peut contenir pendant sa rétention (12 mois au plus pour les mensuelles) des données d'une réservation anonymisée depuis.
- Restauration et import : risque de réapparition de données personnelles (anonymisation exécutée immédiatement après toute restauration ou import, avant la levée de la maintenance).

## 9. État en production (V0.9.0.0, 18 décembre 2026)

Environnement de production provisionné, recetté sur des données fictives puis remis à vide ; **aucune donnée réelle** à cette date. Preuves détaillées : TECHNICAL_AUDIT.md (AUD-06, qui reste ouvert, décision C2).

| Exigence (section 5) | État |
|---|---|
| Authentification, autorisation | En place et vérifiées : Easy Auth Entra ID, MFA, affectation obligatoire, deux identités autorisées (Easy Auth et backend) |
| Transport | En place : HTTPS, TLS 1.2, HSTS, domaine `monptisejour.fr` avec certificat |
| Stockage | En place : Azure Storage en France Central, chiffré au repos, sans clé partagée, réseau limité à l'application |
| Sauvegardes | En place : compte distinct en **North Europe** (France South indisponible pour l'abonnement, ADR-009 ; données hors de France mais dans l'Union européenne), restauration et import vérifiés ; export manuel non chiffré précédé de l'avertissement (AB22) |
| Journalisation | En place : traçabilité technique sans donnée personnelle ni montant, vérifiée sur les journaux de production |
| Conservation | En place : anonymisation à 24 mois et anticipée ; navigateur sans données métier |
| Sous-traitance, registre, information des voyageurs | **À faire par les propriétaires avant la première saisie réelle (1.0.0.0)** |

**Mise en service de fait (18 décembre 2026)** : les propriétaires ont saisi l'ensemble de leurs données réelles en production, en limitant l'identité des voyageurs au **prénom** (minimisation). Ces données restent personnelles (prénom associé aux dates, au nombre de voyageurs, aux montants et aux notes). AUD-06 reste ouvert : contrat de sous-traitance, registre des traitements et information des voyageurs à finaliser en priorité ; sauvegardes automatiques et exports manuels contiennent désormais ces données ; anonymisation à 24 mois après le départ applicable aux séjours passés saisis.
