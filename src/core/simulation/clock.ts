import type { Clock, Speed } from "@/core/types";

/*
 * Horloge du jeu. Elle ne fait qu'une chose : dire combien de jours s'achèvent pendant un temps
 * réel donné. Elle ne lit aucune heure elle-même et ne connaît aucun système du jeu.
 */

export const SPEEDS: readonly Speed[] = ["slow", "normal", "fast", "veryFast"];

/** Durée réelle d'un jour de jeu, en millisecondes : seul réglage de la conversion entre les deux temps. */
export const DAY_LENGTH: Readonly<Record<Speed, number>> = { slow: 10_000, normal: 5_000, fast: 2_000, veryFast: 800 };

/** Un battement plus long vient d'un onglet endormi ou d'un appareil en veille : ce temps-là ne compte pas. */
export const LONGEST_BEAT = 1_500;

/** Une partie s'ouvre en pause : le joueur lit, décide, puis lance le temps. */
export const NEW_CLOCK: Clock = { speed: "normal", paused: true, pauseOnAlarm: true };

export interface Beat {
  /** Jours entiers achevés pendant ce battement. */
  days: number;
  /** Part du jour en cours déjà passée, de 0 à 1. Elle ne dépend pas de l'allure : en changer ne perd rien. */
  carry: number;
}

/** Avance l'horloge de `elapsed` millisecondes réelles. En pause, rien ne bouge. */
export function beat(clock: Clock, carry: number, elapsed: number): Beat {
  if (clock.paused || !(elapsed > 0)) return { days: 0, carry };
  const total = carry + Math.min(elapsed, LONGEST_BEAT) / DAY_LENGTH[clock.speed];
  const days = Math.floor(total);
  return { days, carry: total - days };
}

export function setSpeed(clock: Clock, speed: Speed): Clock {
  return clock.speed === speed && !clock.paused ? clock : { ...clock, speed, paused: false };
}

export const setPaused = (clock: Clock, paused: boolean): Clock => (clock.paused === paused ? clock : { ...clock, paused });

/** Allure suivante ou précédente, sans dépasser les bornes. */
export function shiftSpeed(clock: Clock, step: 1 | -1): Clock {
  const next = SPEEDS[SPEEDS.indexOf(clock.speed) + step];
  return next ? { ...clock, speed: next } : clock;
}

export const isSoundClock = (clock: Clock | undefined): boolean =>
  clock !== undefined && SPEEDS.includes(clock.speed) && typeof clock.paused === "boolean" && typeof clock.pauseOnAlarm === "boolean";
