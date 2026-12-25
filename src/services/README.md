# services

Accès aux données externes. Aucun service en ligne ni aucune clé n'est nécessaire.

- `worldGenerator.ts` : génère un monde dans un Web Worker (`world.worker.ts`), sans bloquer l'écran.
- `worldStorage.ts` : sauvegarde le monde dans le navigateur. Le même document pourra
  aller dans Supabase sans toucher au reste du code.
  Un monde d'avant les cases hexagonales est mis de côté avant sa conversion, jamais écrasé.
