# Infinite Empire

Jeu web 2D de grande stratégie et de gestion dynastique, dans l'ancienne civilisation fictive de Nephar.
Le joueur commence avec une seule province, Memses, et y développe sa capitale, son économie et sa dynastie, jour après jour.
Autour de Memses, des royaumes gouvernés par de vrais souverains commercent, s'allient et se font la guerre.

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

Cette commande vérifie les types, le code (ESLint), le générateur de mondes, la carte et les règles de tous les systèmes du jeu (Vitest), puis la compilation de production.
`npm test` lance seulement les tests.
Pour essayer la version de production : `npm run build`, puis `npm start`.

Dans la page, vérifiez que :

1. la carte apparaît, centrée sur Memses ;
2. glisser à la souris ou au doigt déplace la carte ;
3. la molette, le pincement et les boutons + et − changent le zoom ;
4. un clic sur une ville, une province, une armée ou une route ouvre son panneau à droite, avec les ordres possibles ;
5. un clic dans le voile de tempête ou sur la croix referme ce panneau ;
6. chaque bouton du menu ouvre sa vue ;
7. « Affairs », en haut à droite, classe ce qui attend une réponse et ouvre le lieu ou la vue concernés ;
8. le bouton « Seed » de la carte ouvre l'aperçu et le choix d'un nouveau monde ;
9. recharger la page redonne le même monde et les mêmes chantiers ;
10. « Empire », puis « Construction » : un bâtiment lancé retire son coût, avance à chaque fin de semaine puis s'achève ;
11. un ordre impossible explique pourquoi ;
12. « Provinces » ouvre la fiche complète de chaque province ;
13. « Affairs », puis « Forecast » annonce la semaine suivante, et « Finish week » donne exactement ce résultat ;
14. deux appuis très rapides sur « Finish week » ne closent qu'une semaine ;
15. « Economy » : les sept onglets s'ouvrent, et un achat ou une vente change aussitôt les réserves ;
16. la carte redevient nette une à deux secondes après chaque changement de zoom ;
17. « Dynasty » : tous les onglets s'ouvrent, et un appui sur une personne de l'arbre ouvre sa fiche ;
18. « Family », puis « Call the matchmakers » : trois prétendants arrivent, et le mariage choisi change l'arbre ;
19. « Royal court » : nommer ou renvoyer un ministre change les gains affichés en haut de l'écran ;
20. une décision royale arrive dans les premières semaines ; elle arrête le temps jusqu'à la réponse ;
21. « Ruler », puis « Abdicate » (dès 50 ans, avec un héritier adulte) montre une succession sans attendre la mort du souverain ;
22. les onze plans de la carte (« Political », « Provinces », « Diplomatic », « Influence », « Trade », « Military », « Intelligence », « Economic », « Technology », « Terrain », « Exploration ») changent ses couleurs, sa légende et ses filtres ;
23. « Diplomacy » : ouvrir un royaume montre son souverain, son avis sur vous avec ses raisons, et ce que vous pouvez lui proposer ;
24. « Provinces » : une terre libre voisine se colonise, une cité indépendante s'intègre par la diplomatie ;
25. « Military » : recruter coûte des ressources et des hommes ; « Move », puis une province de la carte, trace la marche ;
26. « Declare war » montre toutes les conséquences avant de confirmer ; « War » suit ensuite le siège, la lassitude et la paix ;
27. « Government » : cinq factions, huit décisions et un gouverneur par province ;
28. au-delà de 60 % de zoom, un clic choisit une case et montre son terrain, ses gisements et ses atouts ; un second clic ouvre sa province ;
29. « Economic » : les gisements connus ont leur symbole, et un « ? » marque les provinces jamais parcourues ;
30. « Economic » : ses filtres changent la carte ;
31. le bouton rond lance le temps : la date avance, les quatre allures se choisissent, espace met en pause ;
32. « Exploration » : une expédition préparée apparaît sur la carte, avance chaque jour et dégage les terres inconnues ;
33. « Dynasty », puis « Family » et « Great houses » : éducation des enfants, attitude des maisons et mariages ;
34. « Technology » : choisir une technique, régler le budget et nommer des savants change la durée annoncée ;
35. une nouvelle partie n'a aucune route ; « Trade », puis « New trade route » : les deux bouts se choisissent sur la carte, coût, danger et bénéfice s'affichent avant de confirmer, et la route apparaît en construction ;
36. « Black market » : chaque affaire montre son risque et ses causes ; découverte, elle ouvre un incident à régler ;
37. « Dynasty », puis « Goals » : la manière de régner change les desseins proposés ;
38. « Study the battle first » montre l'avantage estimé, ses raisons et six plans de bataille ; le rapport explique ensuite l'issue ;
39. « Diplomacy », puis « Council of Thrones » : plaintes, votes et leurs raisons, sommets ;
40. chaque personne affiche « Gender: Male » ou « Gender: Female », et garde le même portrait partout ;
41. une province de l'empire propose « Found a City » : les cases se colorent, chacune dit pourquoi, et la ville paraît sur la carte ;
42. « Empire », puis « Cities » : chaque ville a ses quartiers, ses ouvrages et leurs voisinages ;
43. une route confirmée se dessine au sol, et sa caravane la parcourt ; en pause, elle s'arrête ;
44. un appui sur une route ou une caravane ouvre son panneau : améliorer, réparer, rappeler, confier à une autre route ;
45. « Economic », puis « Summ & crystals » : seules quelques terres portent le Summ, et un champ ne se pose pas ailleurs ;
46. « Trade », puis « Summat industry » : recette, cristaux, politique, lois étrangères et acheteurs ;
47. une nouvelle partie s'ouvre sur l'accueil : langue, douze leçons ou exploration libre ;
48. « Empire » : Memses et chaque ville partagent « Overview », « Construction », « Workforce » et « City Builder » ;
49. « Construction » : une fiche montre chaque condition, remplie ou non, et le chemin vers ce qui manque ;
50. « City Builder » : un chantier lancé paraît sur la maquette, et un bâtiment touché ouvre sa fiche ;
51. « Workforce » : encourager un métier ou donner la priorité à un bâtiment change les postes pourvus ;
52. « Diplomacy » : blocs, accords sur le Summat, agents et missions, avec les chances et leurs raisons ;
53. les plans « Influence » et « Intelligence » colorent la carte et proposent leurs actions ;
54. la roue dentée ouvre les paramètres : passer en français change tout l'écran aussitôt, et le choix reste après un rechargement ;
55. une nouvelle partie demande sa difficulté : Noble, Prince ou Pharaon ; les paramètres la montrent et permettent d'en changer ;
56. le Conseil impérial, à droite de la carte : un appui sur un conseil mène à l'écran où agir, la croix l'écarte ;
57. le rouleau de la barre du haut ouvre le Conseil : désaccords, événements récents, conseils passés et réglages ;
58. un récit s'ouvre quand la situation s'y prête : chaque réponse annonce son prix, son risque et ce qu'elle laisse ;
59. « Chronicle » : l'histoire de l'empire avec ses filtres, le bilan de chaque règne et les nouvelles du moment ;
60. l'emblème sous le souverain ouvre « Ages of Nephar » : âge présent, besoins remplis ou non, institutions, développement des autres cours ;
61. « Dynasty », puis « Marriages » : le registre se filtre, et « Negotiate » montre la dot, les promesses et chaque raison de la réponse ;
62. « Household » : les mesures disent leur effet sur les naissances, sans promettre d'enfant ; « A private matter » se cache, s'avoue ou se découvre ;
63. « Foreign crowns » : d'où vient chaque droit, quels trônes sont ouverts, et ce que chaque union pense de vous ;
64. le plan « Diplomatic » a trois filtres de plus : liens de famille, terres des maisons et monuments ;
65. « Political » n'écrit que les noms des royaumes et des villes ; « Provinces » montre chaque province, son nom et son propriétaire ;
66. « Empire », puis « People and Homes » : naissances, décès, arrivées et départs, ce qui les explique, et l'occupation de chaque sorte de logement ;
67. un mot souligné de points ouvre sa définition ; `Échap` ou un appui ailleurs la ferme ;
68. un bouton éteint dit toujours ce qui manque et, quand un chemin existe, y mène ;
69. les paramètres rouvrent chaque leçon et montrent le glossaire avec le sens des couleurs.

