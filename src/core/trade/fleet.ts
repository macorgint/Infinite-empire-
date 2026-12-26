import { missingFor, spend } from "@/core/economy/inventory";
import { boonOf } from "@/core/empire/boons";
import { empireEffect } from "@/core/cities/report";
import { knows } from "@/core/research/effects";
import { roadBetween, roadEffect, roadUnder, tilesFrom } from "@/core/roads";
import type { Campaign, Caravan, CaravanMode, CaravanRoute, CaravanStatus, Fleet, ResourceAmounts, SettlementId, TransportId } from "@/core/types";

/*
 * Les caravanes appartiennent à l'empire. Une route n'avance que si l'une d'elles la sert ; à son retour
 * au dépôt, elle repart ou se rend libre pour une autre route. Le volume échangé est donc celui des caravanes.
 */

export const NO_FLEET: Fleet = { nextId: 1, caravans: [] };
export const CARAVAN_PRICE: Readonly<Record<TransportId, ResourceAmounts>> = { caravan: { gold: 70 }, rail: { gold: 240, stone: 60 }, hover: { gold: 170 }, air: { gold: 260, crystals: 2 } };
const BASE_LOAD: Readonly<Record<TransportId, number>> = { caravan: 200, rail: 480, hover: 260, air: 130 };
export const MAX_CARAVAN_LEVEL = 3;
const REPAIR_DAYS = 6;
const WEAK = 35;
/** Jours pendant lesquels une caravane perdue reste au registre. */
const MOURNED = 60;

type Fleeted = Pick<Campaign, "trade">;
export const fleetOf = ({ trade }: Fleeted): readonly Caravan[] => trade.fleet.caravans.filter(({ lost }) => lost === null);
export const caravanById = ({ trade }: Fleeted, id: string): Caravan | undefined => trade.fleet.caravans.find((caravan) => caravan.id === id);
export const convoyOf = (campaign: Fleeted, routeId: string): readonly Caravan[] => fleetOf(campaign).filter((caravan) => caravan.routeId === routeId);
export const isFree = ({ routeId, lost, repairUntil }: Caravan, day: number): boolean => routeId === null && lost === null && (repairUntil === null || repairUntil <= day);
export const freeCaravans = (campaign: Pick<Campaign, "trade" | "day">, transport?: TransportId): readonly Caravan[] => fleetOf(campaign).filter((caravan) => isFree(caravan, campaign.day) && (!transport || caravan.transport === transport));

/** Caravanes que l'empire peut posséder : le marché, les caravansérails, les centres logistiques et le savoir. */
export function fleetRoom(campaign: Campaign): number {
  const market = campaign.capital.buildings.find(({ type }) => type === "market")?.level ?? 0;
  return 3 + market * 2 + Math.floor(campaign.capital.level / 2) + Math.round(empireEffect(campaign, "caravans")) + Number(knows(campaign.research, "autonomousCargo")) + Number(knows(campaign.research, "guidedConvoys")) + campaign.trade.posts.length;
}

/** Ce qu'une caravane peut porter, selon son rang et son état. */
export const capacityOf = (campaign: Pick<Campaign, "capital">, { transport, level, condition }: Pick<Caravan, "transport" | "level" | "condition">): number =>
  Math.round(Math.round(BASE_LOAD[transport] * (1 + boonOf(campaign, "caravanLoad") / 100)) * (1 + (level - 1) * 0.2) * (condition < WEAK ? 0.7 : 1));
/** Charge du convoi entier : nombre de caravanes, capacité de chacune, puis étapes de la route. */
export const convoyCapacity = (campaign: Pick<Campaign, "capital" | "roads" | "realm">, caravans: readonly Pick<Caravan, "transport" | "level" | "condition">[], path: readonly number[] = []): number =>
  Math.round(caravans.reduce((sum, caravan) => sum + capacityOf(campaign, caravan), 0) * (1 + roadEffect(roadUnder(campaign, path)).load / 100));

/** Le trajet suit la route déjà posée entre ces deux villes, s'il y en a une. */
export const laidPath = (campaign: Pick<Campaign, "roads" | "realm">, from: number, to: number): readonly number[] | null => { const road = roadBetween(campaign, campaign.realm.playerId, from, to); return road ? tilesFrom(road, from) : null; };

const editFleet = (campaign: Campaign, change: (caravan: Caravan) => Caravan): Campaign => ({ ...campaign, trade: { ...campaign.trade, fleet: { ...campaign.trade.fleet, caravans: campaign.trade.fleet.caravans.map(change) } } });
export const editCaravan = (campaign: Campaign, id: string, patch: Partial<Caravan>): Campaign => editFleet(campaign, (caravan) => (caravan.id === id ? { ...caravan, ...patch } : caravan));

/** Ajoute une caravane au dépôt, sans regarder son prix. */
export function addCaravan(campaign: Campaign, transport: TransportId, depotId: SettlementId, routeId: string | null = null, mode: CaravanMode = "dedicated"): Campaign {
  const { fleet } = campaign.trade;
  const caravan: Caravan = { id: `caravan-${fleet.nextId}`, ordinal: fleet.nextId, transport, level: 1, condition: 100, depotId, mode, routeId, trips: 0, commissioned: campaign.day, repairUntil: null, home: null, lost: null };
  return { ...campaign, trade: { ...campaign.trade, fleet: { nextId: fleet.nextId + 1, caravans: [...fleet.caravans, caravan] } } };
}

