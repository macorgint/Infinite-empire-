import { beat } from "@/core/simulation";
import type { Clock } from "@/core/types";

/** Rythme de lecture de l'horloge. Rien n'est calculé tant qu'aucun jour ne s'achève. */
const BEAT = 200;

export interface GameClock {
  /** Applique l'allure voulue ; `null` arrête tout, même le minuteur. */
  set(clock: Clock | null): void;
  stop(): void;
}

/**
 * Seul minuteur de la simulation. Il lit l'heure réelle, demande à l'horloge combien de jours se
 * sont achevés et les annonce un par un. En pause, il n'existe plus.
 */
export function createGameClock(onDays: (count: number) => void, now: () => number = () => performance.now()): GameClock {
  let clock: Clock | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let last = 0;
  let carry = 0;

  const read = () => {
    if (!clock) return;
    const at = now();
    const passed = beat(clock, carry, at - last);
    last = at;
    carry = passed.carry;
    if (passed.days > 0) onDays(passed.days);
  };
  const halt = () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };
  return {
    set(next) {
      // Le temps déjà passé compte à l'ancienne allure.
      read();
      clock = next && !next.paused ? next : null;
      if (!clock) return halt();
      if (timer !== null) return;
      last = now();
      timer = setInterval(read, BEAT);
    },
    stop() {
      clock = null;
      halt();
    },
  };
}
