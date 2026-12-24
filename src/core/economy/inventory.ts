import type { Campaign, ResourceAmounts, ResourceId, Stocks, WeekBook } from "@/core/types";
import { roundAmount } from "./resources";

/** Poste du livre de la semaine où inscrire un mouvement de monnaie. */
type Entry = Exclude<keyof WeekBook, "opening">;

const entriesOf = (amounts: ResourceAmounts) => Object.entries(amounts) as [ResourceId, number][];

/** Ce qui manque pour payer, ou `null` si les réserves suffisent. */
export function missingFor(stocks: Stocks, cost: ResourceAmounts): ResourceAmounts | null {
  const missing = entriesOf(cost)
    .filter(([id, amount]) => stocks[id] < amount)
    .map(([id, amount]) => [id, Math.ceil(amount - stocks[id])] as const);
  return missing.length > 0 ? Object.fromEntries(missing) : null;
}

/**
 * Seul moyen de changer les réserves entre deux semaines : la monnaie y est toujours
 * inscrite au livre, pour que le trésor puisse expliquer chaque mouvement.
 */
function move(campaign: Campaign, amounts: ResourceAmounts, sign: 1 | -1, entry: Entry): Campaign {
  const stocks = { ...campaign.stocks };
  for (const [id, amount] of entriesOf(amounts)) stocks[id] = roundAmount(id, stocks[id] + sign * amount);
  const gold = amounts.gold ?? 0;
  if (gold === 0) return { ...campaign, stocks };
  const { economy } = campaign;
  // `fortune` et les ventes sont des soldes ; les autres postes comptent des dépenses.
  const signed = entry === "fortune" || entry === "sales" ? sign * gold : -sign * gold;
  return { ...campaign, stocks, economy: { ...economy, book: { ...economy.book, [entry]: economy.book[entry] + signed } } };
}

/** Paie un coût déjà vérifié par `missingFor`. */
export const spend = (campaign: Campaign, cost: ResourceAmounts, entry: Entry): Campaign => move(campaign, cost, -1, entry);

/** Reçoit des ressources. Un don peut dépasser la réserve : rien n'en est perdu. */
export const receive = (campaign: Campaign, gain: ResourceAmounts, entry: Entry): Campaign => move(campaign, gain, 1, entry);
