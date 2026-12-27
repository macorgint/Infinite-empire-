# core

Règles et types du jeu, en TypeScript pur.
ESLint y interdit les imports de Phaser, React et Next.js, pour que ces règles
restent testables seules et réutilisables côté serveur.

- `types/` : types des données du jeu (ressources, monde, dynastie, royaume).
- `world/` : génération, index et sauvegarde des mondes. ESLint y interdit aussi le
  hasard, l'horloge et les fonctions mathématiques qui varient d'un navigateur à l'autre.
- `calendar/` : semaines, saisons et années.
- `capital/` : bâtiments, niveaux et ordres de construction.
- `economy/` : ce que donne une semaine (`plan.ts`), le marché, les décrets, les événements et les objectifs.
  Aucun hasard ne dépend de l'horloge : tout vient de la graine du monde et de la semaine.
- `dynasty/` : personnages, famille, succession, cour, décisions et histoire de la maison. `index.ts` liste ce que le reste du jeu peut utiliser.
- `realm/` : royaumes, diplomatie, armées, guerres, occupation, gouverneurs, factions et conduite des voisins.
  `advance.ts` fixe l'ordre de la semaine ; `query.ts` répond aux questions sans rien modifier ; `index.ts` liste ce que le reste du jeu peut utiliser.
- `campaign/` : partie en cours, fin de semaine (`advance.ts`) et sauvegarde.
- `simulation/` : conversion du temps réel en jours. Aucune règle ne lit l'horloge.
- `exploration/`, `atlas/` : brouillard, expéditions, découvertes, mystères ; coût de chaque terrain.
- `families/` : grandes maisons, éducation, liens, intrigues et prétentions, à partir des personnes de `dynasty/`.
- `research/` : techniques, équipe de savants et savoir rapporté du terrain.
- `trade/`, `covert/` : marchandises, ateliers, routes et contrats ; lois étrangères, contrebande et incidents.
- `difficulty/` : le tableau des trois niveaux et la lecture de ses règles.
- `story/` : récits à étapes, traces durables, événements des autres cours.
- `annals/` : l'historien, les catégories de la chronique et les bilans de règne.
- `advisor/` : le Conseil impérial. Il lit les alertes et les conseils des autres modules, sans rien juger deux fois.
- `aims/`, `journal/`, `empire/` : desseins du règne, nouvelles, effets durables réunis.
