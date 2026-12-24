import type { ResourceId, TradeGood } from "@/core/types";

/** Ordre d'affichage, de la monnaie à la ressource la plus rare. */
export const RESOURCE_IDS: readonly ResourceId[] = ["gold", "food", "water", "stone", "influence", "crystals"];

/** Les cristaux sont si rares qu'on les compte au dixième. */
export const DECIMALS: Readonly<Record<ResourceId, number>> = { gold: 0, food: 0, water: 0, stone: 0, influence: 0, crystals: 1 };

/** Arrondit une quantité à la précision de sa ressource : les comptes affichés tombent toujours juste. */
export const roundAmount = (id: ResourceId, amount: number): number => {
  const unit = 10 ** DECIMALS[id];
  return Math.round(amount * unit) / unit;
};

/** L'influence ne s'achète pas. */
export const TRADE_GOODS: readonly TradeGood[] = ["food", "water", "stone", "crystals"];

/** Prix de référence d'une unité et quantités échangeables par semaine, sans puis par niveau du Marché royal. */
export const GOODS: Readonly<Record<TradeGood, { price: number; limit: number; limitPerLevel: number }>> = {
  food: { price: 0.6, limit: 160, limitPerLevel: 80 },
  water: { price: 0.6, limit: 80, limitPerLevel: 40 },
  stone: { price: 0.9, limit: 100, limitPerLevel: 50 },
  crystals: { price: 40, limit: 2, limitPerLevel: 1 },
};
