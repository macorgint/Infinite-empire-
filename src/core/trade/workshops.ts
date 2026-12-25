import { mineralIncome } from "@/core/exploration/works";
import type { AdvancedGood, Campaign, ResourceId } from "@/core/types";
import { RECIPES, canCraft, moveGood } from "./goods";

type Workplace = Pick<Campaign, "capital" | "trade" | "research" | "stocks">;

/** Les artisans de la vieille ville tiennent un atelier ; chaque niveau d'Atelier en ouvre un, chaque niveau de Fonderie deux. */
export const lineSlots = ({ capital }: Pick<Campaign, "capital">): number =>
  1 + capital.buildings.reduce((sum, { type, level }) => sum + (type === "workshop" ? level : type === "foundry" ? level * 2 : 0), 0);
/** Place de l'entrepôt pour chaque produit ; le Marché royal l'agrandit. */
export const storeRoom = ({ capital }: Pick<Campaign, "capital">): number => 60 + 40 * (capital.buildings.find(({ type }) => type === "market")?.level ?? 0);

export type LineState = "working" | "idle" | "short" | "full" | "untaught";
export interface LineView {
  good: AdvancedGood | null;
  state: LineState;
}

/** État de chaque atelier au moment de clore la semaine. Les ateliers se servent dans l'ordre : le dernier attend si les réserves manquent. */
export function readLines(campaign: Workplace): readonly LineView[] {
  const left = { ...campaign.stocks };
  const room = storeRoom(campaign);
  const made: Partial<Record<AdvancedGood, number>> = {};
  return Array.from({ length: lineSlots(campaign) }, (_, slot): LineView => {
    const good = campaign.trade.lines[slot] ?? null;
    const recipe = good && RECIPES[good];
    if (!good || !recipe) return { good: null, state: "idle" };
    if (!canCraft(campaign, good)) return { good, state: "untaught" };
    if ((campaign.trade.goods[good] ?? 0) + (made[good] ?? 0) >= room) return { good, state: "full" };
    const needs = Object.entries(recipe.input) as [ResourceId, number][];
    if (needs.some(([id, amount]) => left[id] < amount)) return { good, state: "short" };
    for (const [id, amount] of needs) left[id] -= amount;
    made[good] = (made[good] ?? 0) + recipe.output;
    return { good, state: "working" };
  });
}

const working = (campaign: Workplace) => (campaign.trade.lines.some(Boolean) ? readLines(campaign).filter(({ state }) => state === "working") : []);
/** Matières que les ateliers prendront dans les réserves cette semaine. */
export const lineNeeds = (campaign: Workplace, resource: ResourceId): number => working(campaign).reduce((sum, { good }) => sum + (RECIPES[good!]!.input[resource] ?? 0), 0);

/** Range à l'entrepôt ce que les ateliers ont fait. `before` est la partie d'avant le bilan, qui a déjà payé les matières. */
export function storeOutput(campaign: Campaign, before: Campaign): Campaign {
  let next = campaign;
  for (const { good } of working(before)) next = moveGood(next, good!, RECIPES[good!]!.output);
  const minerals = Math.min(mineralIncome(before), Math.max(0, storeRoom(before) - (next.trade.goods.rareMinerals ?? 0)));
  return minerals > 0 ? moveGood(next, "rareMinerals", minerals) : next;
}

/** Donne un nouvel ouvrage à un atelier, ou le laisse au repos. */
export function setLine(campaign: Campaign, slot: number, good: AdvancedGood | null): Campaign {
  if (slot < 0 || slot >= lineSlots(campaign) || (good && !canCraft(campaign, good)) || (campaign.trade.lines[slot] ?? null) === good) return campaign;
  const lines = Array.from({ length: Math.max(slot + 1, campaign.trade.lines.length) }, (_, rank) => (rank === slot ? good : (campaign.trade.lines[rank] ?? null)));
  return { ...campaign, trade: { ...campaign.trade, lines } };
}
