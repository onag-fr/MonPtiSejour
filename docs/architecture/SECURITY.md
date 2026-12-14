# Security

Mise à jour : 14 décembre 2026 (arbitrages AB09, AB10, AB12 ; ADR-007, 014, 042, 048, 063, 065). Exigences de confidentialité : CONFIDENTIALITE.md (AUD-06, ouvert jusqu'à la production).

## Identité et autorisation (AB10)

- Deux utilisateurs seulement, les propriétaires ; un seul niveau d'autorisation ; aucun référentiel applicatif des utilisateurs, aucune interface de gestion des comptes, pas de MSAL.
- Easy Auth Microsoft Entra ID, application mono-locataire, affectation obligatoire des utilisateurs à l'application d'entreprise.
- Le backend lit l'identité uniquement dans les en-têtes injectés par la plateforme, jamais dans une donnée fournie par le client. Il vérifie que l'identifiant d'objet figure dans `ALLOWED_USER_OBJECT_IDS` (paramètre d'application non secret) ; sinon `403`.
- Authentification multifacteur obligatoire, par les mécanismes Entra gratuits s'ils suffisent (paramètres de sécurité par défaut) ; accès conditionnel seulement si nécessaire et si la licence du locataire le permet. À vérifier au POC.
- Identité locale simulée réservée au développement et aux tests ; démarrage refusé en production avec ce mode.

## Accès aux données

- UAMI du backend sélectionnée par son identifiant client ; aucune clé ni chaîne de connexion de stockage.
- Rôles Storage Table Data Contributor et Storage Blob Data Contributor aux portées minimales ; rôle sans suppression proposé pour les sauvegardes (vérifier les permissions exactes et le risque d'écrasement).
- Comptes de stockage accessibles uniquement depuis le sous-réseau d'intégration ; accès anonyme et clés partagées désactivés.

## Application

- HTTPS uniquement ; en-têtes de sécurité par Helmet. La politique de sécurité du contenu est adaptée à l'application (styles en ligne des couleurs de plateformes, images) et vérifiée par les tests navigateur.
- Écritures protégées contre le CSRF par le contrôle de l'en-tête `Origin` (`PUBLIC_ORIGIN`) et l'en-tête personnalisé obligatoire `x-monptisejour-request: 1` ; pas de CORS entre origines (V0.3.2.0).
- Politique de sécurité du contenu en place (V0.3.2.0, `backend/src/security.ts`) : `default-src 'self'`, `script-src 'self'`, `style-src 'self' 'unsafe-inline'` (couleurs appliquées en attribut style par React), `img-src 'self' data: blob:` (logo en data URL), `object-src 'none'`, `frame-ancestors 'none'` ; `Referrer-Policy: no-referrer`. Les 54 contrôles navigateur passent sans violation (`npm run test:browser:api`).
- Validation structurelle par Zod, règles métier par les fonctions partagées ; limites de taille des corps et fichiers (sauvegarde de 10 Mo au plus).
- Logo : PNG, JPEG ou WebP, 2 Mo au plus (règle actuelle), type vérifié sur le contenu et non sur l'extension.
- `Cache-Control: no-store` pour toute réponse contenant des données personnelles ou financières, en particulier le téléchargement des sauvegardes.
- Export manuel des sauvegardes (AB22, ADR-069) : JSON non chiffré conservé, sans chiffrement applicatif ; avertissement explicite avant le téléchargement (données personnelles et financières, fichier non chiffré, à conserver en lieu sûr et à supprimer quand il n'est plus nécessaire) ; téléchargement tracé. Sauvegardes automatiques chiffrées au repos par Azure Storage.
- Entité technique `SYSTEM` non modifiable par l'API (AB20).
- Aucune documentation d'API publique (pas de Swagger UI exposé).

## Point d'accès public (AB12)

`/api/v1/health` est le seul chemin exclu d'Easy Auth. Il n'expose ni donnée métier ou personnelle, ni nom de ressource Azure, ni détail technique, exception ou trace. Les diagnostics détaillés restent accessibles par Application Insights ou par des routes authentifiées.

## Session (ADR-065)

Une session expirée produit `401` sur l'API. La saisie en cours est conservée en mémoire pendant la reconnexion, sans persistance durable (ni LocalStorage, ni IndexedDB).

## Journalisation et télémétrie (AB09, ADR-063)

- Traçabilité technique des opérations sensibles :
  - champs : identifiant d'objet Entra, type d'opération, identifiant technique de la ressource, date et heure, résultat, identifiant de corrélation ;
  - rétention de 30 jours, sans échantillonnage volontaire ;
  - les identifiants des utilisateurs sont des données personnelles pseudonymisées.
- Jamais de nom de voyageur, de contenu de réservation, de note, de montant, de jeton, de secret, de corps de requête ni de sauvegarde dans la télémétrie. Filtrage aussi des adresses (paramètres de requête), des exceptions et des dépendances.
- Ni table d'audit, ni interface de consultation, ni historique détaillé des modifications.

## Contrôles à vérifier

Refus d'un utilisateur non affecté ou absent de la liste, accès au stockage hors réseau, CSRF, ETags et versions, session expirée, contenu de `/api/v1/health`, absence de données personnelles dans la télémétrie. Aucun secret ni aucune donnée réelle dans Git.
