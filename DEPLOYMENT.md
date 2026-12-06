# Préparation d’une livraison manuelle

Node.js 24.9.0 / npm 11.6.0. Le fichier `package-lock.json` est versionné ; installer avec `npm ci` (`npm install` uniquement pour une mise à jour volontaire des dépendances). Ensuite :

```sh
npm ci
npm audit
npm audit --omit=dev
npm run quality
```

Adresses de l'application (depuis V0.2.8.3) : `/calendar`, `/reservations/…`, `/settings/…` sont gérées par le navigateur. L'hébergement doit renvoyer `index.html` pour toute adresse qui ne correspond pas à un fichier de `dist/` (réécriture « SPA fallback »), sinon un lien direct ou un rechargement de page renverra une erreur 404. Vite le fait déjà en développement (`npm run dev`) et en prévisualisation (`npm run preview`). Pour Azure, la règle exacte dépendra du service retenu (par exemple `navigationFallback` dans `staticwebapp.config.json` pour Azure Static Web Apps).

Ne pas déployer si des contrôles échouent ou si des vulnérabilités non traitées subsistent. Le build frontend produit dist/. La procédure Azure exacte sera définie avec l’architecture et l’authentification ; le build normal démarre vide et utilise l’horloge réelle de l’hébergement ; le build de démonstration (`vite build --mode demo`) ne doit jamais être déployé pour un usage réel. Cette version ne constitue pas une version de production : voir CONFIDENTIALITE.md (AUD-06 ouvert).
