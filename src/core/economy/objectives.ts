import type { BuildingType, Campaign, ObjectiveId, ObjectiveTier, ResourceAmounts, WeekPlan } from "@/core/types";
import { reportCapital } from "@/core/capital/effects";
import { receive } from "./inventory";
import { planWeek } from "./plan";

export interface ObjectiveDefinition {
  id: ObjectiveId;
  tier: ObjectiveTier;
  target: number;
  reward: ResourceAmounts;
  /** Valeur actuelle, à comparer à `target`. */
  measure: (campaign: Campaign, plan: WeekPlan) => number;
}

const level = (type: BuildingType) => ({ capital }: Campaign) =>
  Math.max(0, ...capital.buildings.filter((building) => building.type === type).map((building) => building.level));
const levels = (type: BuildingType) => ({ capital }: Campaign) =>
  capital.buildings.reduce((total, building) => total + (building.type === type ? building.level : 0), 0);

/** Du plus proche au plus lointain. L'ordre est celui où ils apparaissent. */
export const OBJECTIVES: readonly ObjectiveDefinition[] = [
  { id: "firstWorks", tier: "short", target: 4, reward: { gold: 120 }, measure: ({ capital }) => capital.buildings.filter((building) => building.level > 0).length },
  { id: "deepWater", tier: "short", target: 1, reward: { stone: 100 }, measure: levels("wells") },
  { id: "firstTrade", tier: "short", target: 1, reward: { influence: 10 }, measure: ({ economy }) => economy.counters.trades },
  { id: "fullFields", tier: "short", target: 180, reward: { gold: 150 }, measure: (_, plan) => plan.flows.food.income },
  { id: "quarryWork", tier: "short", target: 60, reward: { gold: 150 }, measure: (_, plan) => plan.flows.stone.income },
  { id: "bigGranary", tier: "short", target: 2, reward: { food: 300 }, measure: levels("granary") },
  { id: "crystalStock", tier: "short", target: 40, reward: { influence: 25 }, measure: ({ stocks }) => stocks.crystals },
  { id: "steadyBooks", tier: "medium", target: 8, reward: { influence: 20 }, measure: ({ economy }) => economy.counters.surplusWeeks },
  { id: "growingCity", tier: "medium", target: 10_000, reward: { gold: 200 }, measure: ({ capital }) => capital.population },
  { id: "secondCity", tier: "medium", target: 2, reward: { gold: 300, crystals: 5 }, measure: ({ capital }) => capital.level },
  { id: "waterReserve", tier: "medium", target: 1_500, reward: { stone: 250 }, measure: ({ stocks }) => stocks.water },
  { id: "channels", tier: "medium", target: 2, reward: { food: 400 }, measure: level("irrigation") },
  { id: "happyCity", tier: "medium", target: 70, reward: { influence: 30 }, measure: ({ economy }) => economy.satisfaction },
  { id: "prosperity", tier: "medium", target: 55, reward: { gold: 350 }, measure: ({ capital }) => reportCapital(capital).prosperity },
  { id: "richTreasury", tier: "long", target: 4_000, reward: { influence: 40 }, measure: ({ stocks }) => stocks.gold },
  { id: "royalCity", tier: "long", target: 3, reward: { gold: 600, crystals: 10 }, measure: ({ capital }) => capital.level },
  { id: "weeklyIncome", tier: "long", target: 400, reward: { crystals: 12 }, measure: (_, plan) => plan.flows.gold.income },
  { id: "greatCity", tier: "long", target: 25_000, reward: { gold: 800, influence: 50 }, measure: ({ capital }) => capital.population },
  { id: "eternalCity", tier: "long", target: 5, reward: { influence: 100, crystals: 25 }, measure: ({ capital }) => capital.level },
];

const TIERS: readonly ObjectiveTier[] = ["short", "medium", "long"];
export const ACTIVE_OBJECTIVES = 3;

/** Un objectif par horizon ; quand un horizon est épuisé, les suivants prennent sa place. */
export function activeObjectives({ economy }: Campaign): readonly ObjectiveDefinition[] {
  const open = OBJECTIVES.filter(({ id }) => !economy.completed.includes(id));
  const firsts = TIERS.flatMap((tier) => open.find((objective) => objective.tier === tier) ?? []);
  const others = open.filter((objective) => !firsts.includes(objective));
  return [...firsts, ...others].slice(0, ACTIVE_OBJECTIVES);
}

/** Valide les objectifs atteints et remet leur récompense, une seule fois chacun. */
export function claimObjectives(campaign: Campaign): { campaign: Campaign; reached: readonly ObjectiveId[] } {
  const plan = planWeek(campaign);
  const reached = activeObjectives(campaign).filter(({ measure, target }) => measure(campaign, plan) >= target);
  if (reached.length === 0) return { campaign, reached: [] };
  let next = campaign;
  for (const { reward } of reached) next = receive(next, reward, "fortune");
  const ids = reached.map(({ id }) => id);
  return { campaign: { ...next, economy: { ...next.economy, completed: [...next.economy.completed, ...ids] } }, reached: ids };
}
