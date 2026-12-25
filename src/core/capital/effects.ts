import type { Capital, EffectId, Effects } from "@/core/types";
import { buildingDefinition } from "./buildings";
import { stageOf } from "./development";

/** Effets d'un type de bâtiment à un niveau donné. */
export const effectsAt = (effects: Effects, level: number): Effects =>
  Object.fromEntries(Object.entries(effects).map(([id, amount]) => [id, amount * level]));

/** Somme des bâtiments achevés et des effets durables. Un chantier ne compte qu'une fois terminé. */
export function totalEffects({ buildings, boons }: Pick<Capital, "buildings" | "boons">): Readonly<Record<EffectId, number>> {
  const totals: Record<EffectId, number> = {
    gold: 0, food: 0, water: 0, stone: 0, influence: 0, crystals: 0, farming: 0, refining: 0, trade: 0, preservation: 0,
    goldStorage: 0, foodStorage: 0, waterStorage: 0, stoneStorage: 0, crystalStorage: 0, housing: 0, waterEfficiency: 0, connectivity: 0, administration: 0,
    culture: 0, readiness: 0, security: 0, prosperity: 0, stability: 0, research: 0, health: 0,
  };
  for (const { type, level } of buildings) {
    for (const [id, amount] of Object.entries(buildingDefinition(type).effects)) totals[id as EffectId] += amount * level;
  }
  // Une technique ou une découverte ajoute aux bâtiments, sans jamais les remplacer.
  for (const [id, amount] of Object.entries(boons)) if (id in totals) totals[id as EffectId] += amount;
  return totals;
}

/** Notes de 0 à 100, et logements. Les quantités de ressources sont l'affaire de `core/economy`. */
export interface CapitalReport {
  housing: number;
  prosperity: number;
  stability: number;
  security: number;
  administration: number;
  culture: number;
  connectivity: number;
  readiness: number;
  waterEfficiency: number;
}

const note = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

/** État de la capitale, d'après son niveau et ses bâtiments achevés. */
export function reportCapital(capital: Capital): CapitalReport {
  const { level } = capital;
  const effects = totalEffects(capital);
  return {
    housing: stageOf(level).housing + effects.housing,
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
