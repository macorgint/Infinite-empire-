import { checkConstruction, checkUpgrade, orderConstruction, orderExpansion, orderUpgrade } from "@/core/capital";
import { answerEvent, checkDecree, eventDefinition, listAlerts, missingFor, orderDecree, planWeek, quote, setTax, trade } from "@/core/economy";
import type { BuildingType, Campaign, WeekReport } from "@/core/types";
import { advanceWeek } from "./advance";

/**
 * Joueurs automatiques des tests d'équilibrage. Chacun suit une stratégie simple avec
 * les mêmes ordres que le joueur ; aucun ne triche avec les réserves.
 */
export interface Strategy {
  name: string;
  /** Bâtiments voulus, dans l'ordre. */
  wants: readonly BuildingType[];
  /** Bâtiments à améliorer d'abord. */
  upgrades: readonly BuildingType[];
}

const COMMON: readonly BuildingType[] = ["administration", "temple", "wells", "estate", "walls", "training", "granary", "reservoir"];

export const STRATEGIES: readonly Strategy[] = [
  { name: "agricole", wants: ["wells", "estate", "irrigation", "market", "quarry", ...COMMON], upgrades: ["estate", "irrigation", "wells", "market"] },
  { name: "commerciale", wants: ["market", "wells", "roads", "quarry", "warehouse", ...COMMON], upgrades: ["market", "roads", "wells"] },
  { name: "infrastructures", wants: ["wells", "irrigation", "roads", "reservoir", "quarry", ...COMMON], upgrades: ["roads", "irrigation", "wells", "quarry"] },
  { name: "extraction", wants: ["quarry", "workshop", "wells", "quarry", "market", ...COMMON], upgrades: ["quarry", "workshop", "wells", "market"] },
  { name: "équilibrée", wants: ["wells", "market", "quarry", "estate", "irrigation", "roads", ...COMMON], upgrades: ["market", "wells", "estate", "quarry"] },
];

const countOf = ({ capital }: Campaign, type: BuildingType) => capital.buildings.filter((building) => building.type === type).length;

function answer(campaign: Campaign): Campaign {
  const { event } = campaign.economy;
  if (!event) return campaign;
  const choice = eventDefinition(event).choices.find(({ cost = {} }) => !missingFor(campaign.stocks, cost))!;
  const result = answerEvent(campaign, event, choice.id);
  return result.ok ? result.campaign : campaign;
}

function construct(campaign: Campaign, type: BuildingType): Campaign {
  const { provinceId } = campaign.capital;
  return checkConstruction(campaign, provinceId, type) === null ? accepted(orderConstruction(campaign, provinceId, type), campaign) : campaign;
}

function upgrade(campaign: Campaign, type: BuildingType): Campaign {
  const target = campaign.capital.buildings.find((building) => building.type === type && checkUpgrade(campaign, building) === null);
  return target ? accepted(orderUpgrade(campaign, target.id), campaign) : campaign;
}

const accepted = (result: { ok: true; campaign: Campaign } | { ok: false }, fallback: Campaign) => (result.ok ? result.campaign : fallback);

/** Vend ce qui déborde et achète ce qui manque. */
function tradeAtMarket(start: Campaign): Campaign {
  let campaign = start;
  const plan = planWeek(campaign);
  for (const good of ["food", "water", "stone"] as const) {
    const { before, capacity, net } = plan.flows[good];
    const { canSell, canBuy, buy } = quote(campaign, plan, good);
    if (before > capacity * (good === "stone" ? 0.65 : 0.5) && net > 0 && canSell > 0) campaign = accepted(trade(campaign, { side: "sell", good, quantity: canSell }), campaign);
    const affordable = Math.min(canBuy, Math.floor((campaign.stocks.gold * 0.5) / buy));
    if (good !== "stone" && net < 0 && before < -net * 4 && affordable > 0) {
      campaign = accepted(trade(campaign, { side: "buy", good, quantity: affordable }), campaign);
    }
  }
  // Un trésor qui dort paie la pierre des prochains travaux.
  const { canBuy, buy } = quote(campaign, plan, "stone");
  const quantity = Math.min(canBuy, Math.floor((campaign.stocks.gold - 900) / buy));
  if (quantity > 0 && plan.flows.stone.before < plan.flows.stone.capacity * 0.6) {
    campaign = accepted(trade(campaign, { side: "buy", good: "stone", quantity }), campaign);
  }
  return campaign;
}

/** Répond aux pénuries annoncées avant de poursuivre son plan. */
function remedy(start: Campaign): Campaign {
  let campaign = start;
  for (const { id, resource, severity } of listAlerts(campaign, planWeek(campaign))) {
    if (id === "arrears") campaign = setTax(campaign, "high");
    if ((id !== "running" && id !== "shortage") || (resource !== "food" && resource !== "water")) continue;
    const type = resource === "water" ? "wells" : "estate";
    if (!campaign.capital.buildings.some((building) => building.type === type && building.project)) {
      const upgraded = upgrade(campaign, type);
      campaign = upgraded === campaign ? construct(campaign, type) : upgraded;
    }
    const decree = resource === "water" ? "rationing" : "harvestCall";
    if (severity === "critical" && checkDecree(campaign, decree) === null) campaign = accepted(orderDecree(campaign, decree), campaign);
  }
  return campaign;
}

export function playWeek(start: Campaign, { wants, upgrades }: Strategy): { campaign: Campaign; reports: readonly WeekReport[] } {
  let campaign = remedy(tradeAtMarket(answer(start)));
  if (campaign.economy.tax === "high" && campaign.stocks.gold > 500) campaign = setTax(campaign, "fair");
  campaign = accepted(orderExpansion(campaign), campaign);
  const palace = campaign.capital.buildings.find(({ type }) => type === "palace")!;
  if (palace.level <= campaign.capital.level) campaign = upgrade(campaign, "palace");
  const next = wants.find((type, rank) => countOf(campaign, type) - (type === "estate" || type === "granary" ? 1 : 0) < wants.slice(0, rank + 1).filter((other) => other === type).length);
  if (next) campaign = construct(campaign, next);
  for (const type of upgrades) if (campaign.capital.buildings.some((building) => building.type === type && building.level < campaign.capital.level + 1)) campaign = upgrade(campaign, type);
  return advanceWeek(answer(campaign));
}
