# Préparation d’une livraison manuelle

Node.js 24.9.0 / npm 11.6.0. Le fichier `package-lock.json` est versionné ; installer avec `npm ci` (`npm install` uniquement pour une mise à jour volontaire des dépendances). Ensuite :

```sh
npm ci
npm audit
npm audit --omit=dev
npm run quality
```

Ne pas déployer si des contrôles échouent ou si des vulnérabilités non traitées subsistent. Le build frontend produit dist/. La procédure Azure exacte sera définie avec l’architecture et l’authentification ; cette version contient uniquement des données fictives et ne constitue pas une version de production.
