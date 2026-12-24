import type { Campaign, Factor, PriceFactorId, TradeGood, WeekPlan } from "@/core/types";
import { activeModifiers } from "./modifiers";
import { GOODS } from "./resources";

/** Écart entre le prix courant et celui payé ou reçu : la part des marchands. */
export const SPREAD = 0.12;
/** Variation du prix quand toute la limite de la semaine est échangée. */
export const PRESSURE_AT_LIMIT = 0.12;
export const MAX_PRESSURE = 0.36;
export const HISTORY_LENGTH = 24;

export interface Quote {
  good: TradeGood;
  /** Prix courant d'une unité, avant la part des marchands. */
  price: number;
  buy: number;
  sell: number;
  /** Raisons de l'écart avec le prix de référence, en pour cent. */
  factors: readonly Factor<PriceFactorId>[];
  /** Quantités encore échangeables cette semaine. */
  canBuy: number;
  canSell: number;
  /** Limite commune aux achats et aux ventes d'une semaine. */
  limit: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const cents = (value: number) => Math.round(value * 100) / 100;

/** Ce que la terre donne en abondance s'échange moins cher sur place. */
function regionFactor({ capital: { land } }: Campaign, good: TradeGood): number {
  const richness = (id: string) => land.minerals.find((mineral) => mineral.id === id)?.richness ?? 0;
  const abundance = { food: land.fertility, water: land.water.availability, stone: richness("sandstone") + 30, crystals: richness("crystals") }[good];
  return 0.15 - clamp(abundance, 0, 100) * 0.0025;
}

export const weeklyLimit = ({ capital }: Campaign, good: TradeGood): number => {
  const level = capital.buildings.find(({ type }) => type === "market")?.level ?? 0;
  return GOODS[good].limit + GOODS[good].limitPerLevel * level;
};

/** Prix d'une ressource. Aucun hasard : chaque écart a une raison que le joueur peut lire. */
export function quote(campaign: Campaign, plan: WeekPlan, good: TradeGood): Quote {
  const { market } = campaign.economy;
  const stock = campaign.stocks[good];
  const { capacity, net, expenses } = plan.flows[good];
  const event = activeModifiers(campaign).reduce((total, { effects }) => total + (effects.price?.[good] ?? 0), 0) / 100;
  const all: Record<PriceFactorId, number> = {
    region: regionFactor(campaign, good),
    // Réserves pleines : les marchands savent que l'offre est là.
    stock: (0.5 - clamp(stock / capacity, 0, 1)) * 0.3,
    balance: clamp(-net / Math.max(expenses, capacity * 0.02), -1, 1) * 0.12,
    event,
    pressure: market.pressure[good],
  };
  const price = Object.values(all).reduce((total, factor) => total * (1 + factor), GOODS[good].price);
  const limit = weeklyLimit(campaign, good);
  const { bought, sold } = market.traded[good];
  const sell = cents(price * (1 - SPREAD));
  // Une vente ne peut pas remplir le trésor au-delà de ses coffres.
  const room = Math.max(0, plan.flows.gold.capacity - campaign.stocks.gold);
  return {
    good,
    price: cents(price),
    buy: cents(price * (1 + SPREAD)),
    sell,
    factors: (Object.entries(all) as [PriceFactorId, number][])
      .map(([id, factor]) => ({ id, points: Math.round(factor * 100) }))
      .filter(({ points }) => points !== 0),
    canBuy: Math.max(0, Math.min(limit - bought, Math.floor(capacity - stock))),
    canSell: Math.max(0, Math.min(limit - sold, Math.floor(stock), Math.floor(room / sell))),
    limit,
  };
}