## La capitale

| Réglage | Fichier |
| --- | --- |
| Bâtiments : coûts, durées, effets, conditions | `src/core/capital/buildings.ts` |
| Niveaux de la capitale et emplacements | `src/core/capital/development.ts` |
| Ordres de construction et refus | `src/core/capital/construction.ts` |
| Ressources et bâtiments de départ | `src/core/campaign/start.ts` |
| Fin de semaine | `src/core/campaign/advance.ts` |
| Jours par semaine et semaines par saison | `src/core/calendar/calendar.ts` |
| Nom de la capitale | `CAPITAL_NAME` dans `src/core/world/generateWorld.ts` |
| Nombre et taille des empires voisins | `START` dans `src/core/world/realms.ts` |

Le temps coule en continu (voir « La civilisation vivante ») ; le sablier clôt la semaine d'un coup. « Skip ahead » en enchaîne jusqu'à six et s'arrête dès qu'une décision est utile.
La partie est sauvegardée à part du monde, sous `infinite-empire.campaign`. Commencer un nouveau monde efface la partie en cours.

## L'économie

Six ressources : cobalt (la monnaie, `gold` dans le code), nourriture, eau, pierre, influence et cristaux.
`planWeek` (`src/core/economy/plan.ts`) calcule toute la semaine sans rien modifier. L'interface l'affiche comme prévision,
et `advanceWeek` l'applique une seule fois : prévision et résultat ne peuvent pas différer.
Aucun composant React ne calcule de production.

