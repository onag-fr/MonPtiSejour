# Monitoring

Mise à jour : 17 décembre 2026 (V0.3.6.0 : événements des sauvegardes, de la restauration et de l'anonymisation ; option d'ingestion par Entra ; décision D6). Précédente : 14 décembre 2026 (arbitrages AB09, AB12 ; ADR-044 à 049, 063).

## Collecte

- Azure Monitor OpenTelemetry côté backend (`@azure/monitor-opentelemetry`, dépendance à valider), Application Insights basé sur un espace de travail, Log Analytics en France Central. Pas de SDK dans le frontend.
- Données collectées : requêtes, exceptions, dépendances, latence, journaux JSON, événements de sauvegarde, de restauration et d'anonymisation, événements de traçabilité (ADR-063).
- Niveau INFO en production, DEBUG en local. Rétention de 30 jours.
- Acheminement des journaux JSON (décision D6, 17 décembre 2026) : réglage de diagnostic d'App Service `AppServiceConsoleLogs` vers l'espace Log Analytics, configuré en 0.9.x avec autorisation (sans dépendance ni code). Constat de V0.3.6.0 : les journaux du serveur (traçabilité comprise) sont écrits sur la sortie standard et n'atteignaient pas Application Insights pendant le POC.
- Événements (V0.3.6.0, champ `message`) : `backup_succeeded`, `backup_failed` (alerte `BACKUP_FAILED`), `backup_storage_error`, `restore_started`, `restore_resumed`, `restore_succeeded`, `restore_failed`, `maintenance_enabled`, `maintenance_disabled`, `anonymization_completed`, `job_failed` ; traçabilité (`traceability`) : `backup.create`, `backup.download`, `backup.import`, `backup.restore`, `reservation.anonymize`.
- Ingestion authentifiée par Entra (ADR-045) : `APPLICATIONINSIGHTS_AUTHENTICATION=entra`, identité managée `AZURE_CLIENT_ID` (rôle « Monitoring Metrics Publisher » sur Application Insights, attribué en V0.9.0.0 à `mps-fc-id-app-001`, décision D3).
- Filtrage systématique des données personnelles et financières (SECURITY.md).

## Échantillonnage et plafond

- Les événements de traçabilité et les événements critiques (échec de sauvegarde, restauration, maintenance) ne sont pas échantillonnés. Vu le volume attendu (deux utilisateurs), l'échantillonnage peut être désactivé entièrement.
- Plafond quotidien d'ingestion : 0,1 Go par jour (décision D8 de V0.9.0.0). Aucun signal fiable n'indiquant que le plafond d'Application Insights est atteint, l'alerte est préventive (décision du propriétaire du 18 décembre 2026) : `mps-fc-alert-ingestion-001`, données d'Application Insights (tables `App*` de `Usage`) au-delà de 90 Mo sur 24 h, évaluée toutes les heures. Une fois atteint, Application Insights cesse d'ingérer pour la journée, y compris les événements de traçabilité. Une alerte signale le dépassement ; le niveau du plafond est à confirmer selon les coûts réels (revue à J+30).

## Santé

- `/api/v1/health` public minimal (AB12) : vérifie le stockage métier ; l'indisponibilité du stockage de sauvegarde ne le rend pas indisponible.
- Health Check d'App Service et test de disponibilité externe sur ce point d'accès, compatibles avec Easy Auth grâce à l'exclusion de chemin (à tester au POC).

## Alertes initiales

| Alerte | Seuil initial | Sévérité |
|---|---|---|
| Disponibilité (`/api/v1/health`) | Échec pendant 5 min | 1 |
| HTTP 5xx | 5 en 15 min | 2 |
| `BACKUP_FAILED` (journal `backup_failed`) | Événement | 2 |
| Sauvegarde absente | Aucun `backup_succeeded` de type `daily` depuis 26 h | 2 |
| Restauration en échec (journal `restore_failed`) | Événement | 2 |
| Plafond d'ingestion atteint | Événement | 3 |
| CPU | > 85 % pendant 15 min | 3 |
| Mémoire | > 85 % pendant 15 min | 3 |

L'alerte d'absence de sauvegarde repose sur une requête planifiée dans Log Analytics : elle se déclenche aussi si le processus applicatif est arrêté. Réalisation (V0.9.0.0) : Azure n'admettant pas une fenêtre de 26 h (5 min à 48 h par paliers), la règle porte sur 48 h et sa requête est filtrée sur les 26 dernières heures (`TimeGenerated > ago(26h)`), évaluée toutes les heures ; une fenêtre de 24 h aurait produit une fausse alerte chaque nuit (délai d'ingestion des journaux). Un seul Action Group par e-mail : `mps-fc-ag-001` (nom court `mps-alertes`), destinataire unique fourni par le propriétaire, schéma d'alerte commun ; règles nommées `mps-fc-alert-<objet>-001` (décisions du propriétaire du 18 décembre 2026). Le nom de la ressource figure dans chaque notification : ressource visée pour les alertes de métriques, nom de l'application dans le nom, la description et, si Azure le permet, l'objet de l'e-mail des alertes sur les journaux (vérifié en recette). Budget du groupe de ressources de 25 € avec notifications à 50, 80 et 100 %.

Pas de Sentinel, Grafana ou Prometheus, ni d'export exhaustif. Métriques et coûts à vérifier au POC puis à J+30.
