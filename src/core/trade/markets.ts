import { ageRank } from "@/core/ages/state";
import { WEEKS_PER_SEASON, dateOf, weekOf } from "@/core/calendar";
import { hasMet, isKnownPlace } from "@/core/exploration/fog";
import { clamp, holderOf, kingdomOf } from "@/core/realm/query";
import { relationStatus, scoreBetween } from "@/core/realm/relations";
import { areAtWar, openWars, treatyBetween } from "@/core/realm/query";
import type { Campaign, GoodId, KingdomId, Land, MarketAccess, SettlementId, Site } from "@/core/types";
import { hexDistance } from "@/core/world/hex";
import { randomFor } from "@/core/world/seed";
import { CATALOGUE, isBasic } from "./goods";

/* ---------- Où commercer ---------- */

export const marketLand = ({ atlas, realm }: Pick<Campaign, "atlas" | "realm">, siteId: SettlementId): Land => realm.lands[atlas.sites[siteId]!.provinceId]!;
/** Royaume qui tient cette ville aujourd'hui ; nul pour une ville libre. */
export const marketOwner = (campaign: Pick<Campaign, "atlas" | "realm">, siteId: SettlementId): KingdomId | null => holderOf(marketLand(campaign, siteId));

/** Lieu de Memses : le départ ordinaire des routes. */
export const siteAtCapital = ({ atlas }: Pick<Campaign, "atlas">): SettlementId => Object.values(atlas.sites).find(({ kind, tile }) => kind === "settlement" && tile === atlas.capitalTile)!.id;

/** Villes connues où une caravane peut se rendre. */
export function knownMarkets(campaign: Campaign): readonly Site[] {
  const { atlas, realm } = campaign;
  // Une ville encore en chantier n'a pas de marché.
  const rising = new Set(campaign.cities.list.filter(({ ready }) => ready > campaign.day).map(({ id }) => id));
  return Object.values(atlas.sites).filter((site) => {
    if (rising.has(site.id)) return false;
    if (site.kind !== "settlement" || site.tile === atlas.capitalTile || !isKnownPlace(campaign, site.id)) return false;
    const owner = marketOwner(campaign, site.id);
    return owner === null || owner === realm.playerId || hasMet(campaign, owner);
  });
}

const RANK: Readonly<Record<MarketAccess, number>> = { home: 0, open: 1, limited: 2, closed: 3 };
export const sanctionsOf = ({ trade, day }: Pick<Campaign, "trade" | "day">, id: KingdomId | null) => trade.sanctions.filter(({ kingdomId, until }) => kingdomId === id && until > day);
export const isSanctioned = (campaign: Pick<Campaign, "trade" | "day">, id: KingdomId | null, ...kinds: readonly string[]): boolean => sanctionsOf(campaign, id).some(({ kind }) => kinds.includes(kind));

/** Ce qu'un royaume laisse entrer : la guerre et les embargos ferment tout, la méfiance limite. */
export function accessTo(campaign: Campaign, kingdomId: KingdomId | null): MarketAccess {
  const { realm, trade } = campaign;
  if (kingdomId === realm.playerId) return "home";
  if (kingdomId === null) return "open";
  if (areAtWar(realm, realm.playerId, kingdomId) || trade.embargoes.includes(kingdomId) || isSanctioned(campaign, kingdomId, "embargo", "suspension")) return "closed";
  if (treatyBetween(realm, realm.playerId, kingdomId, "trade", "alliance", "vassalage")) return "open";
  const status = relationStatus(campaign, realm.playerId, kingdomId);
  return status === "hostile" ? "closed" : status === "wary" ? "limited" : "open";
}
export const isWorse = (a: MarketAccess, b: MarketAccess): boolean => RANK[a] > RANK[b];

/** Droits de douane, en pour cent de la valeur vendue. */
export function tollOf(campaign: Campaign, kingdomId: KingdomId | null): number {
  const { realm } = campaign;
  if (kingdomId === realm.playerId) return 0;
  if (kingdomId === null) return 2;
  const base = treatyBetween(realm, realm.playerId, kingdomId, "trade", "vassalage") ? 3 : accessTo(campaign, kingdomId) === "limited" ? 12 : 7;
  return base + (isSanctioned(campaign, kingdomId, "tariff") ? 15 : 0) + (isSanctioned(campaign, kingdomId, "inspections") ? 4 : 0);
}