| Réglage | Fichier (`src/core/economy/` sauf mention) |
| --- | --- |
| Nom de la monnaie | `CURRENCY_NAME` dans `src/i18n/names.ts` |
| Production, eau et entretien des bâtiments | `src/core/capital/buildings.ts` |
| Production de base, bonus de terrain | `production.ts`, `context.ts` |
| Consommation, pertes | `consumption.ts` |
| Impôts, entretien, administration | `treasury.ts` |
| Population et satisfaction | `population.ts` |
| Capacités de stockage | `storage.ts` |
| Prix, limites et marge des marchands | `resources.ts`, `marketPrices.ts` |
| Décrets, effets temporaires | `decrees.ts`, `modifiers.ts` |
| Événements | `eventLibrary.ts`, tirage dans `events.ts` |
| Objectifs et récompenses | `objectives.ts` |
| Alertes, remèdes et état de l'empire | `alerts.ts` |
| Textes | `src/i18n/economyTexts.ts` |

**Ajouter un événement** : son identifiant dans `src/core/types/economy.ts`, ses règles dans `eventLibrary.ts`, ses textes dans
`economyTexts.ts` et son dessin dans `src/components/economy/EventScene.tsx`. TypeScript signale ce qui manque.

**Équilibrage** : `src/core/campaign/bots.ts` contient cinq joueurs automatiques, un par stratégie. Les tests les font jouer pour vérifier
qu'aucune stratégie n'échoue. Ils ne servent jamais dans le jeu.

**Anciennes parties** : une sauvegarde d'avant l'économie garde sa ville, ses réserves et ses chantiers. Elle reçoit de l'eau et, si besoin,
une petite production de départ (`heritage`) pour ne pas commencer en crise.

## La dynastie

Une saison de jeu (neuf semaines) vaut **une année de vie** : un règne dure environ 200 à 400 semaines.
La partie ne se termine jamais : une succession trouve toujours quelqu'un.
Tout hasard vient de la graine, de la semaine et du sujet (`dynastyRandom`) : recharger la page ne change pas un tirage.
Une personne est désignée partout par son identifiant ; `characters` contient les vivants et les morts.

| Réglage | Fichier (`src/core/dynasty/` sauf mention) |
| --- | --- |
| Nom, caractère et attributs du fondateur | `state.ts` |
| Titre « Pharaoh » | `title` dans `src/i18n/dynastyTexts.ts` |
| Semaines par année de vie, âge adulte | `time.ts` |
| Traits, attributs, talents | `traits.ts`, `attributes.ts`, `abilities.ts` |
| Effets sur l'économie et leurs limites | `effects.ts` |
| Santé et longévité | `health.ts` |
| Expérience et niveaux | `progression.ts` |
| Mariages et naissances | `marriage.ts` |
| Ordre de succession et crises | `succession.ts` |
| Cour, traitements, nominations | `court.ts` |
| Opinions et loyauté | `relationships.ts`, `favour.ts` |
| Légitimité, prestige, réputation | `standing.ts` |
| Surnoms des souverains | `epithets.ts` |
| Rêves et objectifs | `ambitions.ts`, `objectives.ts` |
| Décisions | `decisionLibrary.ts`, tirage dans `decisions.ts` |
| Rapport royal | `briefing.ts` ; durée d'absence dans `src/services/visitStorage.ts` |
| Textes | `src/i18n/dynastyTexts.ts`, `src/i18n/decisionTexts.ts` |
| Portraits provisoires | `src/components/dynasty/CharacterPortrait.tsx` |

**Ajouter une décision** : son identifiant dans `src/core/types/dynasty.ts`, ses règles dans `decisionLibrary.ts` (toujours un choix gratuit)
et ses textes dans `decisionTexts.ts`. TypeScript et les tests signalent ce qui manque.

**Anciennes parties** : une sauvegarde d'avant la dynastie garde tout. Kherune en prend la tête, comme si la maison existait depuis le début.

## Les royaumes

Le module `src/core/realm/` fait vivre la carte politique : 64 provinces, des empires, des cités indépendantes et des terres libres.
Chaque fin de semaine, `advance.ts` traite tous les royaumes une seule fois et dans un ordre fixe : revenus, relations et traités,
décisions des souverains, marches, batailles et sièges, provinces, factions, puis événements.
Les voisins suivent les mêmes coûts et les mêmes règles que le joueur. Tout hasard vient de la graine (`realmRandom`).

| Réglage | Fichier (`src/core/realm/` sauf mention) |
| --- | --- |
| Royaumes de départ, souverains, gouvernements | `state.ts`, `people.ts`, `governments.ts` |
| Avis d'un royaume et raisons | `relations.ts` |
| Actions diplomatiques, chances de succès | `diplomacy.ts` |
| Traités et rupture | `treaties.ts` |
| Unités, recrutement, solde | `units.ts`, `armies.ts` |
| Marche et ravitaillement | `movement.ts` |
| Combats et sièges | `combat.ts`, `sieges.ts` |
| Déclaration, objectifs, justification | `wars.ts` |
| Lassitude et conditions de paix | `weariness.ts`, `peace.ts` |
| Colonisation, annexion, occupation | `conquest.ts`, `lands.ts` |
| Gouverneurs et politiques de province | `governance.ts` |
| Factions et décisions | `factions.ts` |
| Événements politiques | `events.ts` |
| Conduite des autres royaumes | `ai.ts` |
| Conseils et rapport impérial | `briefing.ts` |
| Plans de la carte | `src/game/map/mapPlan.ts` |
| Ce que le joueur connaît du monde | `src/core/exploration/index.ts` |
| Textes | `src/i18n/realmTexts.ts`, `src/i18n/describeRealm.ts` |

