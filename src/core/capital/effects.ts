import type { Capital, EffectId, Effects, MineralId, ResourceId } from "@/core/types";
import { buildingDefinition } from "./buildings";
import { stageOf } from "./development";

/** Effets d'un type de bâtiment à un niveau donné. */
export const effectsAt = (effects: Effects, level: number): Effects =>
  Object.fromEntries(Object.entries(effects).map(([id, amount]) => [id, amount * level]));

/** Somme des bâtiments achevés. Un chantier ne compte qu'une fois terminé. */
export function totalEffects({ buildings }: Pick<Capital, "buildings">): Readonly<Record<EffectId, number>> {
  const totals: Record<EffectId, number> = {
    gold: 0, food: 0, stone: 0, influence: 0, crystals: 0, farming: 0, refining: 0, trade: 0,
    foodStorage: 0, waterStorage: 0, waterEfficiency: 0, connectivity: 0, administration: 0,
    culture: 0, readiness: 0, security: 0, prosperity: 0, stability: 0,
  };
  for (const { type, level } of buildings) {
    for (const [id, amount] of Object.entries(buildingDefinition(type).effects)) totals[id as EffectId] += amount * level;
  }
  return totals;
}

export interface ResourceFlow {
  /** Par saison. */
  income: number;
  expenses: number;
  capacity: number;
}

export interface CapitalReport {
  flows: Readonly<Record<ResourceId, ResourceFlow>>;
  housing: number;
  waterStorage: number;
  /** Notes de 0 à 100. */
  prosperity: number;
  stability: number;
  security: number;
  administration: number;
  culture: number;
  connectivity: number;
  readiness: number;
  waterEfficiency: number;
}

const FOOD_PER_HEAD = 0.045;
const TAX_PER_HEAD = 0.012;
const BASE_WATER = 800;

const note = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

/** Bilan de la capitale : terres, habitants et bâtiments achevés. */
export function reportCapital(capital: Capital): CapitalReport {
  const { level, population, land, buildings } = capital;
  const effects = totalEffects(capital);
  const richness = (id: MineralId) => land.minerals.find((mineral) => mineral.id === id)?.richness ?? 0;
  const boosted = (amount: number, percent: number) => Math.round(amount * (1 + percent / 100));
  const upkeep = buildings.reduce((total, { type, level: built }) => total + buildingDefinition(type).upkeep * built, 0);

  return {
    flows: {
      gold: {
        income: boosted(240 + richness("gold") + richness("salt") * 0.5 + population * TAX_PER_HEAD + effects.gold, effects.trade),
        expenses: upkeep,
        capacity: 2_500 + level * 1_500,
      },
      food: {
        income: boosted(150 + land.fertility * 4 + effects.food, effects.farming),
        expenses: Math.round(population * FOOD_PER_HEAD),
        capacity: 3_000 + level * 1_000 + effects.foodStorage,
      },
      stone: {
        income: boosted(140 + level * 30 + richness("sandstone") + richness("obsidian") * 0.5 + effects.stone, effects.refining),
        expenses: 0,
        capacity: 1_500 + level * 1_000,
      },
      influence: { income: 10 + effects.influence, expenses: 0, capacity: 200 + level * 100 },
      crystals: {
        income: boosted(6 + richness("crystals") * 0.2, effects.refining),
        expenses: 0,
        capacity: 50 + level * 50,
      },
    },
    housing: stageOf(level).housing,
    waterStorage: BASE_WATER + effects.waterStorage,
    prosperity: note(28 + level * 5 + effects.prosperity + effects.connectivity * 0.1),
    stability: note(48 + effects.stability + effects.administration * 0.1),
    security: note(12 + effects.security),
    administration: note(effects.administration),
    culture: note(10 + effects.culture),
    connectivity: note(effects.connectivity),
    readiness: note(effects.readiness),
    waterEfficiency: note(effects.waterEfficiency),
  };
}
