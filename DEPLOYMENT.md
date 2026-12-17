# Préparation d’une livraison manuelle

Node.js 24.9.0 / npm 11.6.0. Le fichier `package-lock.json` est versionné ; installer avec `npm ci` (`npm install` uniquement pour une mise à jour volontaire des dépendances). Ensuite :

```sh
npm ci
npm audit
npm audit --omit=dev
npm run quality
```

Adresses de l'application (depuis V0.2.8.3) : `/calendar`, `/reservations/…`, `/settings/…` sont gérées par le navigateur. L'hébergement doit renvoyer `index.html` pour toute adresse qui ne correspond pas à un fichier de `dist/` (réécriture « SPA fallback »), sinon un lien direct ou un rechargement de page renverra une erreur 404. Vite le fait déjà en développement (`npm run dev`) et en prévisualisation (`npm run preview`). Sur Azure, Express servira le frontend compilé et renverra `index.html` pour toute adresse hors `/api` (App Service Linux B1, décision du 14 décembre 2026 ; Azure Static Web Apps n'est plus envisagé).

Ne pas déployer si des contrôles échouent ou si des vulnérabilités non traitées subsistent. `npm run build` (racine) produit `frontend/dist/` et le serveur `backend/dist/server.js` ; `npm run package` assemble et vérifie le paquet ZIP (`artifacts/`, V0.3.2.0, voir `docs/deployment/APPLICATION_DEPLOYMENT.md`), avec le frontend construit (`frontend/dist/`, données sur le serveur, seul mode depuis V0.4.6.0). La procédure Azure cible est décrite dans `docs/deployment/APPLICATION_DEPLOYMENT.md` et `docs/deployment/INFRASTRUCTURE_DEPLOYMENT.md` (ZIP unique, déploiement manuel par Azure CLI, aucune action Azure sans autorisation explicite du propriétaire) ; elle ne s'applique qu'à partir du backend. Le build normal démarre vide et utilise l’horloge réelle de l’hébergement ; le build de démonstration (`vite build --mode demo`) et l'heure simulée (`SIMULATED_NOW`, refusée en production) ne doivent jamais être déployés pour un usage réel. Cette version ne constitue pas une version de production : voir CONFIDENTIALITE.md (AUD-06 ouvert).
