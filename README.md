# MINI SUBWAY — Cocos Creator

Projet mobile 3D endless runner reconstruit avec **Cocos Creator 3.8.6** et TypeScript. Le dépôt conserve son nom historique `mini_subway_threejs`, mais le jeu ne dépend plus de Three.js, Vite ou Capacitor.

## Ouvrir le projet

1. Installer Cocos Creator **3.8.6**.
2. Cloner ce dépôt puis ouvrir le dossier dans le Dashboard Cocos Creator.
3. Attendre l'importation des scripts et la génération des métadonnées.
4. Dans l'éditeur, créer une scène 3D `assets/scenes/Main.scene`.
5. Dans cette scène, créer un nœud racine `Game` et lui ajouter le composant `GameBootstrap` (script `assets/scripts/GameBootstrap.ts`).
6. Enregistrer la scène et la sélectionner comme scène de démarrage dans **Project → Project Settings → Project Data**.
7. Lancer la scène avec Preview.

Le bootstrap construit l'environnement, le personnage, les obstacles et le HUD au lancement. Les meshes primitifs sont des placeholders techniques ; les ressources artistiques finales seront intégrées dans une étape dédiée.

## Gameplay

| Action | Clavier | Tactile |
|---|---|---|
| Aller à gauche / droite | Flèches ou A / D | Swipe horizontal |
| Sauter | Flèche haut / W / Espace | Swipe vers le haut |
| Glisser | Flèche bas / S | Swipe vers le bas |
| Pause | P / Échap | Bouton Pause |
| Recommencer | R / Entrée | Bouton Rejouer |

## Build Android

Dans Cocos Creator : **Project → Build**, choisir Android, vérifier les chemins SDK/NDK/JDK, puis lancer Build. Pour compiler l'APK, utiliser le projet natif généré par Cocos Creator / Android Studio.

Aucun APK n'est publié à ce stade : il faut d'abord ouvrir et valider le projet dans Cocos Creator, puis générer le projet Android avec l'installation locale du moteur et les SDK Android.

## Architecture actuelle

- `assets/scripts/GameBootstrap.ts` : construction de la scène, boucle de jeu, génération d'obstacles, collisions, commandes et HUD.
- `project.json` : métadonnées du projet Cocos Creator.

## État

Socle jouable en cours de reconstruction. Les prochaines étapes de production sont les modèles 3D finaux (personnage, trains et gare), les animations squelettiques, les effets, l'audio, les écrans de menu et l'optimisation mobile.
