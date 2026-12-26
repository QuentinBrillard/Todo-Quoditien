# Mon quotidien — Expo / React Native

Application mobile de tâches quotidiennes, construite avec Expo Router et SQLite.

## Fonctionnalités V1
- Date du jour en haut de l'écran.
- Ajout rapide d'une tâche.
- Case à cocher pour terminer / réactiver une tâche.
- Report automatique des tâches non terminées des jours précédents au jour courant, à l'ouverture de l'application.
- Conservation des tâches terminées dans SQLite.
- Suppression d'une tâche.
- Interface responsive et pensée mobile.

## Persistance
Les tâches sont stockées dans une base SQLite locale (`mon-quotidien.db`). Elles survivent à la fermeture et au redémarrage de l'application. La synchronisation cloud n'est volontairement pas incluse dans cette version.

## Prérequis
- Node.js LTS
- npm
- Expo Go pour tester rapidement sur téléphone, ou un environnement Android/iOS pour un build natif.

## Démarrer
```bash
npm install
npx expo start
```
Scanne le QR code avec Expo Go.

## Build avec EAS
```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android
```

Le profil `preview` génère un APK installable sur Android ; `production` génère un AAB pour le Play Store.

## Comportement du report
À chaque ouverture/chargement de l'écran, l'app compare la date de chaque tâche à la date locale du jour. Toute tâche non terminée dont la date est passée est déplacée à aujourd'hui. Les tâches terminées ne sont jamais reportées.
