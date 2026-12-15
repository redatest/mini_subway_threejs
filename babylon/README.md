# Mini Subway — Babylon.js

Jeu endless runner 3D développé avec Babylon.js 8, TypeScript et Vite. Cette version est isolée dans la branche `babylon-prototype`; la branche `main` reste inchangée.

## Jouer dans le navigateur

- GitHub Pages : https://redatest.github.io/mini_subway_threejs/
- Commandes clavier : flèches ou WASD, espace pour sauter, bas pour glisser, Échap pour pause.
- Mobile : commandes tactiles à l'écran ou gestes de balayage.

## Développement

```bash
cd babylon
npm install
npm run dev
``

Build web :

```bash
npm run build
``

## Android APK

Le workflow GitHub Actions `Build Mini Subway Android APK` génère automatiquement un APK Android de débogage à chaque modification de `babylon/**` sur cette branche. Le fichier est disponible dans les artefacts du workflow pendant 30 jours et dans la section Releases sous forme de préversion.

- Releases APK : https://github.com/redatest/mini_subway_threejs/releases
- Workflow Android : https://github.com/redatest/mini_subway_threejs/actions/workflows/build-android.yml

Pour installer l'APK, télécharger `app-debug.apk`, autoriser temporairement l'installation depuis cette source sur Android, puis lancer l'application. Cette version est signée avec la clé de débogage Android et n'est pas destinée à une publication Play Store.

## Contenu

- Trois voies, obstacles, trains, pièces et bonus aimant / hoverboard.
- Personnage GLB animé, taille validée à l'échelle 0,585, animations de course/saut et glissade plongeante dédiée pilotée indépendamment du clip assis.
- Effets de collecte et de bonus, effets sonores synthétisés et boucle musicale originale générée localement, déclenchée après interaction.
- Commandes clavier et tactiles, pause, reprise et redémarrage.
- Décor de station avec brouillard atmosphérique, rails, quais, signalétique et trains mobiles qui avancent à vitesse différenciée.
- Réglages graphiques adaptatifs : anticrénelage désactivé sur mobile, résolution interne plafonnée, ombres réduites et particules bornées.

Le modèle GLB est téléchargé pendant le build puis servi localement depuis l'application. Aucun CDN n'est requis au lancement du jeu.
