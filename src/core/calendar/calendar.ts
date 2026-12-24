/** Trois saisons par an ; la partie commence avec la saison des tempêtes de l'an 312. */
export const SEASONS = ["sowing", "harvest", "storms"] as const;
export type SeasonId = (typeof SEASONS)[number];

export const DAYS_PER_SEASON = 90;
const FIRST_YEAR = 312;
const FIRST_SEASON = 2;

export interface GameDate {
  year: number;
  season: SeasonId;
  /** De 1 à `DAYS_PER_SEASON`. */
  day: number;
}

export function dateOf(elapsedDays: number): GameDate {
  const seasons = FIRST_SEASON + Math.floor(elapsedDays / DAYS_PER_SEASON);
  return {
    year: FIRST_YEAR + Math.floor(seasons / SEASONS.length),
    season: SEASONS[seasons % SEASONS.length]!,
    day: (elapsedDays % DAYS_PER_SEASON) + 1,
  };
}
