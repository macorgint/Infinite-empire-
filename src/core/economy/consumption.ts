import { rulesOf } from "@/core/difficulty";
import { buildingDefinition } from "@/core/capital/buildings";
import type { BuildingType } from "@/core/types";
import type { EconomyContext } from "./context";

export const FOOD_PER_HEAD = 0.011;
export const WATER_PER_HEAD = 0.01;
const FARMS: ReadonlySet<BuildingType> = new Set(["estate"]);
/** Part de la réserve perdue chaque semaine. */
const SPOILAGE = 0.004;
const EVAPORATION = 0.006;

export const eatenFood = ({ campaign }: EconomyContext) => campaign.capital.population * FOOD_PER_HEAD;

export function drinkingWater({ campaign, modifiers }: EconomyContext): number {
  const change = modifiers.reduce((total, { effects }) => total + (effects.drinking ?? 0), 0);
  return campaign.capital.population * WATER_PER_HEAD * (1 + change / 100);
}

function waterUsedBy({ levels }: EconomyContext, included: (type: BuildingType) => boolean): number {
  return [...levels].reduce((total, [type, level]) => total + (included(type) ? buildingDefinition(type).waterUse * level : 0), 0);
}

/** L'irrigation enterrée perd moins d'eau au soleil. */
export const farmWater = (context: EconomyContext) =>
  waterUsedBy(context, (type) => FARMS.has(type)) * (1 - context.report.waterEfficiency / 100);

export const industryWater = (context: EconomyContext) => waterUsedBy(context, (type) => !FARMS.has(type));

export const spoilage = ({ campaign, effects }: EconomyContext) =>
  campaign.stocks.food * SPOILAGE * rulesOf(campaign).economy.waste * (1 - Math.min(75, effects.preservation) / 100);

/** Les bassins couverts protègent l'eau du soleil. */
export const evaporation = ({ campaign, levels }: EconomyContext) =>
  campaign.stocks.water * EVAPORATION * rulesOf(campaign).economy.waste * (1 - Math.min(75, (levels.get("reservoir") ?? 0) * 15) / 100);
