import { findRoute, redress } from "@/core/atlas";
import { DAYS_PER_WEEK, weekOf } from "@/core/calendar";
import { missingFor, spend } from "@/core/economy/inventory";
import { note } from "@/core/journal";
import { areAtWar, clamp, kingdomOf } from "@/core/realm/query";
import { knows } from "@/core/research/effects";
import type { Campaign, KingdomId, ResourceAmounts, Road, RoadKind, Roads, RoadState, RoadUpgradeId, TechId, TradeLane, TransportId } from "@/core/types";
import { randomFor } from "@/core/world/seed";

/*
 * Les routes posées sur la carte. Une route commerciale en trace une ; elle garde ensuite sa propre vie :
 * elle s'améliore, s'use, se répare et resert, même quand aucune caravane n'y passe plus.
 */

export const NO_ROADS: Roads = { nextId: 1, list: [] };

/* ---------- Lire une route ---------- */

export const roadById = ({ roads }: Pick<Campaign, "roads">, id: string): Road | undefined => roads.list.find((road) => road.id === id);
const joins = ({ tiles }: Road, from: number, to: number) => (tiles[0] === from && tiles.at(-1) === to) || (tiles[0] === to && tiles.at(-1) === from);
/** Route déjà posée entre deux cases, dans un sens ou dans l'autre. */
export const roadBetween = ({ roads }: Pick<Campaign, "roads">, ownerId: KingdomId, from: number, to: number): Road | undefined => roads.list.find((road) => road.ownerId === ownerId && joins(road, from, to));
/** Tracé d'une route lu depuis ce bout. */
export const tilesFrom = ({ tiles }: Road, from: number): readonly number[] => (tiles[0] === from ? tiles : tiles.toReversed());
/** Route que suit vraiment ce trajet : mêmes bouts, même tracé. */
export const roadUnder = ({ roads, realm }: Pick<Campaign, "roads" | "realm">, path: readonly number[]): Road | undefined => {
  const road = path.length < 2 ? undefined : roadBetween({ roads }, realm.playerId, path[0]!, path.at(-1)!);
  return road && road.tiles.length === path.length && tilesFrom(road, path[0]!)[1] === path[1] ? road : undefined;
};

export const ROAD_UPGRADES: Readonly<Record<RoadUpgradeId, { cost: { gold: number; stone: number; crystals?: number }; tech: TechId | null; speed: number; safety: number; load: number; wear: number; upkeep: number }>> = {
  surfaces: { cost: { gold: 60, stone: 180 }, tech: null, speed: 15, safety: 0, load: 5, wear: -15, upkeep: 0.03 },
  beacons: { cost: { gold: 90, stone: 40 }, tech: null, speed: 5, safety: 4, load: 0, wear: 0, upkeep: 0.03 },
  stations: { cost: { gold: 160, stone: 160 }, tech: null, speed: 0, safety: 6, load: 12, wear: 0, upkeep: 0.06 },
  maintenance: { cost: { gold: 200, stone: 80 }, tech: "adaptiveMaterials", speed: 0, safety: 0, load: 0, wear: -65, upkeep: -0.05 },
  checkpoints: { cost: { gold: 180, stone: 120 }, tech: null, speed: -3, safety: 10, load: 0, wear: 0, upkeep: 0.08 },
  infrastructure: { cost: { gold: 380, stone: 260, crystals: 1 }, tech: "guidedConvoys", speed: 25, safety: 3, load: 18, wear: -10, upkeep: 0.1 },
};
export const ROAD_UPGRADE_IDS = Object.keys(ROAD_UPGRADES) as RoadUpgradeId[];
const DAMAGED = 40;

