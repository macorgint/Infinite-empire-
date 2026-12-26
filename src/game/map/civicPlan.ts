import { ownerOfCity, peopleOf, stageOf, workDefinition } from "@/core/cities";
import { isKnownTile, tilesInSight } from "@/core/exploration";
import { foreignKingdoms, haveContact, kingdomOf, reportsOn } from "@/core/realm";
import { roadKind, roadState } from "@/core/roads";
import { demandFor, lawOf, soilFor } from "@/core/summat";
import { convoyOf, pathTo } from "@/core/trade";
import type { Campaign, CityStage, CultureId, KingdomId, Point, ProvinceId, RoadKind, RoadState, RoadUpgradeId, SettlementId, SummRating, TransportId, WorkCategory, WorkId } from "@/core/types";
import type { WorldIndex } from "@/core/world";
import { UNBUILDABLE } from "@/core/world/biomes";
import { centerOf } from "@/core/world/hex";
import { LAW_COLORS, kingdomColor, type MapFilter } from "./mapPlan";
import { knownLanes } from "./routePlan";

export const SUMM_COLORS: Readonly<Record<SummRating, string>> = { exceptional: "#7b2fd0", highly: "#a45be0", suitable: "#c99bea", marginal: "#e0cfc0", unsuitable: "#6d625c" };
export const SITE_COLORS = { excellent: "#1f9e8c", good: "#7cb85a", average: "#e2bd4e", poor: "#d8803c", unsuitable: "#7a2f2a" } as const;

/** Ce qui change l'aspect d'une ville : sa taille, son peuple et ses quartiers. */
export interface CityLook {
  stage: CityStage;
  culture: CultureId;
  isSeat: boolean;
  /** Quartiers bâtis, du plus important au plus modeste. */
  quarters: readonly WorkCategory[];
  isRising: boolean;
}
export interface CityPlan {
  id: SettlementId;
  name: string;
  position: Point;
  landId: ProvinceId;
  color: string;
  isFounded: boolean;
  isOwn: boolean;
  people: number;
  look: CityLook;
}
export interface WorkPlan {
  id: string;
  type: WorkId;
  position: Point;
  level: number;
  isBuilding: boolean;
  isPaused: boolean;
  isOwn: boolean;
}
export interface RoadPlan {
  id: string;
  points: readonly Point[];
  kind: RoadKind;
  state: RoadState;
  isOwn: boolean;
  upgrades: readonly RoadUpgradeId[];
}
/** Une caravane sur la carte : elle suit sa route, case par case. */
export interface ConvoyPlan {
  id: string;
  /** Route de l'empire, ou route étrangère. */
  routeId: string;
  owner: "own" | "foreign";
  culture: CultureId;
  color: string;
  transport: TransportId;
  points: readonly Point[];
  /** Place sur le tracé, en nombre de cases. */
  at: number;
  direction: 1 | -1;
  /** Voitures du convoi. */
  length: number;
  isLoaded: boolean;
  isMoving: boolean;
  isTroubled: boolean;
}
export interface CivicMark {
  id: string;
  kind: "demand" | "network";
  position: Point;
  color: string;
  /** Demande, de 0 à 100. */
  value: number;
}
export interface CivicPlan {
  cities: readonly CityPlan[];
  works: readonly WorkPlan[];
  roads: readonly RoadPlan[];
  marks: readonly CivicMark[];
  /** Filières clandestines démasquées. */
  networks: readonly (readonly Point[])[];
}
export interface CellPlan { tile: number; color: string; alpha: number }

const cultureOf = (campaign: Campaign, index: WorldIndex, landId: ProvinceId): CultureId => campaign.realm.lands[landId]?.culture ?? index.power(index.province(landId)?.ownership.powerId ?? null)?.culture ?? "sunthrone";

export function quartersOf(campaign: Campaign, cityId: SettlementId): readonly WorkCategory[] {
  const weights = new Map<WorkCategory, number>();
  for (const { cityId: other, type, level, tile } of campaign.cities.works) if (other === cityId && level > 0 && tile === null) { const { category } = workDefinition(type); weights.set(category, (weights.get(category) ?? 0) + level); }
  return [...weights].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 7).map(([category]) => category);
}