export type FleetRefusal = { reason: "depotFull"; max: number } | { reason: "untaught" | "unknownCaravan" | "travelling" | "wrongTransport" | "repairing" | "sound" | "topLevel" | "unknownRoute" } | { reason: "resources"; missing: ResourceAmounts };
type Ordered = { ok: true; campaign: Campaign } | { ok: false; refusal: FleetRefusal };
const refuse = (refusal: FleetRefusal): Ordered => ({ ok: false, refusal });
const paying = (campaign: Campaign, cost: ResourceAmounts, then: (paid: Campaign) => Campaign): Ordered => { const missing = missingFor(campaign.stocks, cost); return missing ? refuse({ reason: "resources", missing }) : { ok: true, campaign: then(spend(campaign, cost, "works")) }; };

export function commissionCaravan(campaign: Campaign, transport: TransportId, depotId: SettlementId, canUse: boolean): Ordered {
  const max = fleetRoom(campaign);
  if (!canUse) return refuse({ reason: "untaught" });
  if (fleetOf(campaign).length >= max) return refuse({ reason: "depotFull", max });
  return paying(campaign, CARAVAN_PRICE[transport], (paid) => addCaravan(paid, transport, depotId));
}
const routeOf = ({ trade }: Fleeted, id: string | null): CaravanRoute | undefined => trade.routes.find((route) => route.id === id);
/** Une caravane en chemin ne change pas de route avant d'être rentrée. */
export const isOnRoad = (campaign: Fleeted, { routeId }: Caravan): boolean => { const route = routeOf(campaign, routeId); return route?.stage === "outbound" || route?.stage === "inbound"; };

export function assignCaravan(campaign: Campaign, id: string, routeId: string | null, mode?: CaravanMode): Ordered {
  const caravan = caravanById(campaign, id);
  if (!caravan || caravan.lost !== null) return refuse({ reason: "unknownCaravan" });
  if (isOnRoad(campaign, caravan)) return refuse({ reason: "travelling" });
  if (routeId === null) return { ok: true, campaign: editCaravan(campaign, id, { routeId: null }) };
  const route = routeOf(campaign, routeId);
  if (!route) return refuse({ reason: "unknownRoute" });
  if (route.stage === "outbound" || route.stage === "inbound") return refuse({ reason: "travelling" });
  if (route.transport !== caravan.transport) return refuse({ reason: "wrongTransport" });
  if (caravan.repairUntil !== null && caravan.repairUntil > campaign.day) return refuse({ reason: "repairing" });
  return { ok: true, campaign: editCaravan(campaign, id, { routeId, mode: mode ?? caravan.mode }) };
}
export const setCaravanMode = (campaign: Campaign, id: string, mode: CaravanMode): Campaign => editCaravan(campaign, id, { mode });
export const moveDepot = (campaign: Campaign, id: string, depotId: SettlementId): Campaign => { const caravan = caravanById(campaign, id); return caravan && isFree(caravan, campaign.day) && campaign.atlas.sites[depotId] ? editCaravan(campaign, id, { depotId }) : campaign; };

export const repairPrice = ({ transport, condition }: Caravan): ResourceAmounts => ({ gold: Math.max(5, Math.round(((CARAVAN_PRICE[transport].gold ?? 70) * (100 - condition)) / 140)) });
export function repairCaravan(campaign: Campaign, id: string): Ordered {
  const caravan = caravanById(campaign, id);
  if (!caravan || caravan.lost !== null) return refuse({ reason: "unknownCaravan" });
  if (isOnRoad(campaign, caravan)) return refuse({ reason: "travelling" });
  if (caravan.condition >= 99) return refuse({ reason: "sound" });
  if (caravan.repairUntil !== null && caravan.repairUntil > campaign.day) return refuse({ reason: "repairing" });
  return paying(campaign, repairPrice(caravan), (paid) => editCaravan(paid, id, { condition: 100, repairUntil: campaign.day + REPAIR_DAYS }));
}
export const caravanUpgradePrice = ({ transport, level }: Caravan): ResourceAmounts => ({ gold: Math.round((CARAVAN_PRICE[transport].gold ?? 70) * (0.9 + level * 0.6)), stone: 30 * level });
export function upgradeCaravan(campaign: Campaign, id: string): Ordered {
  const caravan = caravanById(campaign, id);
  if (!caravan || caravan.lost !== null) return refuse({ reason: "unknownCaravan" });
  if (caravan.level >= MAX_CARAVAN_LEVEL) return refuse({ reason: "topLevel" });
  if (isOnRoad(campaign, caravan)) return refuse({ reason: "travelling" });
  return paying(campaign, caravanUpgradePrice(caravan), (paid) => editCaravan(paid, id, { level: caravan.level + 1 }));
}

