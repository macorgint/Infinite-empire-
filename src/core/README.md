# core

Règles et types du jeu, en TypeScript pur.
ESLint y interdit les imports de Phaser, React et Next.js, pour que ces règles
restent testables seules et réutilisables côté serveur.

- `types/` : types des données du jeu (ressources, monde, dynastie, royaume).
- `world/` : génération, index et sauvegarde des mondes. ESLint y interdit aussi le
  hasard, l'horloge et les fonctions mathématiques qui varient d'un navigateur à l'autre.
- `selectors.ts` : valeurs calculées à partir de ces données.

Aucune mécanique de jeu n'est développée à cette étape.
