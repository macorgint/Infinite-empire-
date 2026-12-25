/** Allures du temps, de la plus lente à la plus rapide. La pause est un état à part : elle garde l'allure choisie. */
export type Speed = "slow" | "normal" | "fast" | "veryFast";

/** Réglages du temps, sauvegardés avec la partie. */
export interface Clock {
  speed: Speed;
  paused: boolean;
  /** Le temps s'arrête de lui-même devant une nouvelle grave. */
  pauseOnAlarm: boolean;
}

/** Pourquoi le temps ne passe pas en ce moment. */
export type Halt = "paused" | "decision";
