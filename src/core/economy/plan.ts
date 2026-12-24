import { weekOf } from "@/core/calendar";
import type { Building, BuildingType, Campaign, LedgerLine, LineGroup, ResourceFlow, ResourceId, Stocks, WeekPlan } from "@/core/types";
import { createContext } from "./context";
import { planPopulation } from "./population";
import { crystalLines, foodLines, influenceLines, stoneLines, waterLines } from "./production";
import { RESOURCE_IDS, roundAmount } from "./resources";
import { capacitiesOf, store } from "./storage";
import { treasuryLines } from "./treasury";

const EXPENSES: ReadonlySet<LineGroup> = new Set(["consumption", "maintenance", "administration", "loss"]);
export const isExpense = ({ group }: LedgerLine): boolean => EXPENSES.has(group);

function settle(id: ResourceId, lines: readonly LedgerLine[], stocks: Stocks, capacities: Stocks): ResourceFlow {
  let income = 0;
  let expenses = 0;
  for (const line of lines) {
    if (isExpense(line)) expenses -= line.amount;
    else income += line.amount;
  }
  income = roundAmount(id, income);
  expenses = roundAmount(id, expenses);
  const net = roundAmount(id, income - expenses);
  const before = stocks[id];
  return { income, expenses, net, capacity: capacities[id], before, ...store(id, before, net, capacities[id]) };
}

const shareOf = ({ unmet, expenses }: ResourceFlow) => (expenses > 0 ? Math.min(1, unmet / expenses) : 0);

/**
 * Calcul central de l'économie : ce que donnera la semaine, sans rien modifier.
 * L'interface l'affiche comme prévision et `advanceWeek` l'applique tel quel :
 * la prévision ne peut donc pas différer du résultat.
 */
export function planWeek(campaign: Campaign): WeekPlan {
  const context = createContext(campaign);
  const capacities = capacitiesOf(campaign.capital);
  const flow = (id: ResourceId, lines: readonly LedgerLine[]) => settle(id, lines, campaign.stocks, capacities);

  // L'eau vient d'abord : son manque réduit les récoltes de la même semaine.
  const water = waterLines(context);
  const waterFlow = flow("water", water);
  const thirst = shareOf(waterFlow);
  const food = foodLines(context, thirst);
  const foodFlow = flow("food", food);
  const gold = treasuryLines(context);
  const stone = stoneLines(context);
  const influence = influenceLines(context);
  const crystals = crystalLines(context);

  return {
    week: weekOf(campaign.day),
    season: context.season,
    lines: [...gold, ...food, ...water, ...stone, ...influence, ...crystals],
    flows: {
      gold: flow("gold", gold),
      food: foodFlow,
      water: waterFlow,
      stone: flow("stone", stone),
      influence: flow("influence", influence),
      crystals: flow("crystals", crystals),
    },
    population: planPopulation(context, { food: shareOf(foodFlow), water: thirst }, foodFlow),
  };
}

/** Ce qu'un niveau de plus changerait au solde de chaque ressource, une fois les travaux finis. */
export function previewLevel(campaign: Campaign, type: BuildingType, buildingId: string | null, now: WeekPlan): Partial<Record<ResourceId, number>> {
  const { capital } = campaign;
  const extra: Building = { id: "preview", type, level: 1, slot: -1, project: null };
  const buildings = buildingId
    ? capital.buildings.map((building) => (building.id === buildingId ? { ...building, level: building.level + 1 } : building))
    : [...capital.buildings, extra];
  const { flows } = planWeek({ ...campaign, capital: { ...capital, buildings } });
  return Object.fromEntries(
    RESOURCE_IDS.map((id) => [id, roundAmount(id, flows[id].net - now.flows[id].net)] as const).filter(([, change]) => change !== 0),
  );
}
