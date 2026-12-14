# High Level Design

Mise à jour : 14 décembre 2026 (lot 0.3.0.0). Décisions : `docs/adr/ARCHITECTURE_DECISIONS.md`. Hypothèses techniques à confirmer par le POC Azure (lot 0.3.2.x).

## Contexte

Application privée, strictement mono-hébergement et mono-locataire, utilisée uniquement par les deux propriétaires. Pas de moteur de réservation public, de paiement, de channel manager ni d'audit métier. Un seul environnement Azure (production) ; développement, démonstration et tests en local avec Azurite. Aucune infrastructure as code, aucun pipeline CI/CD, aucun environnement de développement Azure permanent.

## Vue d'ensemble

- Monolithe modulaire React/Vite et Express/TypeScript (npm Workspaces `frontend`, `backend`, `shared`), sur App Service Linux B1 en France Central, déployé manuellement par un ZIP unique.
- Easy Auth Microsoft Entra ID mono-locataire devant le frontend et l'API (même origine), utilisateurs affectés explicitement, authentification multifacteur, liste des identités autorisées vérifiée par le backend.
- Deux identités managées (fédération Easy Auth, accès aux données).
- VNet Integration et point de terminaison de service `Microsoft.Storage.Global`, sans point de terminaison privé, NAT, pare-feu ni DNS privé.
- Stockage métier en France Central : tables `Configuration` et `Planning`, Blob Storage pour le logo.
- Stockage de sauvegarde dédié en France South, séparation régionale volontaire.
- Application Insights et Log Analytics (traçabilité technique sans donnée personnelle, rétention 30 jours), alertes par e-mail, budget.
- Point d'accès public minimal `/api/v1/health` exclu d'Easy Auth.

```mermaid
flowchart TD
 U[Navigateur des propriétaires] --> E[Easy Auth Entra ID et MFA]
 P[Sonde de disponibilité] --> H["/api/v1/health (public, minimal)"]
 E --> A[App Service Linux B1 : React et Express]
 H --> A
 A --> V[VNet Integration]
 V --> S[Stockage métier France Central : tables Configuration et Planning, Blob logo]
 V --> B[Stockage de sauvegarde France South]
 A --> M[Application Insights et Log Analytics]
 M --> N[Alertes e-mail]
```

## Données et intégrité

Deux agrégats, chacun dans une partition avec un marqueur de version : configuration et planning. Les écritures sont des transactions conditionnelles et un mutex applicatif limite les nouvelles tentatives. Un mode maintenance persistant protège les restaurations. Les revenus sont calculés à la demande par les fonctions partagées. Détails : DATA_MODEL.md.

## Disponibilité

Instance unique, sans haute disponibilité ni bascule régionale automatique. Objectifs proposés, à tester : RPO 24 h, RTO 1 h. L'indisponibilité du stockage de sauvegarde ne rend pas l'application indisponible.

## Coûts

Cible de 20 € HT par mois, seuil de surveillance de 25 € HT, revue à J+30 (COST_ESTIMATION.md).
