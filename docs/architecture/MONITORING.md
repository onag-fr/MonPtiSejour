# Monitoring

Mise à jour : 14 décembre 2026 (arbitrages AB09, AB12 ; ADR-044 à 049, 063).

## Collecte

- Azure Monitor OpenTelemetry côté backend (`@azure/monitor-opentelemetry`, dépendance à valider), Application Insights basé sur un espace de travail, Log Analytics en France Central. Pas de SDK dans le frontend.
- Données collectées : requêtes, exceptions, dépendances, latence, journaux JSON, événements de sauvegarde, de restauration et d'anonymisation, événements de traçabilité (ADR-063).
- Niveau INFO en production, DEBUG en local. Rétention de 30 jours.
- Filtrage systématique des données personnelles et financières (SECURITY.md).

## Échantillonnage et plafond

- Les événements de traçabilité et les événements critiques (échec de sauvegarde, restauration, maintenance) ne sont pas échantillonnés. Vu le volume attendu (deux utilisateurs), l'échantillonnage peut être désactivé entièrement.
- Plafond quotidien d'ingestion proposé : 0,1 Go par jour. Une fois atteint, Application Insights cesse d'ingérer pour la journée, y compris les événements de traçabilité. Une alerte signale le dépassement ; le niveau du plafond est à confirmer selon les coûts réels (revue à J+30).

## Santé

- `/api/v1/health` public minimal (AB12) : vérifie le stockage métier ; l'indisponibilité du stockage de sauvegarde ne le rend pas indisponible.
- Health Check d'App Service et test de disponibilité externe sur ce point d'accès, compatibles avec Easy Auth grâce à l'exclusion de chemin (à tester au POC).

## Alertes initiales

| Alerte | Seuil initial | Sévérité |
|---|---|---|
| Disponibilité (`/api/v1/health`) | Échec pendant 5 min | 1 |
| HTTP 5xx | 5 en 15 min | 2 |
| `BACKUP_FAILED` | Événement | 2 |
| Sauvegarde absente | Aucune réussite depuis 26 h | 2 |
| Plafond d'ingestion atteint | Événement | 3 |
| CPU | > 85 % pendant 15 min | 3 |
| Mémoire | > 85 % pendant 15 min | 3 |

L'alerte d'absence de sauvegarde repose sur une requête planifiée dans Log Analytics : elle se déclenche aussi si le processus applicatif est arrêté. Un seul Action Group par e-mail. Budget du groupe de ressources de 25 € avec notifications à 50, 80 et 100 %.

Pas de Sentinel, Grafana ou Prometheus, ni d'export exhaustif. Métriques et coûts à vérifier au POC puis à J+30.
