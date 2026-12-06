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

Aucune adresse électronique, aucun numéro de téléphone, aucune donnée de paiement ne figure dans le modèle de données. Les notes libres peuvent néanmoins en contenir.

## 2. Emplacements des données (état V0.2.8.5)

| Emplacement | Contenu | Protection actuelle |
|---|---|---|
| Stockage du navigateur (LocalStorage, clé `lcds-host-manager-v1`) | Toutes les données | Aucune : en clair, lisible par toute personne ayant accès à la session du navigateur |
| Copie avant migration (`…:avant-migration-format-N`) | Données au format précédent | Idem ; conservée sans limite de durée |
| Stockage de démonstration (`…:demonstration`) | Données fictives uniquement | Sans objet |
| Sauvegardes JSON téléchargées | Toutes les données | Fichier non chiffré, là où l'utilisateur l'enregistre (y compris dossiers synchronisés OneDrive, Google Drive…) |
| Export des données brutes (écran de récupération) | Contenu brut du stockage | Fichier non chiffré |
| Exports CSV, impression, partage, copie, e-mail | Données d'une section, référence et notes incluses (décision du propriétaire, V0.2.8.4) | Aucune ; transitent par le presse-papiers ou la messagerie |
| Réseau | Aucune donnée envoyée : application statique sans serveur ni service tiers | Accès au poste de développement en HTTP non chiffré sur le réseau local |

## 3. Risques actuels

- Appareil perdu, volé ou partagé : données lisibles sans authentification.
- Extensions du navigateur ayant accès aux pages : lecture possible du stockage.
- Sauvegardes et exports conservés indéfiniment, parfois synchronisés dans un service de stockage en ligne.
- Notes libres contenant des données sensibles non nécessaires.
- Aucune durée de conservation : les séjours anciens restent indéfiniment.
- Aucun journal des accès ni des modifications.

## 4. Règles d'usage recommandées dès maintenant

1. Utiliser l'application sur un appareil personnel verrouillé, jamais sur un poste partagé.
2. Ne saisir dans les notes que le nécessaire au séjour ; pas d'information de santé ni de coordonnées.
3. Conserver les sauvegardes dans un dossier non partagé et supprimer les anciennes ; éviter les dossiers synchronisés publics.
4. Partager ou exporter le détail d'une réservation uniquement avec les personnes concernées (référence et notes incluses).
5. Utiliser `npm run dev:demo` (données fictives) pour toute démonstration.

## 5. Exigences pour la clôture d'AUD-06 (backend Azure)

| Domaine | Exigence |
|---|---|
| Authentification | Compte individuel par propriétaire, authentification multifacteur |
| Autorisation | Contrôles côté serveur, isolement des données par hébergement |
| Transport | HTTPS uniquement, en-têtes de sécurité |
| Stockage | Chiffrement au repos, hébergement dans l'Union européenne |
| Sauvegardes | Automatiques, chiffrées, restauration testée ; sauvegardes locales JSON chiffrées ou supprimées au profit du serveur |
| Journalisation | Accès et modifications journalisés, sans données personnelles dans les journaux techniques |
| Conservation | Suppression ou anonymisation automatique des séjours après une durée à fixer ; purge des copies avant migration et du stockage local après migration vers le serveur |
| Droits des personnes | Recherche, export et suppression des données d'un voyageur |
| Minimisation | Champs strictement nécessaires ; avertissement sur les notes libres |
| Sous-traitance | Contrat de sous-traitance avec l'hébergeur (Microsoft Azure) ; registre des traitements tenu par les propriétaires |
| Information | Mention d'information des voyageurs (conditions de réservation directe, règlement intérieur) |

## 6. Décisions à prendre par les propriétaires

- Durée de conservation des séjours après le départ (proposition à discuter : 24 mois, puis anonymisation des noms, références et notes).
- Contenu autorisé des notes libres.
- Personnes ayant accès aux données (deux propriétaires, éventuels prestataires de ménage).
- Région d'hébergement Azure (France ou Europe de l'Ouest).

## 7. Mesures appliquées dans le prototype

- V0.2.8.1 : validation et limites des données importées, écran de récupération sans écrasement.
- V0.2.8.5 : installation réelle vide, données de démonstration isolées dans un stockage distinct ; mention dans la rubrique Sauvegarde : le fichier contient des données personnelles non chiffrées.
