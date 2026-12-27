/** Trois saisons par an ; la partie commence avec la saison des tempêtes de l'an 312. */
export const SEASONS = ["sowing", "harvest", "storms"] as const;
export type SeasonId = (typeof SEASONS)[number];

/** La semaine nepharienne compte dix jours : c'est le cycle économique, neuf par saison. */
export const DAYS_PER_WEEK = 10;
export const DAYS_PER_SEASON = 90;
export const WEEKS_PER_SEASON = DAYS_PER_SEASON / DAYS_PER_WEEK;
const FIRST_YEAR = 312;
const FIRST_SEASON = 2;

export interface GameDate {
  year: number;
  season: SeasonId;
  /** De 1 à `DAYS_PER_SEASON`. */
  day: number;
  /** De 1 à `WEEKS_PER_SEASON`. */
  week: number;
}

/** Semaines entières écoulées depuis le début de la partie. */
export const weekOf = (elapsedDays: number): number => Math.floor(elapsedDays / DAYS_PER_WEEK);

/** Semaines à attendre pour qu'une durée en jours soit écoulée. */
export const weeksFor = (days: number): number => Math.max(1, Math.ceil(days / DAYS_PER_WEEK));

export function dateOf(elapsedDays: number): GameDate {
  const seasons = FIRST_SEASON + Math.floor(elapsedDays / DAYS_PER_SEASON);
  // Une vie peut commencer bien avant la partie : le reste doit rester positif.
  const dayOfSeason = elapsedDays - Math.floor(elapsedDays / DAYS_PER_SEASON) * DAYS_PER_SEASON;
  return {
    year: FIRST_YEAR + Math.floor(seasons / SEASONS.length),
    season: SEASONS[((seasons % SEASONS.length) + SEASONS.length) % SEASONS.length]!,
    day: dayOfSeason + 1,
    week: Math.floor(dayOfSeason / DAYS_PER_WEEK) + 1,
  };
}
