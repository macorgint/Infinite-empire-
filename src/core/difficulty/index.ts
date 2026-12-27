import type { Campaign, Difficulty, DifficultyId, DifficultyRules, Stocks } from "@/core/types";
import { DEFAULT_DIFFICULTY, DIFFICULTY_IDS, LEVELS } from "./levels";

export { DEFAULT_DIFFICULTY, DIFFICULTY_IDS, LEVELS } from "./levels";

/** Règles de la partie. Une partie d'avant la version 13 se joue en Prince. */
export const rulesOf = ({ difficulty }: { difficulty?: Difficulty }): DifficultyRules => LEVELS[difficulty?.id ?? DEFAULT_DIFFICULTY];

export const beginAt = (id: DifficultyId): Difficulty => ({ id, changes: [] });

/**
 * Change la difficulté d'une partie en cours. Les règles ne sont lues que par les calculs à venir : rien de ce qui
 * existe déjà n'est refait, ni les réserves, ni les relations, ni l'histoire.
 */
export function changeDifficulty(campaign: Campaign, to: DifficultyId): Campaign {
  const { difficulty, day } = campaign;
  if (difficulty.id === to) return campaign;
  return { ...campaign, difficulty: { id: to, changes: [...difficulty.changes, { day, from: difficulty.id, to }] } };
}

/** Réserves du premier jour. */
export const startingStocks = (stocks: Stocks, id: DifficultyId): Stocks =>
  Object.fromEntries(Object.entries(stocks).map(([resource, amount]) => [resource, Math.round(amount * LEVELS[id].economy.start)])) as Stocks;

export const isSoundDifficulty = (difficulty: Difficulty | undefined): boolean =>
  difficulty !== undefined && DIFFICULTY_IDS.includes(difficulty.id) && Array.isArray(difficulty.changes) &&
  difficulty.changes.every(({ day, from, to }) => Number.isFinite(day) && DIFFICULTY_IDS.includes(from) && DIFFICULTY_IDS.includes(to));