/** Villes, ouvrages et routes que le joueur connaît. Rien d'étranger ne se montre avant d'avoir été vu. */
export function createCivicPlan(campaign: Campaign, index: WorldIndex, filter: MapFilter): CivicPlan {
  const { atlas, cities, roads, realm, day, industry, exploration } = campaign;
  const { playerId } = realm;
  const inSight = tilesInSight(campaign);
  const isKnown = (tile: number) => inSight.has(tile) || isKnownTile(exploration, tile);
  const seats = new Set(Object.values(realm.kingdoms).map(({ seatId }) => seatId));
  const seen = (id: KingdomId) => id === playerId || reportsOn(campaign, id) || haveContact(realm, playerId, id);
  const market = filter === "summat" ? foreignKingdoms(realm).filter(({ id, seatId }) => seen(id) && atlas.sites[seatId]) : [];
  return {
    cities: cities.list.filter(({ tile }) => isKnown(tile)).map((city): CityPlan => {
      const owner = ownerOfCity(campaign, city);
      return {
        id: city.id, name: city.name, position: centerOf(city.tile), landId: city.landId, color: kingdomColor(realm, index, owner), isFounded: city.origin === "founded", isOwn: owner === playerId, people: peopleOf(city),
        look: { stage: stageOf(campaign, city), culture: owner === playerId && city.origin === "founded" ? "sunthrone" : cultureOf(campaign, index, city.landId), isSeat: seats.has(city.id), quarters: quartersOf(campaign, city.id), isRising: day < city.ready },
      };
    }),
    works: cities.works.flatMap((work): WorkPlan[] => (work.tile === null || !isKnown(work.tile) ? [] : [{ id: work.id, type: work.type, position: centerOf(work.tile), level: work.level, isBuilding: work.level === 0, isPaused: work.paused, isOwn: ownerOfCity(campaign, work) === playerId }])),
    roads: roads.list.flatMap((road): RoadPlan[] => {
      const isOwn = road.ownerId === playerId;
      // Une route étrangère paraît dès qu'on en a vu la moitié.
      if (!isOwn && road.tiles.filter(isKnown).length < road.tiles.length / 2) return [];
      return [{ id: road.id, points: road.tiles.map(centerOf), kind: roadKind(road), state: roadState(campaign, road), isOwn, upgrades: road.upgrades }];
    }),
    marks: [
      ...market.map(({ id, seatId }): CivicMark => ({ id, kind: "demand", position: centerOf(atlas.sites[seatId]!.tile), color: LAW_COLORS[lawOf(campaign, id)], value: demandFor(campaign, id).score })),
      ...(filter === "summat" ? industry.exposed.flatMap(({ siteId }): CivicMark[] => (atlas.sites[siteId] ? [{ id: `net-${siteId}`, kind: "network", position: centerOf(atlas.sites[siteId]!.tile), color: "#b48ad8", value: 0 }] : [])) : []),
    ],
    networks: filter === "summat" ? industry.exposed.flatMap(({ siteId }) => { const path = atlas.sites[siteId] ? pathTo(campaign, siteId, true) : null; return path ? [path.map(centerOf)] : []; }) : [],
  };
}

/** Terres à Summ, cases connues seulement. */
export function summCells(campaign: Campaign): readonly CellPlan[] {
  const { atlas, exploration } = campaign;
  const inSight = tilesInSight(campaign);
  return atlas.provinces.flatMap((landId, tile): CellPlan[] => {
    if (!landId || UNBUILDABLE.has(atlas.ground.biome[tile]!) || !(inSight.has(tile) || isKnownTile(exploration, tile))) return [];
    const { rating } = soilFor(campaign, tile);
    return [{ tile, color: SUMM_COLORS[rating], alpha: rating === "unsuitable" ? 0.34 : 0.62 }];
  });
}

/** Convois étrangers montrés à la fois : au-delà, la carte ne serait plus lisible. */
const FOREIGN_CONVOYS = 14;
const shareOf = (day: number, start: number, days: number) => Math.max(0, Math.min(1, (day - start) / Math.max(1, days)));

/** Tout ce qui roule aujourd'hui : les convois de l'empire, puis ceux des royaumes que l'on connaît. */
export function createConvoys(campaign: Campaign, index: WorldIndex): readonly ConvoyPlan[] {
  const { trade, realm, day, atlas, roads } = campaign;
  const own = trade.routes.filter(({ stage, id }) => stage !== "paused" && convoyOf(campaign, id).length > 0).map((route): ConvoyPlan => {
    const last = route.path.length - 1;
    const share = shareOf(day, route.start, route.days);
    const isMoving = route.stage === "outbound" || route.stage === "inbound";
    return {
      id: convoyOf(campaign, route.id)[0]!.id, routeId: route.id, owner: "own", culture: "sunthrone", color: "#5fe6da", transport: route.transport, points: route.path.map(centerOf),
      at: route.stage === "outbound" ? share * last : route.stage === "inbound" ? (1 - share) * last : 0, direction: route.stage === "inbound" ? -1 : 1, length: 2 + Math.min(3, convoyOf(campaign, route.id).length),
      isLoaded: route.cargo !== null, isMoving, isTroubled: route.stage === "waiting" && (route.waiting === "blockade" || route.waiting === "trouble" || route.waiting === "closed"),
    };
  });
  const inSight = tilesInSight(campaign);
  const isKnown = (tile: number) => inSight.has(tile) || isKnownTile(campaign.exploration, tile);
  const foreign = knownLanes(campaign).filter(({ status }) => status === "active").slice(0, FOREIGN_CONVOYS).flatMap((lane): ConvoyPlan[] => {
    const road = roads.list.find(({ id }) => id === `road-${lane.id}`);
    const seat = atlas.sites[kingdomOf(realm, lane.from).seatId];
    if (!road || !seat || road.tiles.length < 3 || day < road.ready) return [];
    const last = road.tiles.length - 1;
    // Aller, halte, retour : la place se lit dans la date, rien n'est enregistré.
    const leg = Math.max(4, last * 1.2);
    const phase = (day + lane.opened * 3 + last) % (leg * 2 + 6);
    const isOut = phase < leg + 3;
    const share = shareOf(isOut ? phase : phase - leg - 3, 0, leg);
    const at = (isOut ? share : 1 - share) * last;
    // Sur une terre inconnue, un convoi étranger reste dans la brume.
    if (!isKnown(road.tiles[Math.round(at)]!)) return [];
    const power = index.power(lane.from);
    return [{
      id: lane.id, routeId: lane.id, owner: "foreign", culture: power?.culture ?? "duneborn", color: kingdomColor(realm, index, lane.from), transport: "caravan", points: road.tiles.map(centerOf), at,
      direction: isOut ? 1 : -1, length: 3, isLoaded: true, isMoving: true, isTroubled: false,
    }];
  });
  return [...own, ...foreign];
}