/** Rappelle un convoi parti vers sa destination : il fait demi-tour avec sa cargaison, puis se rend libre. */
export function recallConvoy(campaign: Campaign, routeId: string): Ordered {
  const route = routeOf(campaign, routeId);
  if (!route) return refuse({ reason: "unknownRoute" });
  if (route.stage === "inbound") return { ok: true, campaign: patchRoute(campaign, routeId, { then: "free" }) };
  if (route.stage !== "outbound") return { ok: true, campaign: patchRoute(freeConvoy(campaign, routeId), routeId, { waiting: "caravan" }) };
  const walked = Math.max(1, campaign.day - route.start);
  return { ok: true, campaign: patchRoute(campaign, routeId, { stage: "inbound", then: "free", start: campaign.day - Math.max(0, route.days - walked), arrives: campaign.day + walked }) };
}
const patchRoute = (campaign: Campaign, id: string, patch: Partial<CaravanRoute>): Campaign => ({ ...campaign, trade: { ...campaign.trade, routes: campaign.trade.routes.map((route) => (route.id === id ? { ...route, ...patch } : route)) } });
export const freeConvoy = (campaign: Campaign, routeId: string): Campaign => editFleet(campaign, (caravan) => (caravan.routeId === routeId ? { ...caravan, routeId: null } : caravan));

/** Un retour au dépôt : l'usure du chemin, puis la liberté pour celles qui n'ont qu'une livraison à faire. */
export function returnConvoy(campaign: Campaign, route: CaravanRoute, isReleased: boolean): Campaign {
  const wear = 2.4 * (1 + roadEffect(roadUnder(campaign, route.path)).wear / 200);
  return editFleet(campaign, (caravan) => (caravan.routeId !== route.id || caravan.lost !== null ? caravan
    : { ...caravan, trips: caravan.trips + 1, home: campaign.day, condition: Math.round(Math.max(5, caravan.condition - wear) * 10) / 10, routeId: isReleased || caravan.mode === "flexible" ? null : caravan.routeId }));
}
/** Une embuscade abîme les véhicules ; une caravane déjà épuisée n'y survit pas. */
export function harmConvoy(campaign: Campaign, routeId: string, share: number): { campaign: Campaign; lost: number } {
  let lost = 0;
  const next = editFleet(campaign, (caravan) => {
    if (caravan.routeId !== routeId || caravan.lost !== null) return caravan;
    const condition = Math.round(caravan.condition - share * 42);
    if (condition > 0) return { ...caravan, condition };
    lost++;
    return { ...caravan, condition: 0, lost: campaign.day, routeId: null };
  });
  return { campaign: next, lost };
}
/** Au dépôt, l'équipage soigne ses machines ; les pertes anciennes quittent le registre. */
export function restFleet(campaign: Campaign): Campaign {
  if (campaign.trade.fleet.caravans.length === 0) return campaign;
  const caravans = campaign.trade.fleet.caravans.filter(({ lost }) => lost === null || campaign.day - lost < MOURNED)
    .map((caravan) => (caravan.lost === null && caravan.routeId === null && caravan.condition < 100 ? { ...caravan, condition: Math.min(100, caravan.condition + 3) } : caravan));
  return { ...campaign, trade: { ...campaign.trade, fleet: { ...campaign.trade.fleet, caravans } } };
}

/** État affiché d'une caravane : lu dans son voyage, jamais enregistré. */
export function caravanStatus(campaign: Pick<Campaign, "trade" | "day">, caravan: Caravan): CaravanStatus {
  const { day } = campaign;
  if (caravan.lost !== null) return "destroyed";
  if (caravan.repairUntil !== null && caravan.repairUntil > day) return "repairing";
  const route = routeOf(campaign, caravan.routeId);
  if (!route) return caravan.home !== null && day - caravan.home < 2 ? "completed" : "available";
  if (route.stage === "outbound") return day === route.start ? "departing" : route.arrives - day <= 1 ? "unloading" : "travelling";
  if (route.stage === "inbound") return day === route.start && route.cargo ? "loading" : "returning";
  return route.waiting && route.waiting !== "caravan" && route.waiting !== "schedule" ? "disrupted" : caravan.home !== null && caravan.home === day ? "completed" : "preparing";
}
/** Jour où la caravane sera de nouveau au dépôt ; nul si elle y est. */
export function backOn(campaign: Fleeted, caravan: Caravan): number | null {
  const route = routeOf(campaign, caravan.routeId);
  return route?.stage === "outbound" ? route.arrives + route.days : route?.stage === "inbound" ? route.arrives : null;
}

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
export const isSoundFleet = (fleet: Fleet | undefined, routes: readonly { id: string }[]): boolean =>
  fleet !== undefined && isNumber(fleet.nextId) && Array.isArray(fleet.caravans) && new Set(fleet.caravans.map(({ id }) => id)).size === fleet.caravans.length &&
  fleet.caravans.every(({ transport, level, condition, routeId, trips }) => transport in CARAVAN_PRICE && [level, condition, trips].every(isNumber) && (routeId === null || routes.some(({ id }) => id === routeId)));