/** Allure visible d'une route : le transport la décide d'abord, ses améliorations ensuite. */
export function roadKind({ transport, upgrades }: Pick<Road, "transport" | "upgrades">): RoadKind {
  if (transport === "rail") return "cargo";
  if (transport === "hover") return upgrades.includes("infrastructure") ? "express" : "hover";
  if (transport === "air") return "elevated";
  return upgrades.includes("infrastructure") ? "express" : upgrades.includes("surfaces") ? "reinforced" : "track";
}
export interface RoadEffect { speed: number; safety: number; load: number; wear: number }
/** Ce que la route change pour une caravane, en pour cent et en points de danger retirés. */
export function roadEffect(road: Road | undefined): RoadEffect {
  if (!road) return { speed: 0, safety: 0, load: 0, wear: 0 };
  const total = road.upgrades.reduce((sum, id) => ({ speed: sum.speed + ROAD_UPGRADES[id].speed, safety: sum.safety + ROAD_UPGRADES[id].safety, load: sum.load + ROAD_UPGRADES[id].load, wear: sum.wear + ROAD_UPGRADES[id].wear }), { speed: 0, safety: 0, load: 0, wear: 0 });
  return road.condition < DAMAGED ? { speed: Math.min(0, total.speed) - 20, safety: Math.round(total.safety / 2) - 3, load: 0, wear: total.wear } : total;
}

/** Routes commerciales qui passent par cette route aujourd'hui. */
export const routesOn = ({ trade, roads, realm }: Pick<Campaign, "trade" | "roads" | "realm">, road: Road) => (road.ownerId === realm.playerId ? trade.routes.filter(({ path }) => roadUnder({ roads, realm }, path)?.id === road.id) : []);
const landsUnder = ({ atlas, realm }: Pick<Campaign, "atlas" | "realm">, { tiles }: Road) => [...new Set(tiles.flatMap((tile) => atlas.provinces[tile] ?? []))].map((id) => realm.lands[id]!);
const lanesOn = ({ realm }: Pick<Campaign, "realm">, road: Road) => realm.lanes.filter(({ id }) => road.id === `road-${id}`);

export function roadState(campaign: Campaign, road: Road): RoadState {
  const { realm, day } = campaign;
  if (day < road.ready) return "building";
  if (road.abandoned) return "abandoned";
  const lands = landsUnder(campaign, road);
  const isBarred = Object.values(realm.armies).some(({ landId, kingdomId }) => areAtWar(realm, road.ownerId, kingdomId) && lands.some(({ id }) => id === landId)) || lands.some(({ ownerId, occupierId }) => ownerId === road.ownerId && occupierId !== null);
  if (isBarred) return "blockaded";
  if (road.condition < DAMAGED) return "damaged";
  const isUsed = road.ownerId === realm.playerId ? routesOn(campaign, road).some(({ stage, waiting }) => stage === "outbound" || stage === "inbound" || (stage === "waiting" && waiting !== "caravan")) : lanesOn(campaign, road).some(({ status }) => status === "active" || status === "disrupted");
  return isUsed ? "active" : "inactive";
}

export const ownRoads = ({ roads, realm }: Pick<Campaign, "roads" | "realm">): readonly Road[] => roads.list.filter(({ ownerId }) => ownerId === realm.playerId);
/** Une piste nue ne coûte rien ; ce qu'on y ajoute s'entretient, au kilomètre. */
export const roadUpkeepOf = ({ tiles, upgrades, abandoned }: Road): number => (abandoned ? 0 : Math.max(0, tiles.length * upgrades.reduce((sum, id) => sum + ROAD_UPGRADES[id].upkeep, 0)));
export const roadUpkeep = (campaign: Pick<Campaign, "roads" | "realm">): number => Math.round(ownRoads(campaign).reduce((sum, road) => sum + roadUpkeepOf(road), 0));

/* ---------- Tracer, améliorer, réparer ---------- */

export const editRoad = (campaign: Campaign, id: string, patch: Partial<Road>): Campaign => ({ ...campaign, roads: { ...campaign.roads, list: campaign.roads.list.map((road) => (road.id === id ? { ...road, ...patch } : road)) } });

/** Pose une route sur ce trajet, ou remet en service celle qui s'y trouve déjà. */
export function layRoad(campaign: Campaign, ownerId: KingdomId, tiles: readonly number[], transport: TransportId, ready: number, id?: string): Campaign {
  if (tiles.length < 2) return campaign;
  const { roads, day } = campaign;
  const known = roadBetween(campaign, ownerId, tiles[0]!, tiles.at(-1)!);
  if (known) return redress(editRoad(campaign, known.id, { used: day, abandoned: false, condition: known.abandoned ? Math.max(60, known.condition) : known.condition, transport: heavier(known.transport, transport) }));
  const road: Road = { id: id ?? `road-${roads.nextId}`, ownerId, tiles, transport, upgrades: [], condition: 100, built: day, ready, used: day, abandoned: false };
  return redress({ ...campaign, roads: { nextId: roads.nextId + 1, list: [...roads.list, road] } });
}
const WEIGHT: Readonly<Record<TransportId, number>> = { air: 0, caravan: 1, hover: 2, rail: 3 };
const heavier = (a: TransportId, b: TransportId): TransportId => (WEIGHT[a] >= WEIGHT[b] ? a : b);

