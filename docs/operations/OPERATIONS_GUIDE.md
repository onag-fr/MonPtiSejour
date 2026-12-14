# Operations

Mise à jour : 14 décembre 2026.

## Contrôles courants

Santé (`/api/v1/health`), erreurs, sauvegarde récente, exécution de l'anonymisation, coûts et plafond d'ingestion. Revue des coûts à J+30.

## Incidents

- Vérifier Application Insights, l'identité (Easy Auth, UAMI), les règles réseau des comptes de stockage et les dépendances. Ne jamais ouvrir le stockage à tous les réseaux.
- Échec de sauvegarde : corriger, déclencher une sauvegarde manuelle, vérifier son intégrité.
- Échec de déploiement : redéployer le paquet précédent compatible avec le schéma ; une restauration de données est une opération distincte et confirmée.
- Application restée en maintenance (restauration interrompue) : reprendre la restauration (BACKUP_RESTORE.md), ne jamais lever la maintenance à la main sans contrôle d'intégrité.

## Règles

- Tester périodiquement la restauration ; cadence à valider.
- Tenir l'inventaire des noms, identifiants et paramètres, sans secret.
- Aucune donnée réelle dans les journaux, la télémétrie ou Git.
- Toute création ou modification de ressource Azure est soumise à l'autorisation du propriétaire.
