# Préparation d’une livraison manuelle

Node.js 24 recommandé. Générer et conserver package-lock.json avec npm install lors de la première installation ou d’une mise à jour volontaire. Ensuite :

```sh
npm ci
npm audit
npm audit --omit=dev
npm run check
```

Ne pas déployer si des contrôles échouent ou si des vulnérabilités non traitées subsistent. Le build frontend produit dist/. La procédure Azure exacte sera définie avec l’architecture et l’authentification ; cette version contient uniquement des données fictives et ne constitue pas une version de production.
