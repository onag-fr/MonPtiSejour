# Backup / Restore

Mise à jour : 17 décembre 2026 (V0.3.6.0 : sauvegardes, restauration et anonymisation en place côté serveur, testées avec la mémoire et Azurite ; décisions D1 à D7). Précédente : 14 décembre 2026 (arbitrages AB05, AB08, AB11, AB13, AB20 à AB22 ; ADR-009, 018, 043, 064, 068, 069).

## Sauvegardes

- Compte dédié en France South (séparation régionale volontaire, AB11), Blob privé, LRS, niveau Hot.
- Propositions :
  - sauvegarde quotidienne à 3 h (Europe/Paris), rattrapage au redémarrage si la dernière date de plus de 24 h ;
  - rétention de 30 jours pour les sauvegardes quotidiennes et de 12 mois pour les mensuelles ;
  - suppression réversible des blobs et conteneurs pendant 30 jours, versionnement, verrou `CanNotDelete`, cycle de vie ;
  - rétention de 90 jours pour les sauvegardes manuelles, `pre-restore` et `import` (décision D7 de V0.9.0.0, 18 décembre 2026), anciennes versions supprimées après 30 jours ; règle de cycle de vie posée en phase C sur `mpsnestappbackup001` (North Europe : France South indisponible sur l'abonnement de production).
- Chemins : `backups/daily`, `backups/monthly`, `backups/manual`, `backups/pre-restore`, et `backups/import` (V0.3.6.0 : fichier importé conservé pour reprendre une restauration interrompue).
- En place (V0.3.6.0) : planification dans le processus (un tour au démarrage puis toutes les 15 minutes, D7) ; sauvegarde quotidienne due à 3 h ou si la dernière a plus de 24 h (rattrapage), une par jour (création exclusive), copie mensuelle de la première du mois ; sauvegarde manuelle par l'API ; conteneur créé à la première utilisation, jamais à l'initialisation (AB12).
- Contenu : JSON au format de sauvegarde de l'application, données et logo, avec un manifeste (date, version du produit, nombre de réservations, SHA-256) dans les métadonnées du blob ; contenu relu et empreinte vérifiée après l'écriture. **Décision D2 (17 décembre 2026)** : format 7 complété d'une section `server` facultative (plateformes et options supprimées, dates d'anonymisation, versions des marqueurs) ; le fichier reste restaurable par le prototype ; le format 8 d'ADR-025 est reporté en 0.4.5.0.
- Cohérence : lecture optimiste. Lire les marqueurs `CONFIG_VERSION` et `SCHEDULE_VERSION`, lire les deux tables, relire les marqueurs et recommencer s'ils ont changé (ADR-018).
- Aucune suppression de sauvegarde par l'API.
- Export manuel téléchargeable (AB22, ADR-069) : fichier JSON non chiffré, conservé sans chiffrement applicatif. Avertissement présenté avant le téléchargement : « Ce fichier de sauvegarde peut contenir des données personnelles et financières. Il n'est pas chiffré. Veillez à le conserver dans un emplacement sécurisé et à le supprimer lorsqu'il n'est plus nécessaire. » Réponse `Cache-Control: no-store`. Les sauvegardes automatiques sont chiffrées au repos par Azure Storage.
- Contenu sauvegardé : paramètres, plateformes et options (y compris à l'état Supprimée), réservations ; jamais l'entité `SYSTEM` ni les marqueurs, recréés à la restauration.
- Objectifs proposés, à tester : RPO 24 h, RTO 1 h. Pas de reprise après sinistre automatique.

Depuis V0.9.3.0, les sauvegardes sont au format de données 9 : gestion des tâches dans les paramètres et tâches de l'hébergement (section `tasks`, partition `TASKS` remplacée à la restauration et comprise dans le contrôle d'intégrité). Restaurer ou importer un fichier sans tâche (formats 1 à 8) supprime les tâches actuelles : l'analyse l'annonce explicitement avant toute confirmation (« Ce fichier ne contient aucune tâche : les N tâches actuelles seront supprimées par la restauration. », arbitrage T10), et la sauvegarde préalable automatique permet de revenir en arrière. Le résumé de l'analyse indique le nombre de tâches du fichier.

Depuis V0.9.2.0, les sauvegardes sont au format de données 8 : checklist par défaut dans les paramètres et checklists des réservations (section `checklists`). Les fichiers des formats 1 à 7 restent importables (préparation désactivée, aucune checklist) ; un fichier au format 8 est refusé par une version antérieure (« format plus récent »).

## Restauration et import (ADR-043)

Même procédure pour la restauration d'une sauvegarde du serveur et pour l'import manuel d'un fichier (AB05) :

1. Validation complète du fichier entier avant toute modification : migrations et validations partagées, erreurs bloquantes, avertissements métier. Refus de l'import, avec la réservation et la cause, si une réservation dépasse 50 versements (possible au format 7) ou si une propriété dépasse les limites du service ; aucune troncature ni suppression automatique (AB21).
2. Résumé et confirmation explicite.
3. Mode maintenance persistant (entité `SYSTEM`, AB20, motif et date d'activation) : écritures refusées en 503, mise à jour des deux marqueurs pour faire échouer toute écriture lancée avant.
4. Sauvegarde préalable vérifiée (`pre-restore`).
5. Restauration idempotente : écriture de toutes les entités de la sauvegarde, puis suppression des entités absentes de la sauvegarde, par transactions de 100 opérations au plus.
6. Contrôle d'intégrité (nombres, références, invariants).
7. Anonymisation appliquée aux données restaurées (proposition, voir ci-dessous).
8. Levée de la maintenance.

Le journal minimal de restauration (identifiant de l'opération, sauvegarde source, sauvegarde préalable, état, informations de reprise) est conservé dans l'entité `SYSTEM`, que la restauration n'écrase jamais. Après une interruption ou un redémarrage, l'application reste en maintenance ; la restauration est reprise depuis le début, sans risque puisqu'elle est idempotente. En cas d'échec définitif, la sauvegarde préalable est restaurée par la même procédure. L'application n'est jamais rouverte dans un état partiel.

Mise en œuvre (V0.3.6.0) : confirmation par l'empreinte SHA-256 du fichier analysé et l'acceptation des avertissements ; reprise par la planification (étape 4 refaite depuis le début, sauvegarde préalable conservée si elle existe) ; après trois échecs, la sauvegarde préalable devient la source (phase `fallback`), avec de nouvelles tentatives à chaque tour tant qu'elle échoue (maintenance maintenue, événement `restore_failed`). Restauration, interruption à chaque étape, reprise par un autre processus et repli testés avec la mémoire et Azurite (plus de 100 réservations). Restauration sur Azure : 0.9.x. Définir la rétention des sauvegardes manuelles et `pre-restore` et les permissions du cycle de vie avant la production.

## Anonymisation et sauvegardes (AB13, ADR-064)

Une sauvegarde peut contenir des données personnelles d'une réservation anonymisée depuis, pendant au plus la durée de rétention (12 mois pour les mensuelles), risque accepté. **En place (V0.3.6.0)** : l'anonymisation est exécutée après toute restauration ou tout import, avant la levée de la maintenance ; des données personnelles ne réapparaissent jamais au-delà du délai (test de régression).
