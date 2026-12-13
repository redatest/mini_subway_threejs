# MINI SUBWAY — Cocos Creator 3.8.6

Reconstruction du jeu mobile endless runner avec Cocos Creator 3.8.6 et TypeScript. Le dépôt garde son nom historique `mini_subway_threejs`, mais l'ancienne implémentation Three.js / Vite / Capacitor a été retirée.

## Validation structurelle

Avec Node.js 22 ou supérieur, exécuter `npm run validate:project`. Le contrôle vérifie la structure Cocos, les UUID de scène/script et les références sérialisées. GitHub Actions l'exécute à chaque push et pull request. Ce contrôle ne remplace pas une compilation dans Cocos Creator.

## Ouverture

1. Installer Cocos Creator **3.8.6**.
2. Cloner ce dépôt et ouvrir le dossier `mini_subway_threejs` depuis le Dashboard.
3. Attendre l'importation des assets et des métadonnées.
4. Ouvrir `assets/scenes/Main.scene` et lancer Preview.

La scène contient déjà le nœud `GameBootstrap` avec le composant TypeScript attaché. Le bootstrap construit les meshes, la gare, le personnage, les obstacles, la caméra et le HUD au lancement. Aucun package npm externe ni ressource distante n'est requis.

## Commandes

| Action | Clavier | Tactile |
|---|---|---|
| Gauche / droite | Flèches ou A / D | Swipe horizontal |
| Saut | Flèche haut / W / Espace | Swipe vers le haut |
| Glissade | Flèche bas / S | Swipe vers le bas |
| Pause | P / Échap | — |
| Rejouer après collision | R / Entrée | Toucher l'écran |

Le meilleur score est sauvegardé localement.

## Build Android

Dans Cocos Creator : **Project → Build** puis sélectionner Android. Configurer les chemins du SDK Android, du NDK et du JDK compatibles avec Creator 3.8.6. Générer le projet natif, puis compiler l'APK avec le pipeline Cocos / Android Studio.

**Aucun APK n'est encore fourni** : le projet doit d'abord être importé et validé dans l'éditeur Cocos Creator, qui n'est pas disponible dans cet environnement d'édition GitHub.

## État de production

Le socle de jeu et la scène sont présents. Les modèles du joueur, les trains et la gare sont encore des meshes procéduraux de prototypage. La production artistique (modèles GLB/FBX, textures, rig, animations, VFX, audio, menus et optimisation mobile) reste à réaliser pour atteindre une finition commerciale.

## Structure

```
assets/
  scenes/
    Main.scene
  scripts/
    GameBootstrap.ts
settings/v2/packages/
  project.json
  builder.json
package.json
tsconfig.json
```
