import type { Campaign, Economy, ResourceAmounts } from "@/core/types";
import { createMarket } from "./marketTrades";
import { planWeek } from "./plan";
import { emptyBook } from "./treasury";

export const STARTING_SATISFACTION = 60;

export const createEconomy = (gold: number): Economy => ({
  satisfaction: STARTING_SATISFACTION,
  tax: "fair",
  streaks: { food: 0, water: 0, gold: 0 },
  heritage: {},
  modifiers: [],
  market: createMarket(),
  routes: [],
  book: emptyBook(gold),
  finished: [],
  event: null,
  eventLog: [],
  completed: [],
  counters: { trades: 0, surplusWeeks: 0 },
  report: null,
  history: [],
  guide: { seen: [], hidden: false },
});

/** Marge hebdomadaire laissée à une ancienne partie, une fois ses besoins couverts. */
const MARGIN = { water: 15, food: 15, gold: 40 } as const;

/**
 * Une ville développée avant l'économie n'a jamais eu besoin de puits. Ses anciens
 * ouvrages couvrent ce qui lui manque aujourd'hui : elle ne commence donc pas en crise.
 */
export function heritageFor(campaign: Campaign): ResourceAmounts {
  const { flows } = planWeek(campaign);
  return Object.fromEntries(
    (Object.entries(MARGIN) as [keyof typeof MARGIN, number][])
      .map(([id, margin]) => [id, margin - flows[id].net] as const)
      .filter(([, amount]) => amount > 0),
  );
}
