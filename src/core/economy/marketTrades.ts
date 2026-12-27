import { rulesOf } from "@/core/difficulty";
import type { Campaign, MarketState, TradeGood } from "@/core/types";
import { receive, spend } from "./inventory";
import { HISTORY_LENGTH, MAX_PRESSURE, PRESSURE_AT_LIMIT, quote, type Quote } from "./marketPrices";
import { planWeek } from "./plan";
import { TRADE_GOODS } from "./resources";

/** Part de la pression qui reste après une semaine. */
const PRESSURE_MEMORY = 0.7;

export interface Trade {
  side: "buy" | "sell";
  good: TradeGood;
  quantity: number;
}

export type TradeRefusal = "quantity" | "limit" | "storage" | "stock" | "gold" | "treasury";
export type TradeResult = { ok: true; campaign: Campaign; total: number } | { ok: false; refusal: TradeRefusal };

const perGood = <T>(value: (good: TradeGood) => T) =>
  Object.fromEntries(TRADE_GOODS.map((good) => [good, value(good)])) as Record<TradeGood, T>;

export const createMarket = (): MarketState => ({
  pressure: perGood(() => 0),
  traded: perGood(() => ({ bought: 0, sold: 0 })),
  history: perGood(() => []),
});

/** Plus grande quantité qu'un ordre peut porter maintenant, et ce qui l'empêche d'aller plus loin si elle est nulle. */
export function reachOf(campaign: Campaign, quoted: Quote, side: Trade["side"]): { most: number; blocked: TradeRefusal | null } {
  const { good, buy, canBuy, canSell, limit } = quoted;
  const { stocks, economy } = campaign;
  const { bought, sold } = economy.market.traded[good];
  if (side === "buy") {
    if (bought >= limit) return { most: 0, blocked: "limit" };
    if (canBuy === 0) return { most: 0, blocked: "storage" };
    const most = Math.min(canBuy, Math.floor(stocks.gold / buy));
    return { most, blocked: most === 0 ? "gold" : null };
  }
  if (sold >= limit) return { most: 0, blocked: "limit" };
  if (stocks[good] < 1) return { most: 0, blocked: "stock" };
  return { most: canSell, blocked: canSell === 0 ? "treasury" : null };
}

/** Échange immédiat, au prix affiché. Chaque transaction déplace le prix de la suivante. */
export function trade(campaign: Campaign, { side, good, quantity }: Trade): TradeResult {
  if (!Number.isInteger(quantity) || quantity <= 0) return { ok: false, refusal: "quantity" };
  const { buy, sell, canBuy, canSell, limit } = quote(campaign, planWeek(campaign), good);
  const { market, counters } = campaign.economy;
  const { bought, sold } = market.traded[good];
  let moved: Campaign;
  let total: number;
  if (side === "buy") {
    if (quantity > limit - bought) return { ok: false, refusal: "limit" };
    if (quantity > canBuy) return { ok: false, refusal: "storage" };
    total = Math.ceil(buy * quantity);
    if (total > campaign.stocks.gold) return { ok: false, refusal: "gold" };
    moved = receive(spend(campaign, { gold: total }, "purchases"), { [good]: quantity }, "purchases");
  } else {
    if (quantity > limit - sold) return { ok: false, refusal: "limit" };
    if (quantity > campaign.stocks[good]) return { ok: false, refusal: "stock" };
    if (quantity > canSell) return { ok: false, refusal: "treasury" };
    total = Math.floor(sell * quantity);
    moved = receive(spend(campaign, { [good]: quantity }, "sales"), { gold: total }, "sales");
  }
  const push = ((side === "buy" ? 1 : -1) * PRESSURE_AT_LIMIT * quantity) / limit;
  const pressure = Math.min(MAX_PRESSURE, Math.max(-MAX_PRESSURE, market.pressure[good] + push));
  return {
    ok: true,
    total,
    campaign: {
      ...moved,
      economy: {
        ...moved.economy,
        counters: { ...counters, trades: counters.trades + 1 },
        market: {
          ...market,
          pressure: { ...market.pressure, [good]: pressure },
          traded: { ...market.traded, [good]: side === "buy" ? { bought: bought + quantity, sold } : { bought, sold: sold + quantity } },
        },
      },
    },
  };
}

/** Nouvelle semaine : les limites se rouvrent, la pression retombe et le prix entre dans l'historique. */
export function reopenMarket(campaign: Campaign): Campaign {
  const plan = planWeek(campaign);
  const { market } = campaign.economy;
  const calmed = {
    ...campaign,
    economy: {
      ...campaign.economy,
      market: {
        ...market,
        pressure: perGood((good) => Math.round(market.pressure[good] * PRESSURE_MEMORY * rulesOf(campaign).economy.marketMemory * 1_000) / 1_000),
        traded: perGood(() => ({ bought: 0, sold: 0 })),
      },
    },
  };
  const history = perGood((good) => [...market.history[good], quote(calmed, plan, good).price].slice(-HISTORY_LENGTH));
  return { ...calmed, economy: { ...calmed.economy, market: { ...calmed.economy.market, history } } };
}
