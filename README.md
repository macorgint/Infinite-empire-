# Infinite Empire

Jeu web 2D de grande stratégie et de gestion dynastique, dans l'ancienne civilisation fictive de Nephar.
Cette étape contient l'interface principale du jeu. Les données affichées sont des exemples ; aucune mécanique n'est encore développée.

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

1. la carte apparaît, centrée sur Nepharis ;
2. glisser à la souris ou au doigt déplace la carte ;
3. la molette, le pincement et les boutons + et − changent le zoom ;
4. un clic sur une ville ou une province met à jour le panneau de droite ;
5. un clic en mer ou sur la croix revient à la fiche de l'impératrice ;
6. chaque bouton du menu ouvre sa vue ;
7. une dépêche en bas de l'écran ouvre le lieu ou la vue concernés.

Les ordres marqués d'un cadenas sont volontairement inactifs.

## Architecture

```text
public/assets/        Images du jeu, classées par type
src/
  app/                Page et mise en page Next.js
  components/
    game/             Chargement de Phaser dans React
    layout/           Structure de l'écran : ressources, menu, panneau, dépêches
    panels/           Contenu du panneau d'information
    ui/               Composants réutilisables (icônes, jauges, portrait…)
    views/            Une vue par entrée du menu
  core/               Types et règles du jeu, sans Phaser ni React
  data/mock/          Données d'exemple
  game/
    assets/           Liste des images à charger
    bridge/           Messages échangés entre l'interface et Phaser
    config/           Couleurs, tailles, réglages de caméra
    map/              Relief, provinces, décor, villes et caméra de la carte
    scenes/           Scènes Phaser
  i18n/               Textes fixes de l'interface
  services/           Futurs accès aux données (Supabase)
  state/              État de l'interface : vue ouverte et sélection
  styles/             Styles, couleurs et polices
```

L'interface et Phaser ne s'appellent jamais directement : ils communiquent par `src/game/bridge/gameEvents.ts`.

La carte est provisoire : son tracé est placé à la main dans `src/game/map/geography.ts`, et les villes dans `src/data/mock/world.ts`.

Pour traduire l'interface, copiez `src/i18n/en.ts`, puis choisissez la langue dans `src/i18n/index.ts`.

## Polices

Marcellus et Alegreya Sans sont incluses dans `src/styles/fonts/`, sous licence libre SIL Open Font License.

## Versions

Phaser est fixé en 3.90.0, car `npm install phaser` installerait la version 4.
TypeScript reste en 6.0, dernière série acceptée par la configuration ESLint de Next.js.