/* ---------- Prix ---------- */

export type GoodPriceFactor = "local" | "land" | "craft" | "demand" | "season" | "volume" | "relation" | "agreement" | "war" | "distance" | "road" | "post" | "merchant" | "age";
export interface GoodPrice {
  /** Prix d'une unité sur place. */
  price: number;
  /** Raisons de l'écart avec la valeur de référence, en pour cent. */
  factors: readonly { id: GoodPriceFactor; points: number }[];
}

export const seasonIndex = (day: number): number => Math.floor(weekOf(day) / WEEKS_PER_SEASON);
/** Demande de la saison dans une ville : elle change quatre fois par an, sans suite prévisible, mais toujours la même pour un même monde. */
export function demandAt({ worldSeed }: Pick<Campaign, "worldSeed">, siteId: SettlementId, good: GoodId, season: number): number {
  const habit = randomFor(worldSeed, `habit-${siteId}-${good}`).int(-10, 10);
  const wave = randomFor(worldSeed, `demand-${siteId}-${good}-${season}`).int(-14, 20);
  return habit + wave;
}

/** La proximité d'un lieu d'où vient la marchandise fait baisser son prix. */
function localSupply(land: Land, site: Site, good: GoodId): number {
  if (isBasic(good)) return site.mainResource === good ? -26 : land.mainResource === good ? -14 : 6;
  if (good === "rareMinerals") return land.terrain === "mountains" || land.terrain === "volcanic" ? -20 : 8;
  return 0;
}
function landNeed(land: Land, good: GoodId): number {
  if (good === "food" || good === "provisions") return Math.round((50 - land.fertility) * 0.35);
  if (good === "water") return Math.round((50 - land.water) * 0.4);
  if (good === "stone" || good === "components") return Math.round((50 - land.infrastructure) * 0.2 + land.damage * 0.3);
  return 0;
}
/** Une ville développée fabrique elle-même les produits simples et réclame le luxe. */
function craftOf(land: Land, good: GoodId): number {
  const { class: kind } = CATALOGUE[good];
  const step = land.development - 2;
  return kind === "processed" ? -step * 5 : kind === "luxury" ? step * 6 : 0;
}

/** Prix d'une marchandise dans une ville, avec chacune de ses raisons. `road` est le danger du trajet, de 0 à 100. */
export function priceAt(campaign: Campaign, siteId: SettlementId, good: GoodId, side: "sell" | "buy", { road = 0, skill = 0 }: { road?: number; skill?: number } = {}): GoodPrice {
  const { atlas, realm, trade, day } = campaign;
  const site = atlas.sites[siteId]!;
  const land = marketLand(campaign, siteId);
  const owner = holderOf(land);
  const isForeign = owner !== null && owner !== realm.playerId;
  const sign = side === "sell" ? 1 : -1;
  const far = hexDistance(atlas.capitalTile, site.tile);
  const wars = owner ? openWars(realm, owner).length : 0;
  const points: Record<GoodPriceFactor, number> = {
    local: localSupply(land, site, good),
    land: landNeed(land, good),
    craft: craftOf(land, good),
    demand: demandAt(campaign, siteId, good, seasonIndex(day)),
    season: good === "food" ? { storms: 8, sowing: 4, harvest: -10 }[dateOf(day).season] : 0,
    volume: Math.round(trade.pressure[siteId]?.[good] ?? 0),
    relation: isForeign ? sign * Math.round(clamp(scoreBetween(campaign, realm.playerId, owner) * 0.12, -10, 8)) : 0,
    agreement: isForeign && treatyBetween(realm, realm.playerId, owner, "trade") ? sign * 5 : 0,
    war: wars > 0 ? (good === "armaments" || good === "medicines" ? 30 : good === "food" || good === "provisions" ? 15 : 5) : 0,
    // Ce qui vient de loin vaut plus cher ; ce que l'on achète sur place vaut moins qu'à Memses.
    distance: site.tile === atlas.capitalTile ? 0 : side === "sell" ? Math.round(Math.min(50, 22 + far)) : -8,
    // Une ville mal desservie paie plus cher ce qui lui parvient.
    road: side === "sell" ? Math.round(road * 0.25) : 0,
    post: trade.posts.some((post) => post.siteId === siteId) ? sign * 8 : 0,
    // Une cour plus avancée paie mieux, et ses ateliers vendent moins cher.
    age: isForeign ? sign * Math.min(8, (ageRank(campaign, owner) - 1) * 2) : 0,
    merchant: sign * Math.round(skill * 1.2),
  };
  const factors = (Object.entries(points) as [GoodPriceFactor, number][]).map(([id, amount]) => ({ id, points: amount })).filter((factor) => factor.points !== 0);
  const total = clamp(factors.reduce((sum, factor) => sum + factor.points, 0), -60, 130);
  return { price: Math.round(CATALOGUE[good].value * (1 + total / 100) * 100) / 100, factors };
}

