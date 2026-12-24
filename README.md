# Infinite Empire

Jeu web 2D de stratégie et de gestion dynastique.
Cette première étape contient le socle technique ; aucune mécanique de jeu n'est encore développée.

## Technologies

Next.js, React, TypeScript et Phaser 3 : tous gratuits et open source.
Aucune clé API, aucun compte et aucun service payant ne sont nécessaires.

## Lancer le projet

Il faut [Node.js](https://nodejs.org) 20.9 ou plus récent (22 conseillé).

```bash
npm install
npm run dev
```

Ouvrez ensuite <http://localhost:3000>. `Ctrl + C` arrête le serveur.

Dans GitHub Codespaces, lancez les mêmes commandes, puis ouvrez le port 3000 depuis l'onglet « Ports ».
Codespaces est gratuit dans la limite d'un quota mensuel : arrêtez l'espace après usage.

## Tester

```bash
npm run check
```

Cette commande vérifie les types, le code (ESLint) et la compilation de production.
Pour essayer la version de production : `npm run build`, puis `npm start`.

Dans la page, vérifiez que :

1. une grille isométrique s'affiche avec un losange doré animé ;
2. le bas de page indique « Moteur prêt » ;
3. glisser à la souris ou au doigt déplace la vue ;
4. la molette et les boutons − et + changent le zoom affiché ;
5. « Recentrer » revient à la vue de départ.

Les panneaux Dynastie, Territoires, Économie et Diplomatie sont volontairement inactifs.

## Architecture

```text
public/assets/        Images du jeu, classées par type
src/
  app/                Page, mise en page et styles Next.js
  components/
    game/             Chargement de Phaser dans React
    layout/           Interface HTML autour du jeu
  game/
    assets/           Liste des images à charger
    bridge/           Messages échangés entre l'interface et Phaser
    config/           Couleurs, tailles, réglages de caméra
    scenes/           Scènes Phaser
  core/               Futures règles du jeu, sans Phaser ni React
  services/           Futurs accès aux données (Supabase)
```

L'interface et Phaser ne s'appellent jamais directement : ils communiquent par `src/game/bridge/gameEvents.ts`.

## Versions

Phaser est fixé en 3.90.0, car `npm install phaser` installerait la version 4.
TypeScript reste en 6.0, dernière série acceptée par la configuration ESLint de Next.js.
