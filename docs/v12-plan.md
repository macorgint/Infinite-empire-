# Plan de la version 12

La version 12 prolonge le code de la version 11. Elle ne remplace aucun système qui marche.

## Ce que l'inspection a montré

| Constat | Décision |
| --- | --- |
| Memses a deux menus de construction : ses 19 bâtiments à emplacements, et une liste réduite d'ouvrages | Un seul écran et un seul catalogue pour toutes les villes. Les bâtiments de Memses deviennent les « bâtiments de la couronne », rangés dans les mêmes catégories |
| Memses n'a pas de métiers : ses ouvrages tournent toujours avec une main-d'œuvre infinie | Memses reçoit une vraie population par métier, déduite sans perte des anciennes parties |
| Les postes et les habitants existent, mais rien ne dit ce qui manque avant de bâtir | Exigence de main-d'œuvre qualifiée, écoles par métier, priorités, métier encouragé |
| 7 états de relation, 30 démarches, traités, Concile : solide | On ajoute les huit positions stratégiques, les blocs, l'influence, les ruptures décidées par l'IA et les accords de Summat |
| `covert/` ne traite que la contrebande | Un module `intelligence/` nouveau pour les agents, les opérations et les crises |
| Tous les textes passent par `src/i18n`, lus au chargement des modules | Le dictionnaire devient vivant : la langue change sans recharger la partie |

## Sauvegardes

Le format passe de 8 à 9. Quatre sections neuves : `workforce`, `statecraft`, `intelligence`, `mentor`. Chacune naît vide, puis se remplit de ce
que la partie contient déjà. Une section abîmée est refaite seule. La langue et les réglages vivent hors de la partie.
Deux vraies parties de la version 11 rejoignent les tests (`src/core/campaign/saves`).

## Ordre

1. Règles et tests : main-d'œuvre, développement des villes, diplomatie, renseignement, Summat.
2. Migration.
3. Interface : ville unique, maquette, diplomatie, plans de la carte, accompagnement, réglages.
4. Français complet.
5. Vérification dans le navigateur, puis relecture des anciens systèmes.