/** Quantité qui fait bouger le prix de dix pour cent. */
export const marketDepth = (campaign: Campaign, siteId: SettlementId, good: GoodId): number => {
  const land = marketLand(campaign, siteId);
  const size = 260 + land.population * 0.02 + land.development * 130;
  return (size * (accessTo(campaign, marketOwner(campaign, siteId)) === "limited" ? 0.5 : 1)) / CATALOGUE[good].value;
};
export const MAX_PRESSURE = 45;
/** Écart de prix que crée un échange : vendre fait baisser, acheter fait monter. */
export const pressureFrom = (campaign: Campaign, siteId: SettlementId, good: GoodId, quantity: number): number => (quantity / marketDepth(campaign, siteId, good)) * 10;

export function pressMarket(campaign: Campaign, siteId: SettlementId, good: GoodId, change: number): Campaign {
  const { trade } = campaign;
  const here = trade.pressure[siteId] ?? {};
  const after = Math.round(clamp((here[good] ?? 0) + change, -MAX_PRESSURE, MAX_PRESSURE) * 10) / 10;
  return { ...campaign, trade: { ...trade, pressure: { ...trade.pressure, [siteId]: { ...here, [good]: after } } } };
}
/** Les marchés oublient peu à peu ; un comptoir les y aide. */
export function calmMarkets(campaign: Campaign): Campaign {
  const { trade } = campaign;
  const pressure = Object.fromEntries(Object.entries(trade.pressure).flatMap(([siteId, goods]) => {
    const keep = trade.posts.some((post) => post.siteId === siteId) ? 0.72 : 0.82;
    const rest = Object.entries(goods).map(([id, amount]) => [id, Math.round(amount * keep * 10) / 10] as const).filter(([, amount]) => Math.abs(amount) >= 0.5);
    return rest.length > 0 ? [[siteId, Object.fromEntries(rest)] as const] : [];
  }));
  return { ...campaign, trade: { ...trade, pressure } };
}

/** Prix moyen d'un lot entier : la fin du lot se vend moins bien que le début. */
export function lotValue(campaign: Campaign, siteId: SettlementId, { good, quantity }: { good: GoodId; quantity: number }, side: "sell" | "buy", options: { road?: number; skill?: number } = {}): number {
  const { price } = priceAt(campaign, siteId, good, side, options);
  const slide = Math.min(40, pressureFrom(campaign, siteId, good, quantity)) / 200;
  return Math.max(0, Math.round(price * quantity * (side === "sell" ? 1 - slide : 1 + slide)));
}

/** Marchés où la demande est la plus forte en ce moment, pour une marchandise. */
export const bestMarkets = (campaign: Campaign, good: GoodId, count = 3) =>
  knownMarkets(campaign).filter(({ id }) => accessTo(campaign, marketOwner(campaign, id)) !== "closed")
    .map((site) => ({ site, ...priceAt(campaign, site.id, good, "sell") })).toSorted((a, b) => b.price - a.price || a.site.id.localeCompare(b.site.id)).slice(0, count);

/** Royaumes qui dépendent des marchandises de Memses, de 0 à 100. */
export function dependenceOf({ realm, trade }: Pick<Campaign, "realm" | "trade">, id: KingdomId): number {
  const lands = Object.values(realm.lands).filter(({ ownerId }) => ownerId === id).length;
  return kingdomOf(realm, id).fallenWeek !== null ? 0 : Math.round(clamp((trade.flows[id] ?? 0) / (14 + lands * 11), 0, 100));
}