**Équilibrage** : `src/core/campaign/realmBots.ts` contient des joueurs automatiques (passif, pacifique, diplomate, conquérant).
`simulation.test.ts` les fait régner 162 semaines dans trois mondes et contrôle chaque semaine que l'état reste cohérent.

**Anciennes parties** : une sauvegarde d'avant les royaumes garde sa ville, son économie et sa dynastie. Le monde politique y est ajouté
à partir de la carte déjà enregistrée, et Memses reste la capitale.

## La civilisation vivante

Depuis la version 9, le temps coule. Une semaine de dix jours reste l'unité de l'économie et de la politique ;
les expéditions, les caravanes et les convois avancent **chaque jour**.

| Allure | Durée d'un jour |
| --- | --- |
| Lente | 10 s |
| Normale | 5 s |
| Rapide | 2 s |
| Très rapide | 0,8 s |

`src/core/simulation/clock.ts` ne contient que cette conversion : les règles du jeu ne lisent jamais l'heure.
`advanceDay` (`src/core/campaign/advance.ts`) joue un jour à la fois ; le même nombre de jours donne le même résultat à toutes les allures.
Le temps s'arrête en pause, devant une question, et quand la page est masquée ou fermée. Rien ne se passe pendant l'absence.
Raccourcis : espace pour la pause, 1 à 4 pour l'allure.

| Réglage | Fichier |
| --- | --- |
| Durée d'un jour | `DAY_LENGTH` dans `src/core/simulation/clock.ts` |
| Buts, escortes, vivres et dangers d'une expédition | `src/core/exploration/expeditions.ts` |
| Terrains : durée de marche et danger | `src/core/atlas/index.ts` |
| Lieux à découvrir, mystères et leurs trois issues | `src/core/exploration/sites.ts`, `mysteries.ts` |
| Reliques et minéraux rares rapportés | `src/core/exploration/spoils.ts` |
| Voies d'éducation, maîtres | `src/core/families/education.ts`, `mentors.ts` |
| Attitude des maisons, intrigues, affaires de famille | `src/core/families/stance.ts`, `plots.ts`, `matters.ts` |
| Techniques : coût, conditions, effets | `src/core/research/technologies.ts` |
| Marchandises et ateliers | `src/core/trade/goods.ts`, `workshops.ts` |
| Prix des villes étrangères, contrats | `src/core/trade/markets.ts`, `contracts.ts` |
| Ce que chaque gouvernement interdit | `RESTRICTIONS` dans `src/core/covert/laws.ts` |
| Risque d'être découvert, incidents | `src/core/covert/detection.ts`, `incidents.ts` |
| Desseins du règne et manières de régner | `src/core/aims/library.ts` |
| Nouvelles et leur importance | `src/core/journal/index.ts` |
| Effets durables réunis | `src/core/empire/boons.ts` |
| Textes | `livingTexts.ts`, `explorationTexts.ts`, `familyTexts.ts`, `technologyTexts.ts`, `tradeTexts.ts`, `covertTexts.ts`, `aimTexts.ts` dans `src/i18n/` |

**Ajouter une technique, une marchandise ou un dessein** : son identifiant dans `src/core/types/`, ses règles dans la table du module et ses textes
dans `src/i18n/`. TypeScript signale ce qui manque.

**Équilibrage** : `src/core/campaign/livingBots.ts` contient cinq joueurs automatiques, un par manière de régner.
`integration.test.ts` les fait régner 180 semaines et contrôle que l'état reste cohérent.

**Anciennes parties** : une sauvegarde d'avant la version 9 garde sa ville, sa dynastie, ses royaumes et ses terres parcourues.
Les nouveaux systèmes y commencent au repos.

## La grande stratégie

La version 10 fait de la carte le centre du jeu. Elle a été construite par étapes : genre et portraits, règles (diplomatie, Concile,
unités, commandants, batailles, routes, savoir des royaumes), sauvegardes, puis interface.

| Réglage | Fichier |
| --- | --- |
| Genre enregistré, portraits et traits de famille | `src/core/types/dynasty.ts`, `src/core/dynasty/generation.ts`, `src/components/dynasty/` |
| Confiance, torts, rivalités, ambassades | `src/core/realm/relations.ts`, `diplomacy.ts` |
| Vie des cours étrangères et motifs de leurs décisions | `src/core/realm/court.ts`, `decisions.ts` |
| Concile : plaintes, votes, sanctions, sommets | `src/core/council/` |
| Unités et catégories | `src/core/realm/units.ts` |
| Façons de combattre | `src/core/realm/tactics.ts` |
| Caractères, expérience et danger des commandants | `src/core/realm/commanders.ts` |
| Techniques des autres royaumes, échanges de savoir | `src/core/realm/learning.ts`, `science.ts` |
| Routes entre royaumes étrangers | `src/core/realm/lanes.ts` |
| État, propositions et incidents des routes | `src/core/trade/status.ts`, `proposals.ts`, `routeEvents.ts` |
| Plans, filtres et lignes de la carte | `src/game/map/mapPlan.ts`, `routePlan.ts` |
| Panneaux ouverts depuis la carte | `src/components/panels/` |
| Didacticiel en dix-sept leçons | `src/components/layout/GrandGuide.tsx` |
| Passage des anciennes parties | `src/core/campaign/migrations/v10.ts` |
| Textes | `grandTexts.ts`, `courtTexts.ts`, `stageTexts.ts` dans `src/i18n/` |

