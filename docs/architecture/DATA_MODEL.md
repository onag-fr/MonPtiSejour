# Data Model

Mise à jour : 14 décembre 2026 (arbitrages AB03, AB04, AB05, AB08, AB19 à AB22 ; ADR-018, 061, 062, 067, 068, 069). Modèle physique cible du backend ; le modèle logique (types `Booking`, `Settings`, `PlatformConfig`, `BookingPricing`, `Payment`) est celui du code actuel, déplacé dans `shared` en 0.3.1.0.

## Principes

- Production initialisée à vide (ADR-023) : aucune migration automatique du LocalStorage, aucune reprise des données de test, aucune réservation fictive. L'import manuel d'un fichier de sauvegarde reste possible (format 7 compris, voir « Import »).
- Strictement mono-hébergement et mono-locataire : partitions fixes, sans clé d'hébergement.
- Dates locales `AAAA-MM-JJ`, heures `HH:mm`, fuseau de l'hébergement Europe/Paris (`clock.ts`) ; horodatages techniques en UTC (ISO 8601).
- Montants en centimes entiers (EUR), taux en points de base, valeur nulle distincte de l'absence (propriété non stockée = `null`).
- Propriétés plates (texte, nombre, booléen) ; structures imbriquées sérialisées en JSON.
- `schemaVersion` sur chaque entité ; propriétés techniques `createdAt` et `updatedAt` (UTC).
- Ni table de revenus, ni référentiel des voyageurs ou des utilisateurs, ni table d'audit.

## Tables

### Table `Configuration` — partition `CONFIGURATION`

