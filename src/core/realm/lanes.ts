import type { Campaign, GoodId, KingdomId, LaneReason, TradeLane } from "@/core/types";
import { decide } from "./decisions";
import { report, takeRealmId, withRealm } from "./edit";
import { activeTreaties, areAtWar, enemiesOf, hopsIn, kingdomOf, landsOf, otherParty, realmRandom, sum, thisWeek } from "./query";
import { remember, scoreBetween } from "./relations";
import { tradeRevenue } from "./treaties";

/*
 * Routes entre royaumes étrangers. Aucune n'existe au premier jour : chacune naît d'un accord signé
 * pendant la partie et d'un besoin que l'on peut nommer.
 */

/** Semaines avant que la première route étrangère puisse naître. */
export const LANES_AFTER = 6;
export const MAX_LANES = 3;

export const lanesOf = ({ realm }: Pick<Campaign, "realm">, id: KingdomId): readonly TradeLane[] => realm.lanes.filter(({ from, to }) => from === id || to === id);
/** Ce qu'une route rapporte vraiment aujourd'hui : rien tant qu'elle est coupée. */
export const laneIncome = (campaign: Pick<Campaign, "realm">, id: KingdomId): number => sum(lanesOf(campaign, id).filter(({ status }) => status === "active").map(({ weekly }) => weekly));

/** Marchandise qu'un royaume a en trop et qui manque à l'autre, avec la raison d'ouvrir une route. */
export function laneMotive(campaign: Campaign, from: KingdomId, to: KingdomId): { good: GoodId; reason: LaneReason } | null {
  const { realm } = campaign;
  const [seller, buyer] = [kingdomOf(realm, from), kingdomOf(realm, to)];
  const goods = ["food", "water", "stone", "crystals"] as const;
  const surplus = goods.map((good) => ({ good, gap: seller.stocks[good] / (good === "crystals" ? 12 : 240) - buyer.stocks[good] / (good === "crystals" ? 12 : 240) })).sort((a, b) => b.gap - a.gap)[0]!;
  if (buyer.stocks.food < 150 && seller.stocks.food > 500) return { good: "food", reason: "shortage" };
  if (seller.ambition === "controlTrade" || seller.government === "merchantRepublic") return { good: surplus.good, reason: "ambition" };
  if (surplus.gap > 0.8) return { good: surplus.good, reason: "surplus" };
  return scoreBetween(campaign, from, to) >= 30 ? { good: surplus.good, reason: "friendship" } : null;
}

/** Nourriture qu'une route de grain porte chaque semaine : elle quitte vraiment un grenier pour en remplir un autre. */
export const GRAIN_CARGO = 14;
export const laneFood = (campaign: Pick<Campaign, "realm">, id: KingdomId): number =>
  sum(lanesOf(campaign, id).filter(({ status, good }) => status === "active" && good === "food").map(({ to }) => (to === id ? GRAIN_CARGO : -GRAIN_CARGO)));

/** Ouvre une route entre deux partenaires. `by` en paie l'équipage, s'il le peut. */
export function openLane(campaign: Campaign, from: KingdomId, to: KingdomId, motive: { good: GoodId; reason: LaneReason }, by: KingdomId): Campaign {
  const week = thisWeek(campaign);
  const [id, counted] = takeRealmId(campaign.realm, "lane");
  const lane: TradeLane = { id, from, to, ...motive, opened: week, weekly: tradeRevenue(campaign, from, to), status: "active" };
  const payer = kingdomOf(counted, by);
  const next = { ...counted, lanes: [...counted.lanes, lane], kingdoms: { ...counted.kingdoms, [by]: { ...payer, stocks: { ...payer.stocks, gold: Math.max(0, payer.stocks.gold - 80) } } } };
  return withRealm(campaign, report(next, week, "laneOpened", "economy", { kingdoms: [from, to], detail: motive.good }));
}

/** Une cour regarde si l'un de ses accords mérite une route. */
export function considerLane(campaign: Campaign, id: KingdomId): Campaign {
  const { realm } = campaign;
  const week = thisWeek(campaign);
  if (week < LANES_AFTER || lanesOf(campaign, id).length >= MAX_LANES || kingdomOf(realm, id).stocks.gold < 160) return campaign;
  const random = realmRandom(campaign.worldSeed, `lane-${id}-${week}`);
  for (const treaty of activeTreaties(realm, id).filter(({ kind }) => kind === "trade")) {
    const other = otherParty(treaty, id);
    if (other === realm.playerId || areAtWar(realm, id, other) || lanesOf(campaign, other).length >= MAX_LANES || realm.lanes.some(({ from, to }) => [from, to].includes(id) && [from, to].includes(other))) continue;
    const motive = laneMotive(campaign, id, other);
    if (!motive || !random.chance(0.7)) continue;
    return decide(openLane(campaign, id, other, motive, id), id, "lane", motive.reason === "shortage" ? "need" : motive.reason === "ambition" ? "ambition" : motive.reason === "friendship" ? "friendship" : "wealth", other, motive.good);
  }
  return campaign;
}

/** Terres qu'une route traverse, à peu près : le plus court chemin entre les deux capitales. */
export function lanePath(campaign: Pick<Campaign, "realm">, { from, to }: Pick<TradeLane, "from" | "to">): readonly string[] {
  const { realm } = campaign;
  const [start, end] = [kingdomOf(realm, from).capitalId, kingdomOf(realm, to).capitalId];
  const hops = hopsIn(realm, end);
  const path = [start];
  while (path.at(-1) !== end) {
    const here = realm.lands[path.at(-1)!]!;
    const step = [...here.links].sort((a, b) => (hops.get(a.id) ?? 99) - (hops.get(b.id) ?? 99) || a.id.localeCompare(b.id))[0];
    if (!step || (hops.get(step.id) ?? 99) >= (hops.get(here.id) ?? 99)) break;
    path.push(step.id);
  }
  return path;
}

/** Chaque semaine, la politique et la guerre décident de l'état des routes. */
export function settleLanes(campaign: Campaign): Campaign {
  const { realm } = campaign;
  if (realm.lanes.length === 0) return campaign;
  let next = realm;
  const lanes = realm.lanes.flatMap((lane): TradeLane[] => {
    const { from, to } = lane;
    const isDead = [from, to].some((id) => kingdomOf(realm, id).fallenWeek !== null || landsOf(realm, id).length === 0) || !activeTreaties(realm, from).some(({ kind, parties }) => kind === "trade" && parties.includes(to));
    if (isDead) return [];
    const path = new Set(lanePath(campaign, lane));
    const foes = new Set([...enemiesOf(realm, from), ...enemiesOf(realm, to)]);
    const isCut = Object.values(realm.armies).some(({ landId, kingdomId }) => path.has(landId) && foes.has(kingdomId));
    const isSanctioned = realm.council.sanctions.some(({ measure, targetId, members, until }) => measure === "tradeRestrictions" && until > realm.week && ((targetId === from && members.includes(to)) || (targetId === to && members.includes(from))));
    const isRough = [...path].some((id) => realm.lands[id]!.revoltSince !== null);
    const status = areAtWar(realm, from, to) || isSanctioned ? "suspended" as const : isCut ? "blockaded" as const : isRough ? "disrupted" as const : "active" as const;
    if (status === "active") next = remember(next, from, to, "commerce", 0.35);
    return [status === lane.status ? lane : { ...lane, status }];
  });
  return withRealm(campaign, { ...next, lanes });
}