**Aucune route au départ** : une nouvelle partie n'a aucune route de commerce, ni à Memses ni entre les autres royaumes.
Le joueur trace les siennes. Les royaumes n'en ouvrent entre eux que plus tard, quand un manque, un surplus ou une amitié le justifie.

**Anciennes parties** : une sauvegarde de la version 9 garde tout. Une copie d'avant la conversion reste dans
`infinite-empire.campaign.before-v10`. Le genre déjà noté est conservé (« man » devient « male »), et les accords
de commerce que des royaumes étrangers avaient déjà signés deviennent des routes visibles, au même revenu.
Deux vraies sauvegardes de la version 9 servent de tests (`src/core/campaign/saves/`).

## Le monde habité

La version 11 ajoute au même monde des villes, des routes, des caravanes et l'industrie du Summat. Tout avance avec l'horloge
centrale (`advanceDay`) : aucun système n'a son propre minuteur, et la pause les arrête tous.

| Réglage | Fichier |
| --- | --- |
| Fonder une ville : cases, coût, places | `src/core/cities/suitability.ts`, `founding.ts` |
| Ouvrages, quartiers, âges et voisinages | `src/core/cities/works.ts` |
| Population, humeur et migrations | `src/core/cities/population.ts`, `report.ts` |
| Villes des autres royaumes | `src/core/cities/foreign.ts` |
| Routes au sol : tracé, améliorations, usure | `src/core/roads/index.ts` |
| Caravanes possédées et leurs affectations | `src/core/trade/fleet.ts`, `caravans.ts` |
| Terres à Summ | `src/core/summat/terrain.ts` |
| Transformation, échelles et cristaux | `src/core/summat/production.ts` |
| Lois étrangères, demande et délégations | `src/core/summat/laws.ts`, `buyers.ts` |
| Filières privées et accusations | `src/core/summat/networks.ts`, `accusations.ts` |
| Ce que la carte dessine | `src/game/map/civicPlan.ts` |
| Panneaux | `src/components/civic/` |
| Passage des anciennes parties | `src/core/campaign/migrations/v11.ts` |
| Textes | `src/i18n/cityTexts.ts`, `summatTexts.ts` |

**Le Summ et le Summat** : le Summ est une plante rare, le cristal un minéral. Le Summat est une drogue, un produit fini.
Une usine consomme 5 Summ et 1 cristal pour donner 2 Summat. Aucun autre chemin n'en crée : ni champ, ni atelier, ni achat.

**Anciennes parties** : une sauvegarde de la version 10 garde tout, et une copie reste dans `infinite-empire.campaign.before-v11`.
Ses routes ouvertes reçoivent un tracé et une caravane, les capitales étrangères leur ville, chaque royaume sa loi.
La version 10 ne contenait ni Summ ni Summat. Si une partie porte malgré tout une ancienne « plantation de Summat », elle devient un champ de Summ.
Une section abîmée repart de zéro sans toucher au reste.

## Villes, diplomatie et langue

La version 12 donne à toutes les villes le même écran, aux cours une politique qui se passe du joueur, et au jeu deux langues.

| Réglage | Fichier |
| --- | --- |
| Métiers, postes, priorités et équipes de chantier | `src/core/cities/labour.ts` |
| Catalogue commun et rôles tenus par la couronne | `src/core/cities/catalogue.ts`, `src/components/city/options.ts` |
| Maquette de la ville | `src/game/city/`, `src/components/city/CityModel.tsx` |
| Huit positions diplomatiques | `src/core/statecraft/standing.ts` |
| Blocs, influence, ruptures et fractures | `src/core/statecraft/blocs.ts`, `influence.ts`, `geopolitics.ts` |
| Accords sur le Summat, dépendance, suspensions | `src/core/statecraft/accords.ts`, `dependency.ts` |
| Agents, missions, crises et complots étrangers | `src/core/intelligence/` |
| Accueil, leçons et conseils | `src/core/mentor/`, `src/components/mentor/` |
| Paramètres et langue | `src/state/settings.ts`, `src/i18n/language.ts` |
| Passage des anciennes parties | `src/core/campaign/migrations/v12.ts` |

**Main-d'œuvre** : chaque habitant a un métier, sept sur dix travaillent, et chaque poste prend une seule personne.
Un bâtiment mal pourvu produit moins. Un chantier qualifié attend que son équipe existe.

