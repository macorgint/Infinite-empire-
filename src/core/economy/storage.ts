import { totalEffects } from "@/core/capital/effects";
import type { Capital, ResourceId, Stocks } from "@/core/types";
import { roundAmount } from "./resources";

/** Part de la réserve à partir de laquelle le joueur est prévenu. */
export const NEARLY_FULL = 0.9;

/** Ce que l'empire peut garder de chaque ressource. */
export function capacitiesOf(capital: Capital): Stocks {
  const { level } = capital;
  const effects = totalEffects(capital);
  return {
    gold: 2_500 + level * 1_500 + effects.goldStorage,
    food: 3_000 + level * 1_000 + effects.foodStorage,
    water: 800 + level * 400 + effects.waterStorage,
    stone: 1_500 + level * 1_000 + effects.stoneStorage,
    influence: 200 + level * 100,
    crystals: 50 + level * 50 + effects.crystalStorage,
  };
}

/**
 * Range le solde d'une semaine. Une réserve pleine refuse la production en trop, mais
 * ce qui est déjà stocké n'est jamais détruit, même au-dessus de la capacité.
 */
export function store(id: ResourceId, before: number, net: number, capacity: number) {
  const wanted = roundAmount(id, before + net);
  const after = Math.max(0, Math.min(wanted, Math.max(capacity, Math.min(before, wanted))));
  return { after, unmet: roundAmount(id, Math.max(0, -wanted)), overflow: roundAmount(id, Math.max(0, wanted - after)) };
}
