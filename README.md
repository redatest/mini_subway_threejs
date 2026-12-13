# Mini Subway — Cocos Creator

Reconstruction complète de Mini Subway avec **Cocos Creator 3.8.6**, TypeScript et cible Android.

Le dépôt conserve son nom historique `mini_subway_threejs`, mais le projet n'utilise plus Three.js, Vite, Capacitor ni le navigateur comme moteur de jeu.

## État du projet

Cette première base Cocos met en place :
- une scène 3D générée par code (gare simplifiée, voies, rails, éclairage et caméra) ;
- un personnage provisoire composé de primitives 3D ;
- trois voies et le changement de voie ;
- saut et glissade ;
- obstacles, trains et pièces générés progressivement ;
- détection de collision, score et redémarrage ;
- commandes clavier et tactiles.

Les primitives sont uniquement des placeholders de gameplay. Le personnage définitif, les animations squelettiques, les modèles de gare, les matériaux finaux, les effets et les sons seront intégrés dans les étapes suivantes.

## Ouvrir le projet

1. Installer **Cocos Creator 3.8.6**.
2. Dans le Dashboard, choisir **Open** et sélectionner le dossier cloné du dépôt.
3. Attendre l'importation et la compilation TypeScript.
4. Créer une scène 3D nommée `Main.scene` dans `assets/scenes`.
5. Ajouter un nœud vide à la scène, le nommer `Game`.
6. Ajouter le composant `GameBootstrap` depuis `assets/scripts/GameBootstrap.ts` au nœud `Game`.
7. Enregistrer la scène et la définir comme scène de démarrage dans les paramètres du projet.

Le composant construit la scène et le terrain au lancement. Aucun asset externe n'est requis pour ce prototype.

## Commandes

| Action | Clavier | Tactile |
|---|---|---|
| Voie gauche | ← / A | Swipe gauche |
| Voie droite | → / D | Swipe droite |
| Sauter | ↑ / W / Espace | Swipe haut |
| Glisser | ↓ / S | Swipe bas |
| Recommencer | R | — |

## Génération Android

Dans Cocos Creator :
1. Ouvrir **Project → Build**.
2. Choisir **Android**.
3. Configurer le SDK Android et le NDK compatibles avec la version de Cocos installée.
4. Générer le projet natif puis compiler l'APK depuis Cocos Creator ou Android Studio.

Le dépôt ne contient pas encore d'APK. Le pipeline Android Capacitor de l'ancienne version Three.js a été retiré : il sera remplacé par un pipeline natif Cocos après validation du projet dans l'éditeur.

## Structure

```
assets/
  scripts/
    GameBootstrap.ts
project.json
README.md
```

## Licence et ressources

Les éléments 3D du prototype sont générés procéduralement. Les modèles, textures, sons et polices définitifs seront ajoutés avec leurs licences et crédits.