**Langues** : l'anglais est la langue de départ. Les textes anglais sont dans `src/i18n/*Texts.ts` et `en.ts`, les français dans `src/i18n/fr/`.
Chaque dictionnaire passe par `live()`, qui lit la langue au moment d'afficher ; un texte français absent laisse voir l'anglais.
Un nouveau texte s'ajoute des deux côtés : le compilateur signale un oubli, et `french.test.ts` refuse une phrase restée en anglais ou un nom propre traduit.
Une constante de module ne doit garder qu'un groupe de textes, jamais une phrase : elle resterait dans la langue du chargement.
La langue vit dans le navigateur, hors des sauvegardes.

**Anciennes parties** : une sauvegarde de la version 11 garde tout, et une copie reste à côté. Ses habitants reçoivent les métiers que demandent ses bâtiments.
Les blocs, accords et agents partent de rien. L'accueil ne s'impose pas à une partie déjà commencée.

## L'Empire vivant

La version 13 fait parler ce que le jeu savait déjà : un Conseil, des récits, une chronique et trois niveaux de difficulté.

| Réglage | Fichier |
| --- | --- |
| Chiffres des trois difficultés | `src/core/difficulty/levels.ts`, le seul tableau |
| Origine et priorité des conseils | `src/core/advisor/sources.ts` |
| Désaccords, rythme et mémoire du Conseil | `src/core/advisor/debates.ts`, `counsel.ts` |
| Récits, étapes, réponses | `src/core/story/tales.ts`, textes dans `src/i18n/storyTexts.ts` |
| Traces laissées par les décisions | `src/core/story/legacies.ts`, `echoes.ts` |
| Événements des autres cours | `src/core/story/abroad.ts` |
| Ce que l'historien garde, seuils | `src/core/annals/keep.ts` |
| Catégories et bilans de règne | `src/core/annals/reigns.ts` |
| Nom de la capitale | `src/core/world/capital.ts` |
| Passage des anciennes parties | `src/core/campaign/migrations/v13.ts` |

**Conseil** : un conseil naît d'une alerte, d'une menace, d'une affaire de famille ou d'une occasion réelle, et n'est donné que si l'action est possible.
Une alerte reste tant que son motif dure. Une idée se retire d'elle-même. Un conseil écarté ne revient que si la situation change.

**Ajouter un récit** : une entrée dans `tales.ts`, ses textes en anglais et en français. `living.test.ts` refuse une étape ou une réponse sans texte,
et `story.test.ts` une étape sans issue, une réponse gratuite et sans revers, ou une question à laquelle un trésor vide ne pourrait pas répondre.

**Difficulté** : Prince vaut les chiffres d'avant la version 13. Pharaon ne donne rien aux rivaux : le premier jour, leur monde est le même à tous les niveaux.
Les règles se lisent au moment du calcul, donc un changement ne touche jamais au passé.

**Anciennes parties** : une sauvegarde de la version 12 continue en Prince et une copie reste à côté. L'historien commence le jour du chargement, sans inventer d'hier.

## Les Âges et les lignées

La version 15 ajoute une histoire longue, les Âges de Nephar, et donne à chaque personne une vie : un nom de famille, une réputation, un but, des amis, des secrets.

| Réglage | Fichier |
| --- | --- |
| Besoins, prix, institutions et ouvrages de chaque âge | `src/core/ages/definitions.ts`, le seul tableau |
| Passage à l'âge suivant, monuments classés, réactions | `src/core/ages/proclaim.ts` |
| Rythme des autres cours | `src/core/ages/courts.ts` |
| Identité d'une époque, tirée des faits | `src/core/ages/identity.ts` |
| Buts, réputation, titres | `src/core/lineage/life.ts` |
| Amis, rivaux, alliés, maîtres | `src/core/lineage/ties.ts` |
| Foyer, coutumes, chances de naissance | `src/core/lineage/household.ts` |
| Liaisons, enfants cachés, légitimation | `src/core/lineage/secrets.ts` |
| Registre, promesses de mariage | `src/core/lineage/registry.ts`, `terms.ts` |
| Terres, essor et déclin des maisons | `src/core/lineage/nobility.ts` |
| Familles royales étrangères | `src/core/lineage/courts.ts` |
| Trônes ouverts, unions, intégration | `src/core/lineage/unions.ts` |
| Les cinq mesures d'un prétendant, et leur poids au premier jour d'un règne | `src/core/lineage/succession.ts` |
| Conseils sur ces sujets | `src/core/advisor/lineage.ts` |
| Passage des anciennes parties | `src/core/campaign/migrations/v15.ts` |

**Âges** : un âge ne s'achète pas. Il demande un socle (temps, techniques, habitants, ouvrages…) et quelques voies au choix, puis une institution.
Aucun bâtiment n'est remplacé : les ouvrages dépassés produisent un peu moins, et un vieux monument devient un symbole.

**Mariages étrangers** : un mariage n'annexe jamais. Il donne un droit aux enfants, et ce droit ne se plaide que devant un trône ébranlé.
Chaque cour ne garde que quelques membres à marier : la rareté vient de là.

