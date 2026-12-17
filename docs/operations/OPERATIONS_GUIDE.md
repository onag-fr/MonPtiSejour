# Operations

Mise à jour : 14 décembre 2026.

## Contrôles courants

Santé (`/api/v1/health`), erreurs, sauvegarde récente, exécution de l'anonymisation, coûts et plafond d'ingestion. Revue des coûts à J+30.

## Incidents

- Vérifier Application Insights, l'identité (Easy Auth, UAMI), les règles réseau des comptes de stockage et les dépendances. Ne jamais ouvrir le stockage à tous les réseaux.
- Échec de sauvegarde : corriger, déclencher une sauvegarde manuelle, vérifier son intégrité.
- Échec de déploiement : redéployer le paquet précédent compatible avec le schéma ; une restauration de données est une opération distincte et confirmée.
- Application restée en maintenance (restauration interrompue) : la reprise est automatique à chaque tour de la planification (15 minutes) et au redémarrage ; après trois échecs, la sauvegarde préalable est restaurée. Si `restore_failed` persiste en phase `fallback`, corriger la cause (stockage, identité, réseau) puis redémarrer l'application ; ne jamais lever la maintenance à la main sans contrôle d'intégrité (BACKUP_RESTORE.md).
- Événements à suivre (journaux JSON, V0.3.6.0) : `backup_succeeded`, `backup_failed`, `backup_storage_error`, `restore_started`, `restore_resumed`, `restore_succeeded`, `restore_failed`, `maintenance_enabled`, `maintenance_disabled`, `anonymization_completed`, `job_failed` ; aucune donnée personnelle ni montant (nombres et identifiants techniques seuls).

## Règles

- Tester périodiquement la restauration ; cadence à valider.
- Tenir l'inventaire des noms, identifiants et paramètres, sans secret.
- Aucune donnée réelle dans les journaux, la télémétrie ou Git.
- Toute création ou modification de ressource Azure est soumise à l'autorisation du propriétaire.