| RowKey | Contenu |
|---|---|
| `SETTINGS` | Paramètres de l'hébergement en une seule entité : nom du produit et de l'hébergement, capacités, durée minimale, horaires, temps de préparation, couleurs, tarifs par défaut (`pricing_*`), règles de taxe de séjour (`touristTaxRulesJson`), suivi des versements (`trackPayments`), présence et type du logo (le logo lui-même est dans Blob Storage). |
| `PLATFORM_<id>` | Une plateforme : nom, couleur, état technique (Active, Désactivée, Supprimée, ADR-067), URL de gestion, taux de commission et de TVA (points de base), collecteur de taxe par défaut, position. |
| `OPTION_<id>` | Une option de l'hébergement : nom, état technique (Active, Désactivée, Supprimée), position. |
| `CONFIG_VERSION` | Marqueur de version de la configuration (ADR-018). |
| `SYSTEM` | Entité technique (AB20, ADR-068), avec son propre ETag : version du schéma, mode maintenance persistant (motif, date d'activation), identifiant et état d'une restauration, informations de reprise, date de dernière modification. Jamais modifiable directement par le frontend ; jamais écrasée par une restauration. |

Taille : l'entité `SETTINGS` reste très en dessous des limites (50 règles de taxe au plus, environ 3 000 caractères de JSON). Les plateformes sont des entités séparées parce que leur liste sérialisée pourrait dépasser 64 Kio (50 plateformes avec des URL de 2 000 caractères).

### Table `Planning` — partition `PLANNING`

| RowKey | Contenu |
|---|---|
| `RESERVATION_<id>` | Une réservation complète : séjour, voyageurs, véhicules, options (`optionIdsJson`), référence, accueil, notes, tarification et instantané financier (propriétés `pricing_*`, règles de taxe en `pricing_taxRulesJson`), versements (`paymentsJson`). |
| `SCHEDULE_VERSION` | Marqueur de version du planning (ADR-018), exclu des listes. |

Les noms des champs reprennent ceux du type `Booking` actuel (par exemple `platform` pour l'identifiant de plateforme), afin de réutiliser validations, calculs et tests.

### Blob Storage (compte métier)

- Conteneur privé `assets` : logo (`logo`), PNG, JPEG ou WebP de 2 Mo au plus (règle actuelle de `LogoPicker`), type vérifié sur le contenu.
- Aucun accès anonyme.

## Limites et contrôles avant écriture

| Contrainte | Valeur | Application |
|---|---|---|
| Entité | 1 Mio | Contrôle de la taille sérialisée (`entityErrors`, `tableStorageModel.ts`) |
| Propriété texte | 64 Kio (32 000 caractères UTF-16) | Notes (5 000 caractères), `paymentsJson`, `optionIdsJson`, règles de taxe |
| Propriétés | 252 par entité | Réservation : environ 50 propriétés |
| Transaction | 100 opérations, 4 Mio, une table, une partition | Voir « Transactions » |
| Clés | 1 Kio, sans `/ \ # ?` ni caractère de contrôle | Identifiants de 64 caractères au plus (`keyErrors`) |

**Versements (AB04, ADR-062)** : 50 versements par réservation au plus côté backend, par une borne propre au backend (AB21 ; la limite du prototype, 100, reste inchangée jusqu'à son harmonisation en 0.4.3.0), libellés de 200 caractères au plus. Au pire cas, `paymentsJson` atteint environ 16 500 caractères, sous la limite de 32 000. La taille réellement sérialisée est toujours validée avant écriture.

## Transactions et concurrence (ADR-018, ADR-039)

| Périmètre | Contrôle de concurrence |
|---|---|
| Configuration globale (paramètres, plateformes, options) | ETag de `CONFIG_VERSION`, mis à jour dans la même transaction que toute modification |
| Réservation individuelle | ETag de l'entité de réservation |
| Intégrité du planning | ETag de `SCHEDULE_VERSION` |
| État technique | ETag de `SYSTEM` |

Garanties validées le 14 décembre 2026 : refus des versions obsolètes, aucun écrasement silencieux, atomicité de la configuration, intégrité du planning, respect de la maintenance, cohérence suffisante entre les deux tables. Les mécanismes détaillés sont définis dans les lots d'implémentation, sans mécanisme distribué complexe non validé.

- **Planning** : toute création, modification ou suppression de réservation est une transaction de la partition `PLANNING`. Elle contient l'opération sur la réservation (avec If-Match sur son ETag, sauf création) et la mise à jour conditionnelle de `SCHEDULE_VERSION`.
  1. Lire le marqueur.
  2. Lire toutes les réservations et vérifier les chevauchements (dates et heures), les invariants et les avertissements.
  3. Écrire la transaction.
  4. Si le marqueur a changé, relire, revalider et rejouer, un nombre limité de fois, en conservant l'ETag fourni par le client.
- **Configuration** : toute modification (paramètres, plateforme, option) est une transaction de la partition `CONFIGURATION` incluant la mise à jour conditionnelle de `CONFIG_VERSION`. Le client fournit la version de configuration lue (If-Match). La rubrique Tarification met à jour en une seule transaction l'entité `SETTINGS`, au plus 50 plateformes et le marqueur (52 opérations au plus). Les plateformes et options sont modifiées une par une.
- **Mutex applicatif** : sérialise les écritures du processus pour éviter les nouvelles tentatives ; ce n'est jamais la seule garantie, puisque les marqueurs protègent aussi contre un second processus (redémarrage, chevauchement au déploiement).
- **Maintenance** : pendant une restauration, l'entité `SYSTEM` (ETag propre) interdit les écritures (503), y compris après un redémarrage du processus. En activant la maintenance, la restauration met aussi à jour les deux marqueurs : une écriture lancée avant l'activation échoue alors à sa transaction.
- **Sauvegarde cohérente** : lecture optimiste. Lire les deux marqueurs, lire les deux tables, relire les marqueurs et recommencer s'ils ont changé.
- **Références entre tables (AB19, ADR-067)** : une plateforme ou une option utilisée ne peut normalement pas être supprimée ; une suppression autorisée est logique (état Supprimée : invisible dans les paramètres, indisponible pour les nouvelles réservations, conservée pour les références). La suppression logique ne suffit pas seule contre la création concurrente d'une réservation : mécanisme complémentaire sans verrou distribué (piste : double vérification après écriture, l'élément repassant à l'état Désactivée en cas de référence) défini et testé en 0.3.3.0 et 0.3.4.0.
- **Désactivation** : toujours possible pour une plateforme ou une option ; les réservations historiques gardent leurs références et restent consultables.

## Finance

Le backend fait autorité et applique les fonctions partagées existantes (`finance.ts`, `money.ts`, `revenue.ts`) :

- instantané des règles historiques, sans recalcul silencieux lors d'un changement des paramètres ;
- montants réels distincts des montants théoriques ;
- zéro valide, distinct de l'absence ;
- commission HT, puis TVA, puis TTC, sans ventilation reconstituée ;
- taxe de séjour distincte du revenu ;
- règles fiscales par année, calcul par nuit, plafonds, exonérations et collecteur inconnu représentés explicitement ;
- revenus calculés à la demande : l'activité suit la date de chaque nuit, les encaissements suivent la date réelle des versements.

Les règles de REVENUE_SPECIFICATION.md et les décisions de PROJECT.md restent la référence.

## Import et versions du schéma (ADR-025)

- Les sauvegardes du serveur prolongent la lignée des formats 1 à 7 (format 8 et suivants) ; un import passe par les migrations et validations existantes (`migrations.ts`, `validation.ts`, `compatibility.test.ts`).
- Identifiants prédéfinis (`Airbnb`, `Booking`, `Direct`) et identifiants historiques valides conservés ; UUID pour toute nouvelle entité (ADR-017).
- Règles d'import (AB21) : le fichier entier est validé avant toute modification des données existantes. Une réservation de plus de 50 versements (possible au format 7, qui en accepte 100) ou une propriété dont la taille sérialisée dépasse les limites du service entraîne le refus de l'import, avec un message identifiant la réservation et la cause. Aucune troncature ni suppression automatique.
- Les plateformes et options à l'état Supprimée figurent dans les sauvegardes ; l'entité `SYSTEM` n'est jamais restaurée depuis une sauvegarde.

## Anonymisation (ADR-064)

Propriétés envisagées : `anonymizedAt` sur la réservation. Les champs concernés et le point de départ du délai sont à valider avant implémentation (lot 0.3.6.0, CONFIDENTIALITE.md).