**Secrets** : une liaison ne concerne que des adultes de vingt ans et plus, jamais de proches parents. Un enfant né hors mariage n'hérite pas, sauf légitimation.

**Anciennes parties** : une sauvegarde de la version 13 garde ses maisons et ses mariages. Son âge se déduit de ce que l'empire est déjà, et les familles royales étrangères arrivent le jour du chargement.
Pour rester légère, une sauvegarde n'écrit que ce qui sort de l'ordinaire chez une personne (`packPeople` dans `src/core/lineage/state.ts`).

## Le monde vivant

La version 16 fait vivre les royaumes selon leurs besoins, donne aux habitants de vrais logements, et explique chaque refus.

| Réglage | Fichier |
| --- | --- |
| Besoins et choix des royaumes étrangers | `src/core/realm/homeland.ts` |
| Cinq sortes de logements, qui peut y vivre | `src/core/cities/housing.ts` |
| Causes d'un problème et remèdes | `src/core/advisor/diagnosis.ts`, `src/components/help/DiagnosisCard.tsx` |
| Conditions d'un chantier et raccourcis | `src/components/city/options.ts` |
| Termes du glossaire | `src/i18n/glossaryTexts.ts` |
| Mots reconnus dans un texte et leur couleur | `src/i18n/lexicon.ts`, `src/components/text/Rich.tsx`, `src/styles/ink.css` |
| Passage des anciennes parties | `src/core/campaign/migrations/v16.ts` |

**Couleurs** : royaumes en vert, personnes en bleu, ressources en or, techniques en turquoise, maisons en violet, menaces en rouge. Une ville reste neutre.
Un texte passe par `Rich` pour recevoir couleurs et définitions ; `plain` garde la couleur sans ouvrir de définition, par exemple dans un bouton.

**Logements** : un logement ordinaire n'attire jamais de nobles. Chaque sorte dit qui peut y vivre, et une ville sans place cesse de grandir.

**Anciennes parties** : une sauvegarde de la version 15 garde tout, et une copie reste dans `infinite-empire.campaign.before-v16`.
Deux vraies sauvegardes de la version 15 servent de tests (`src/core/campaign/saves/`).

## Le monde généré

Chaque monde naît d'une **graine**, un court texte comme `KARU` ou `7QK2-M9XD`.
La même graine donne toujours le même monde, quel que soit le navigateur ; la casse et les espaces en trop sont ignorés.

Le monde est une grille de 55 × 48 **cases hexagonales**. Chacune a un identifiant fixe (`q,r`, ses coordonnées axiales), un milieu,
un relief, une altitude, de l'eau, une fertilité et au plus un gisement. Les cases composent les 64 provinces, qui restent l'unité
d'administration : on construit, on gouverne et on conquiert une province entière. Le propriétaire d'une case est celui de sa province ;
il n'est écrit nulle part ailleurs, si bien qu'une conquête change aussitôt toutes ses cases.

**Créer un monde** : cliquez sur « Seed » en haut de la carte, saisissez une graine ou tirez-en une au hasard,
puis « Preview » et « Begin in this world ». Le monde choisi remplace celui qui est sauvegardé.

**Comparer deux mondes** : la même fenêtre montre les deux cartes et leur empreinte (*fingerprint*).
Deux empreintes identiques veulent dire deux mondes identiques.

**Sauvegarde** : le monde entier, et pas seulement sa graine, est gardé dans le stockage local du navigateur (environ 150 Ko).
Il ne change donc pas si le générateur évolue. Seule exception : un monde créé avant que la capitale existe garde ses terres,
mais ses puissances sont redistribuées au premier chargement. Effacer les données du navigateur l'efface aussi.
C'est un document JSON, prêt à aller dans une colonne `jsonb` de Supabase.

**Mondes d'avant les cases** (format 2) : `upgrade.ts` déduit les cases de l'ancienne carte sans rien tirer à nouveau. Provinces, royaumes,
villes, noms et partie en cours ne changent pas. L'ancienne sauvegarde est d'abord copiée sous `infinite-empire.world.before-hexes` ;
si la place manque, rien n'est remplacé et le monde est converti à chaque ouverture. La même graine donne d'autres terres dans un monde neuf.

**Modifier le générateur** : tout changement des mondes produits fait échouer le test de l'empreinte.
Augmentez alors `GENERATOR_VERSION` dans `src/core/world/generateWorld.ts`, puis mettez l'empreinte à jour avec `npm test -- -u`.

| Étape (`src/core/world/`) | Rôle |
| --- | --- |
| `seed.ts`, `random.ts`, `noise.ts` | Graines, hasard reproductible, bruit |
| `hex.ts`, `graph.ts` | Cases, voisines, distances ; parcours de la grille |
| `biomes.ts`, `tiles.ts`, `tileTraits.ts` | Milieux, lecture et atouts d'une case |
| `regions.ts` | Régions et voile de tempête |
| `terrain.ts` | Altitude, chaînes de montagnes, canyons, volcans |
| `water.ts` | Nappes, lacs, sources, oasis, lits saisonniers |
| `climate.ts` | Température, fertilité, milieu de chaque case |
| `resources.ts` | Gisements selon la géologie |
| `provinces.ts` | Découpage en 64 provinces |
| `realms.ts`, `settlements.ts`, `routes.ts` | Puissances, villes et sites, routes |
| `landmarks.ts`, `names.ts` | Lieux remarquables, noms nephariens |
| `generateWorld.ts`, `serialize.ts` | Assemblage, sauvegarde et empreinte |
| `upgrade.ts` | Conversion des mondes d'avant les cases |

