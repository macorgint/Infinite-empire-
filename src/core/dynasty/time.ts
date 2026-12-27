import { WEEKS_PER_SEASON } from "@/core/calendar";
import type { Character } from "@/core/types";

/**
 * Les Nephariens comptent leur âge en saisons : chaque saison de neuf semaines ajoute une année
 * de vie. Un règne dure ainsi le temps que met Memphis à grandir, et un enfant né tôt peut
 * succéder à son parent. Tout l'âge du jeu dépend de cette seule valeur.
 */
export const WEEKS_PER_LIFE_YEAR = WEEKS_PER_SEASON;
export const ADULT_AGE = 16;

export const ageAt = ({ birthWeek, deathWeek }: Pick<Character, "birthWeek" | "deathWeek">, week: number): number =>
  Math.floor((Math.min(week, deathWeek ?? week) - birthWeek) / WEEKS_PER_LIFE_YEAR);

/** Vrai la semaine où une personne prend une année. */
export const isBirthday = ({ birthWeek }: Character, week: number): boolean => week > birthWeek && (week - birthWeek) % WEEKS_PER_LIFE_YEAR === 0;

export const isAdult = (character: Character, week: number): boolean => ageAt(character, week) >= ADULT_AGE;
export const seasonsBetween = (from: number, to: number): number => Math.max(0, Math.floor((to - from) / WEEKS_PER_SEASON));
