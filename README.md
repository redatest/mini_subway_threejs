# Mini Subway — Three.js + TypeScript + Capacitor

Prototype jouable d'un endless runner mobile en 3D.

## Télécharger l'application Android

[**Télécharger Mini Subway pour Android (APK)**](https://github.com/redatest/mini_subway_threejs/releases/latest/download/mini-subway.apk)

Le lien pointe toujours vers la dernière version publiée. Le fichier est mis à jour automatiquement après chaque build réussi sur la branche `main`.

## Fonctionnalités
- Trois voies, déplacement latéral, saut et glissade.
- Obstacles (barrières, caisses et trains), collisions et fin de partie.
- Pièces à collecter, distance, vitesse progressive et record local.
- Contrôles tactiles par swipe et boutons, clavier pour le développement.
- Scène 3D générée en code, sans dépendance à des ressources externes.

## Développement
```bash
npm install
npm run dev
```

## Build web
```bash
npm run build
```

## Android
```bash
npx cap add android
npx cap sync android
npx cap open android
```
Dans Android Studio : Build > Build Bundle(s) / APK(s) > Build APK(s).

## État
Version initiale jouable. Le personnage est un modèle procédural provisoire : il sera remplacé par un GLB riggé et animé. Les collisions et la difficulté sont une première base à équilibrer sur appareil réel.