## Architecture

```text
public/assets/        Images du jeu, classées par type
src/
  app/                Page et mise en page Next.js
  components/
    civic/            Villes, ouvrages, routes, caravanes et industrie du Summat
    city/             Gestion commune des villes : vue d'ensemble, construction, main-d'œuvre, maquette
    diplomacy/        Blocs, accords sur le Summat, renseignement
    mentor/           Accueil, leçons, conseils et paramètres
    aims/, covert/, exploration/, journal/, technology/, trade/   Écrans de la civilisation vivante
    ages/, lineage/   Âges de Nephar ; foyer, registre, négociation et couronnes étrangères
    capital/          Écran de la capitale : ville, chantiers, croissance
    dynasty/          Souverain, arbre, succession, cour, chronique, portraits et fenêtres royales
    economy/          Tableau de bord : réserves, trésor, marché, conseil, bilan
    game/             Chargement de Phaser dans React
    layout/           Structure de l'écran : temps et réserves, affaires, menu, plans de la carte, annonces, didacticiel
    province/         Fiche complète d'une province
    realm/            Royaumes, traités, armées, batailles et affaires d'État
    panels/           Contenu du panneau d'information
    ui/               Composants réutilisables (icônes, jauges, onglets…)
    views/            Une vue par entrée du menu
    world/            Fenêtre du monde : graine, aperçu, nouveau monde
  core/               Types et règles du jeu, sans Phaser ni React
    world/            Générateur de mondes
    capital/          Bâtiments, niveaux et ordres de construction
    economy/          Production, consommation, population, trésor, marché, événements, objectifs
    ages/             Âges de Nephar : besoins, passages, cours étrangères
    lineage/          Vies, foyers, secrets, maisons, registre et unions
    dynasty/          Personnages, famille, succession, cour, décisions, chronique
    realm/            Royaumes, diplomatie, armées, guerres, occupation, factions
    cities/, roads/   Villes et routes posées sur la carte
    summat/           Summ, Summat, lois et contrebande
    statecraft/       Positions, blocs, influence, accords et dépendance
    intelligence/     Agents, missions, crises et complots
    mentor/           Leçons et conseils
    council/          Concile des trônes : plaintes, votes, sanctions, sommets
    simulation/       Horloge et moments prévus
    atlas/            Terrains à traverser et itinéraires
    exploration/      Terres parcourues, expéditions, découvertes et mystères
    families/         Grandes maisons, éducation, liens, intrigues
    research/         Techniques, savants et savoir de terrain
    trade/, covert/   Commerce légal ; contrebande et incidents
    aims/             Desseins du règne
    empire/           Effets durables et lignes de budget communs
    journal/          Registre des nouvelles
    campaign/         Partie en cours : départ, fin de semaine, sauvegarde
    calendar/         Semaines, saisons et années
    territory/        Contrôle et distance des provinces
  game/
    assets/           Liste des images à charger
    bridge/           Messages échangés entre l'interface et Phaser
    city/             Dessin de la maquette de ville
    config/           Couleurs, tailles, réglages de caméra
    map/              Dessin du monde, niveaux de détail, villes et caméra
    scenes/           Scènes Phaser
  i18n/               Textes de l'interface, en anglais ; `fr/` porte le français
  services/           Génération en arrière-plan et sauvegarde locale
  state/              Monde et partie en cours, vue ouverte et sélection
  styles/             Styles, couleurs et polices
```

L'interface et Phaser ne s'appellent jamais directement : ils communiquent par `src/game/bridge/gameEvents.ts`.

La carte est une pyramide de tuiles à cinq niveaux de finesse (`src/game/map/TileLayer.ts`). Le niveau affiché correspond aux pixels de l'écran.
Le sol est calculé pixel par pixel dans des processus parallèles (`src/game/map/ground/`) : un milieu, des couleurs dans `palette.ts` et un motif dans `GroundPainter.ts`.
Les routes, frontières, arbres et lieux sont ensuite tracés par `MapPainter.ts`, sur deux couches : une conquête ne repeint que les frontières.
Les seuils de zoom (royaume, province, case) sont dans `DETAIL` (`src/game/config/constants.ts`), les symboles des gisements dans `resourceIcons.ts`.

## Polices

Marcellus et Alegreya Sans sont incluses dans `src/styles/fonts/`, sous licence libre SIL Open Font License.

## Versions

Phaser est fixé en 3.90.0, car `npm install phaser` installerait la version 4.
TypeScript reste en 6.0, dernière série acceptée par la configuration ESLint de Next.js.