export type RoadRefusal = { reason: "foreign" | "known" | "building" | "sound" } | { reason: "technology"; id: TechId } | { reason: "resources"; missing: ResourceAmounts };
const lengthFactor = ({ tiles }: Road) => 0.5 + tiles.length / 16;
export function roadUpgradeCost(road: Road, id: RoadUpgradeId): ResourceAmounts {
  const factor = lengthFactor(road);
  const { gold, stone, crystals } = ROAD_UPGRADES[id].cost;
  return { gold: Math.round((gold * factor) / 5) * 5, stone: Math.round((stone * factor) / 5) * 5, ...(crystals ? { crystals } : {}) };
}
export function checkRoadUpgrade(campaign: Campaign, roadId: string, id: RoadUpgradeId): RoadRefusal | null {
  const road = roadById(campaign, roadId);
  if (!road || road.ownerId !== campaign.realm.playerId) return { reason: "foreign" };
  if (road.upgrades.includes(id)) return { reason: "known" };
  if (campaign.day < road.ready) return { reason: "building" };
  const { tech } = ROAD_UPGRADES[id];
  if (tech && !knows(campaign.research, tech)) return { reason: "technology", id: tech };
  const missing = missingFor(campaign.stocks, roadUpgradeCost(road, id));
  return missing && { reason: "resources", missing };
}
type Ordered = { ok: true; campaign: Campaign } | { ok: false; refusal: RoadRefusal };
export function upgradeRoad(campaign: Campaign, roadId: string, id: RoadUpgradeId): Ordered {
  const refusal = checkRoadUpgrade(campaign, roadId, id);
  if (refusal) return { ok: false, refusal };
  const road = roadById(campaign, roadId)!;
  const next = editRoad(spend(campaign, roadUpgradeCost(road, id), "works"), roadId, { upgrades: [...road.upgrades, id], condition: Math.min(100, road.condition + 25), abandoned: false, used: campaign.day });
  return { ok: true, campaign: redress(next) };
}
export const repairCostOf = (road: Road): ResourceAmounts => { const worn = (100 - road.condition) / 100; return { gold: Math.max(5, Math.round(70 * worn * lengthFactor(road))), stone: Math.max(5, Math.round(110 * worn * lengthFactor(road))) }; };
export function checkRoadRepair(campaign: Campaign, roadId: string): RoadRefusal | null {
  const road = roadById(campaign, roadId);
  if (!road || road.ownerId !== campaign.realm.playerId) return { reason: "foreign" };
  if (road.condition >= 99 && !road.abandoned) return { reason: "sound" };
  const missing = missingFor(campaign.stocks, repairCostOf(road));
  return missing && { reason: "resources", missing };
}
export function repairRoad(campaign: Campaign, roadId: string): Ordered {
  const refusal = checkRoadRepair(campaign, roadId);
  if (refusal) return { ok: false, refusal };
  return { ok: true, campaign: redress(editRoad(spend(campaign, repairCostOf(roadById(campaign, roadId)!), "works"), roadId, { condition: 100, abandoned: false, used: campaign.day })) };
}
/** Une route laissée au sable reste visible, et peut être relevée plus tard. */
export const abandonRoad = (campaign: Campaign, roadId: string): Campaign => { const road = roadById(campaign, roadId); return road && road.ownerId === campaign.realm.playerId && routesOn(campaign, road).length === 0 ? redress(editRoad(campaign, roadId, { abandoned: true })) : campaign; };

/* ---------- Le temps ---------- */

