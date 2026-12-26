import type { Campaign, Trade, TradeWeek } from "@/core/types";
import { NO_FLEET, isSoundFleet } from "./fleet";
import { CATALOGUE, isBasic } from "./goods";

export const EMPTY_WEEK: TradeWeek = { sales: 0, purchases: 0, transport: 0, fees: 0, duties: 0, covert: 0 };
export const NO_TRADE: Trade = {
  nextId: 1, goods: {}, lines: [null], routes: [], proposals: [], closed: [], offers: [], agreements: [], posts: [], pressure: {}, flows: {}, merchants: {}, customs: "fair", marks: [], sanctions: [], embargoes: [], leverage: {}, week: EMPTY_WEEK, history: [], fleet: NO_FLEET,
};
export const TRADE_HISTORY = 24;

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** Vérifie un commerce relu : toute route doit mener à une ville et tout marchand exister. Les lieux se vérifient avec la carte, plus tard. */
export function isSoundTrade(trade: Trade | undefined, { dynasty, realm }: Pick<Campaign, "dynasty" | "realm">): boolean {
  if (!trade || !isNumber(trade.nextId)) return false;
  const person = (id: string | null) => id === null || id in dynasty.characters;
  const isLoad = (load: { good: string; quantity: number } | null) => load === null || (load.good in CATALOGUE && isNumber(load.quantity) && load.quantity >= 0);
  return (
    Object.entries(trade.goods).every(([id, amount]) => id in CATALOGUE && !isBasic(id as never) && isNumber(amount) && amount >= 0) && trade.lines.every((good) => good === null || good in CATALOGUE) &&
    trade.routes.every(({ path, days, start, arrives, exports, imports, cargo, merchantId, earned, spent, ready, events }) => path.length > 0 && Array.isArray(events) && [days, start, arrives, earned, spent, ready].every(isNumber) && [exports, imports, cargo].every(isLoad) && person(merchantId)) &&
    [...trade.offers, ...trade.agreements].every(({ kingdomId, good, quantity, price, interval }) => kingdomId in realm.kingdoms && good in CATALOGUE && [quantity, price, interval].every((value) => isNumber(value) && value > 0)) &&
    trade.proposals.every(({ kingdomId, exports, imports, until }) => kingdomId in realm.kingdoms && [exports, imports].every(isLoad) && isNumber(until)) && trade.closed.every(({ earned, spent }) => isNumber(earned) && isNumber(spent)) &&
    trade.sanctions.every(({ kingdomId, until }) => kingdomId in realm.kingdoms && isNumber(until)) && trade.embargoes.every((id) => id in realm.kingdoms) &&
    Object.keys(trade.merchants).every(person) && Object.values(trade.flows).every(isNumber) && trade.marks.every(({ amount }) => isNumber(amount)) && Object.values(trade.week).every(isNumber) && isSoundFleet(trade.fleet, trade.routes)
  );
}
