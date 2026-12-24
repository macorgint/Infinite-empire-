# core

Règles et types du jeu, en TypeScript pur.
ESLint y interdit les imports de Phaser, React et Next.js, pour que ces règles
restent testables seules et réutilisables côté serveur.

- `types/` : types des données du jeu (ressources, monde, dynastie, royaume).
- `selectors.ts` : valeurs calculées à partir de ces données.

Aucune mécanique n'est développée à cette étape.
