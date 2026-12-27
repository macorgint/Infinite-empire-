# Plan de la version 13, « L'Empire vivant »

La version 13 prolonge le code de la version 12. Elle ne remplace aucun système qui marche.

## Ce que l'inspection a montré

| Constat | Décision |
| --- | --- |
| `mentor/advice.ts` propose des développements et `economy/alerts.ts` signale les dangers, chacun dans son coin | Un seul module `advisor/` les lit tous les deux, ajoute ce qui manque et prête sa voix à cinq conseillers. Le panneau de développement cède sa place au Conseil |
| Quatre familles d'événements existent (économie, décisions royales, affaires d'État, affaires des maisons) : 14 + 34 + 17 cas, tous à une seule étape | Elles restent. Un module `story/` ajoute des récits à plusieurs étapes et des conséquences qui durent, lues par la suite |
| La chronique de la maison est permanente mais ne connaît que la dynastie ; le registre connaît tout mais oublie après 240 entrées | La Chronique impériale prolonge la chronique de la maison : mêmes entrées, plus de sortes, des lieux et des royaumes. Le registre reste le journal des nouvelles |
| Aucune difficulté : les chiffres sont écrits dans chaque module | Un seul tableau `difficulty/`. Le niveau Prince vaut exactement les chiffres d'hier |
| Les cours étrangères paient déjà les mêmes prix que le joueur | Pharaon change leur jugement, jamais leurs réserves ni ce qu'elles savent |
| La capitale s'appelle Memses, le brief écrit Memphis | Un seul nom dans `world/capital.ts`. Les parties sauvegardées suivent à la lecture. Revenir en arrière ne demande qu'une ligne |

## Sauvegardes

Le format passe de 9 à 10. Quatre sections neuves : `difficulty`, `story`, `annals`, `counsel`. Une ancienne partie devient une partie Prince : ses
règles ne bougent pas. Sa chronique est gardée mot pour mot. Une section abîmée est refaite seule. La partie d'avant est copiée sous `before-v13`.

## Risques et garde-fous

- Le temps attend les questions du trône : un récit ne s'ouvre que si aucune autre question n'est posée, et jamais deux semaines de suite.
- Rien ne se calcule par image. Récits, chronique et règles vivent dans la clôture de la semaine ; le Conseil ne relit la partie que lorsqu'elle change.
- La chronique est permanente : seules les entrées qui comptent y entrent.
- Changer de niveau en cours de partie ne touche qu'aux calculs à venir.

## Ordre

1. Nom de la capitale.
2. Difficulté, puis récits et conséquences, puis chronique, puis Conseil : règles et tests d'abord.
3. Migration et vraie partie de la version 12 dans les tests.
4. Interface, en anglais et en français.
5. Équilibrage des trois niveaux par des parties jouées seules, vérification dans le navigateur, relecture des anciens systèmes.
