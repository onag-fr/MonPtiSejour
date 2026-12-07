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
| Finances (V0.2.9.x) | Tarification, commission, taxe de séjour, versements (montants, dates, libellés et motifs de remboursement) par réservation ; montants dans l’impression et le CSV du détail, jamais dans le partage ; libellés des versements dans l’impression seulement | Rattachées à un voyageur nommé : données personnelles (revenus des propriétaires, motifs de remboursement). Les exports de revenus (synthèse, détail, indicateurs, comparaison) sont agrégés : ni nom, ni référence, ni note, ni date de séjour ; seuls les noms de plateformes y figurent |

Aucune adresse électronique, aucun numéro de téléphone, aucune donnée de paiement ne figure dans le modèle de données. Les notes libres peuvent néanmoins en contenir.

## 2. Emplacements des données (état V0.2.9.7)

| Emplacement | Contenu | Protection actuelle |
|---|---|---|
| Stockage du navigateur (LocalStorage, clé `lcds-host-manager-v1`) | Toutes les données | Aucune : en clair, lisible par toute personne ayant accès à la session du navigateur |
| Copie avant migration (`…:avant-migration-format-N`) | Données au format précédent | Idem ; conservée sans limite de durée |
| Stockage de démonstration (`…:demonstration`) | Données fictives uniquement | Sans objet |
| Sauvegardes JSON téléchargées | Toutes les données | Fichier non chiffré, là où l'utilisateur l'enregistre (y compris dossiers synchronisés OneDrive, Google Drive…) |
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
| Authentification | Compte individuel par propriétaire, authentification multifacteur |
| Autorisation | Contrôles côté serveur, isolement des données par hébergement |
| Transport | HTTPS uniquement, en-têtes de sécurité |
| Stockage | Chiffrement au repos ; hébergement Azure dans la région **France Central** (décision des propriétaires) |
| Sauvegardes | Automatiques, chiffrées, restauration testée ; sauvegardes locales JSON chiffrées ou supprimées au profit du serveur |
| Journalisation | Accès et modifications journalisés, sans données personnelles dans les journaux techniques |
| Conservation | **24 mois après le départ** (décision des propriétaires), puis anonymisation automatique des noms, références et notes ; purge des copies avant migration et du stockage local après migration vers le serveur |
| Droits des personnes | Recherche, export et suppression des données d'un voyageur |
| Minimisation | Champs strictement nécessaires ; notes libres sans restriction de contenu (décision des propriétaires) |
| Sous-traitance | Contrat de sous-traitance avec l'hébergeur (Microsoft Azure) ; registre des traitements tenu par les propriétaires |
| Information | Mention d'information des voyageurs (conditions de réservation directe, règlement intérieur) |

## 6. Décisions des propriétaires

| Sujet | Décision | Date |
|---|---|---|
| Durée de conservation | 24 mois après le départ, puis anonymisation des noms, références et notes | 6 décembre 2026 |
| Contenu des notes libres | Aucune restriction | 6 décembre 2026 |
| Région d’hébergement | Azure France Central | 6 décembre 2026 |
| Personnes ayant accès aux données | **À décider** (deux propriétaires, éventuels prestataires de ménage) | — |

La conservation de 24 mois sera mise en œuvre côté serveur avec le backend (V0.3.x) ; le prototype local ne supprime ni n’anonymise rien automatiquement.

## 7. Mesures appliquées dans le prototype

- V0.2.8.1 : validation et limites des données importées, écran de récupération sans écrasement.
- V0.2.8.5 : installation réelle vide, données de démonstration isolées dans un stockage distinct ; mention dans la rubrique Sauvegarde : le fichier contient des données personnelles non chiffrées.
- V0.2.9.x : exports de revenus agrégés sans donnée de voyageur ; montants jamais dans le partage (B7) ; limites des données financières à l’import (100 versements par réservation, montants ≤ 1 000 000 €, libellés ≤ 200 caractères, 50 règles de taxe) ; aucune donnée financière fictive dans l’installation réelle.
- V0.2.9.7 (revue) : contenu des exports vérifié dans le code et par les tests (`sectionExport.test.ts`, `revenueExport.test.ts`) ; restauration des sauvegardes de chaque format (1 à 7) testée de bout en bout (`compatibility.test.ts`). Aucun changement de mesure : AUD-06 reste ouvert jusqu’au backend.
