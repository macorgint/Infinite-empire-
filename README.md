# Infinite Empire

Jeu web 2D de grande stratégie et de gestion dynastique, dans l'ancienne civilisation fictive de Nephar.
Le joueur commence avec une seule province, Memses, et y développe sa capitale.
Les armées, les dépêches, la dynastie et la diplomatie sont encore des exemples, sans mécanique de jeu.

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

Cette commande vérifie les types, le code (ESLint), le générateur de mondes et les règles de construction (Vitest), puis la compilation de production.
`npm test` lance seulement les tests.
Pour essayer la version de production : `npm run build`, puis `npm start`.

Dans la page, vérifiez que :

1. la carte apparaît, centrée sur Memses ;
2. glisser à la souris ou au doigt déplace la carte ;
3. la molette, le pincement et les boutons + et − changent le zoom ;
4. un clic sur une ville ou une province met à jour le panneau de droite ;
5. un clic dans le voile de tempête ou sur la croix revient à la fiche de l'impératrice ;
6. chaque bouton du menu ouvre sa vue ;
7. une dépêche en bas de l'écran ouvre le lieu ou la vue concernés ;
8. le bouton « Seed » de la carte ouvre l'aperçu et le choix d'un nouveau monde ;
9. recharger la page redonne le même monde et les mêmes chantiers ;
10. « Capital », puis « Construction » : un bâtiment lancé retire son coût, avance puis s'achève ;
11. un ordre impossible explique pourquoi ;
12. « Provinces » ouvre la fiche complète de chaque province ; on ne peut construire qu'à Memses ;
13. la carte redevient nette une à deux secondes après chaque changement de zoom.

Les ordres marqués d'un cadenas sont volontairement inactifs.

## La capitale

| Réglage | Fichier |
| --- | --- |
| Bâtiments : coûts, durées, effets, conditions | `src/core/capital/buildings.ts` |
| Niveaux de la capitale et emplacements | `src/core/capital/development.ts` |
| Ordres de construction et refus | `src/core/capital/construction.ts` |
| Ressources et bâtiments de départ | `src/core/campaign/start.ts` |
| Passage du temps | `src/core/campaign/advance.ts` |
| Durée réelle d'un jour (une seconde) | `src/services/gameClock.ts` |
| Nom de la capitale | `CAPITAL_NAME` dans `src/core/world/generateWorld.ts` |
| Nombre et taille des empires voisins | `START` dans `src/core/world/realms.ts` |

Le temps n'avance que lorsque la page est visible.
La partie est sauvegardée à part du monde, sous `infinite-empire.campaign`. Commencer un nouveau monde efface la partie en cours.

## Le monde généré

Chaque monde naît d'une **graine**, un court texte comme `KARU` ou `7QK2-M9XD`.
La même graine donne toujours le même monde, quel que soit le navigateur ; la casse et les espaces en trop sont ignorés.

**Créer un monde** : cliquez sur « Seed » en haut de la carte, saisissez une graine ou tirez-en une au hasard,
puis « Preview » et « Begin in this world ». Le monde choisi remplace celui qui est sauvegardé.

**Comparer deux mondes** : la même fenêtre montre les deux cartes et leur empreinte (*fingerprint*).
Deux empreintes identiques veulent dire deux mondes identiques.

**Sauvegarde** : le monde entier, et pas seulement sa graine, est gardé dans le stockage local du navigateur (environ 1,4 Mo).
Il ne change donc pas si le générateur évolue. Seule exception : un monde créé avant Memses garde ses terres,
mais ses puissances sont redistribuées au premier chargement. Effacer les données du navigateur l'efface aussi.
C'est un document JSON, prêt à aller dans une colonne `jsonb` de Supabase.

**Modifier le générateur** : tout changement des mondes produits fait échouer le test de l'empreinte.
Augmentez alors `GENERATOR_VERSION` dans `src/core/world/generateWorld.ts`, puis mettez l'empreinte à jour avec `npm test -- -u`.

| Étape (`src/core/world/`) | Rôle |
| --- | --- |
| `seed.ts`, `random.ts`, `noise.ts` | Graines, hasard reproductible, bruit |
| `regions.ts` | Régions et voile de tempête |
| `terrain.ts` | Altitude, chaînes de montagnes, canyons, dunes, volcans |
| `water.ts` | Nappes, lacs, sources, oasis, lits saisonniers |
| `climate.ts` | Température, fertilité, type de terrain |
| `resources.ts` | Gisements selon la géologie |
| `provinces.ts` | Découpage en 64 provinces |
| `realms.ts`, `settlements.ts`, `routes.ts` | Puissances, villes et sites, routes |
| `landmarks.ts`, `names.ts` | Lieux remarquables, noms nephariens |
| `generateWorld.ts`, `serialize.ts` | Assemblage, sauvegarde et empreinte |

## Architecture

```text
public/assets/        Images du jeu, classées par type
src/
  app/                Page et mise en page Next.js
  components/
    capital/          Écran de la capitale : ville, chantiers, croissance
    game/             Chargement de Phaser dans React
    layout/           Structure de l'écran : ressources, menu, panneau, dépêches
    province/         Fiche complète d'une province
    panels/           Contenu du panneau d'information
    ui/               Composants réutilisables (icônes, jauges, portrait…)
    views/            Une vue par entrée du menu
    world/            Fenêtre du monde : graine, aperçu, nouveau monde
  core/               Types et règles du jeu, sans Phaser ni React
    world/            Générateur de mondes
    capital/          Bâtiments, niveaux et ordres de construction
    campaign/         Partie en cours : départ, temps, sauvegarde
    calendar/         Saisons et années
    territory/        Contrôle et distance des provinces
  data/mock/          Données d'exemple
  game/
    assets/           Liste des images à charger
    bridge/           Messages échangés entre l'interface et Phaser
    config/           Couleurs, tailles, réglages de caméra
    map/              Dessin du monde, niveaux de détail, villes et caméra
    scenes/           Scènes Phaser
  i18n/               Textes fixes de l'interface
  services/           Génération en arrière-plan et sauvegarde locale
  state/              Monde en cours, vue ouverte et sélection
  styles/             Styles, couleurs et polices
```

L'interface et Phaser ne s'appellent jamais directement : ils communiquent par `src/game/bridge/gameEvents.ts`.

La carte est une pyramide de tuiles à cinq niveaux de finesse (`src/game/map/TileLayer.ts`). Le niveau affiché correspond aux pixels de l'écran.
Le sol est calculé pixel par pixel dans des processus parallèles (`src/game/map/ground/`) : un biome, une fonction dans `GroundPainter.ts`.
Les routes, frontières, arbres et lieux sont ensuite tracés par `MapPainter.ts`.

Pour traduire l'interface, copiez `src/i18n/en.ts`, puis choisissez la langue dans `src/i18n/index.ts`.

## Polices

Marcellus et Alegreya Sans sont incluses dans `src/styles/fonts/`, sous licence libre SIL Open Font License.

## Versions

Phaser est fixé en 3.90.0, car `npm install phaser` installerait la version 4.
TypeScript reste en 6.0, dernière série acceptée par la configuration ESLint de Next.js.