const ABANDON_AFTER = 30 * DAYS_PER_WEEK;
/** Tracé d'une route entre les cours de deux royaumes. */
export function lanePathOf({ atlas, realm }: Pick<Campaign, "atlas" | "realm">, { from, to }: Pick<TradeLane, "from" | "to">): readonly number[] | null {
  const start = atlas.sites[kingdomOf(realm, from).seatId];
  const end = atlas.sites[kingdomOf(realm, to).seatId];
  return start && end ? (findRoute(atlas, start.tile, end.tile)?.tiles ?? null) : null;
}
/** Chaque accord entre deux royaumes étrangers laisse lui aussi une route sur la carte ; une seule se trace par semaine. */
export function layForeignRoads(campaign: Campaign, most = 1): Campaign {
  let next = campaign;
  let laid = 0;
  for (const lane of campaign.realm.lanes) {
    const id = `road-${lane.id}`;
    if (laid >= most) break;
    if (roadById(next, id)) continue;
    const tiles = lanePathOf(next, lane);
    if (!tiles || tiles.length < 2 || roadBetween(next, lane.from, tiles[0]!, tiles.at(-1)!)) continue;
    next = layRoad(next, lane.from, tiles, "caravan", next.day, id);
    laid++;
  }
  return next;
}

/** Une semaine de sable et de passage : les routes s'usent, les oubliées s'effacent peu à peu. */
export function advanceRoads(campaign: Campaign): Campaign {
  const { day, worldSeed, realm } = campaign;
  if (campaign.roads.list.length === 0) return layForeignRoads(campaign);
  const week = weekOf(day);
  let changed = false;
  let storm: Road | null = null;
  // Le désert finit par reprendre les vieilles routes des autres cours ; celles de l'empire restent toujours sur la carte.
  const kept = campaign.roads.list.filter(({ ownerId, abandoned, used }) => ownerId === realm.playerId || !abandoned || day - used < ABANDON_AFTER * 2);
  if (kept.length < campaign.roads.list.length) changed = true;
  const list = kept.map((road): Road => {
    // Une route finie cette semaine entre dans les trajets.
    if (day >= road.ready && road.ready > day - DAYS_PER_WEEK) changed = true;
    if (road.abandoned || day < road.ready) return road;
    const isOwn = road.ownerId === realm.playerId;
    const state = roadState(campaign, road);
    const used = state === "active" ? day : road.used;
    const wear = 1 + roadEffect(road).wear / 100;
    let condition = road.condition - (state === "active" ? 0.7 : 0.35) * Math.max(0.2, wear);
    if (isOwn && !storm && randomFor(worldSeed, `sand-${road.id}-${week}`).chance(0.012)) { condition -= 28; storm = road; }
    if (state === "blockaded") condition -= 1.5;
    // Les cours étrangères entretiennent ce qu'elles utilisent.
    if (!isOwn && state === "active" && condition < 60) condition = 85;
    const abandoned = day - used > ABANDON_AFTER && condition < 80;
    if (abandoned) changed = true;
    return { ...road, used, condition: Math.round(clamp(condition, 0, 100) * 10) / 10, abandoned };
  });
  let next: Campaign = { ...campaign, roads: { ...campaign.roads, list } };
  if (storm) next = note(next, "roadDamaged", { weight: 1, tone: "bad", params: { town: endNames(next, storm).join(" – ") }, link: { to: "view", view: "trade" } });
  return layForeignRoads(changed ? redress(next) : next);
}
/** Les deux bouts d'une route, par leur nom. */
export function endNames({ atlas }: Pick<Campaign, "atlas">, { tiles }: Pick<Road, "tiles">): readonly [string, string] {
  const name = (tile: number) => (atlas.sitesAt[tile] ?? []).map((id) => atlas.sites[id]!).find(({ kind }) => kind === "settlement")?.name ?? "–";
  return [name(tiles[0]!), name(tiles.at(-1)!)];
}

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
export const isSoundRoads = (roads: Roads | undefined, { realm }: Pick<Campaign, "realm">): boolean =>
  roads !== undefined && isNumber(roads.nextId) && Array.isArray(roads.list) && roads.list.every(({ id, ownerId, tiles, upgrades, condition, ready, used }) => typeof id === "string" && ownerId in realm.kingdoms && tiles.length >= 2 && tiles.every(isNumber) && upgrades.every((upgrade: string) => upgrade in ROAD_UPGRADES) && [condition, ready, used].every(isNumber)) &&
  new Set(roads.list.map(({ id }) => id)).size === roads.list.length;
