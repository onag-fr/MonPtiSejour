# Cost estimation

Mise à jour : 14 décembre 2026. Estimation non contractuelle, en € HT par mois, non vérifiée pour la région.

| Poste | Estimation |
|---|---|
| App Service Linux B1 | 12 à 15 |
| Stockage métier (deux tables, logo) | 0,10 à 0,50 |
| Stockage de sauvegarde (France South) | 0,10 à 0,50 |
| Ingestion de la supervision (plafond 0,1 Go par jour) | 0 à 1 |
| Alertes (dont requêtes planifiées) | 1 à 5 |
| Transferts entre régions | 0 à 0,50 |
| **Total arithmétique** | **13,20 à 22,50** |

Autres ressources (VNet, identités managées, Entra ID avec les paramètres de sécurité par défaut, budget) supposées sans coût direct. Licences Entra (accès conditionnel éventuel) et tests de disponibilité à vérifier.

- Cible de 20 € par mois (240 € par an), seuil de surveillance de 25 €, revue 30 jours après la mise en service. Pas de plafond bloquant.
- POC Azure (lot 0.3.2.x) : coût ponctuel de quelques euros (B1 facturé à l'heure), ressources supprimées à l'issue du POC avec l'accord du propriétaire.
- Hypothèses : deux utilisateurs, moins de 200 réservations par an, moins de 100 Mo de données métier, trafic faible.

Vérifier le calculateur de prix Azure et le contrat avant le déploiement.
