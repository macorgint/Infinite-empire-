import type { Army, Campaign, KingdomId, Land, ProvinceId, Realm, TerrainType } from "@/core/types";
import { editArmy, report, withRealm } from "./edit";
import { areAtWar, armiesIn, armiesOf, commanderOf, holderOf, hopsIn, kingdomOf, landOf, linkBetween, menIn, sum, thisWeek } from "./query";
import { traitSum } from "./commanders";
import { hasPower, scienceOf } from "./science";
import { mayEnter } from "./treaties";
import { COMPANY, hungerOf, scaleTroops, speedOf } from "./units";

/** Effort pour traverser une province. */
const GROUND: Readonly<Partial<Record<TerrainType, number>>> = { fertile: 0.85, oasis: 0.85, goldenSand: 1, rockyDesert: 1.05, plateau: 1.15, dunes: 1.3, volcanic: 1.35, mountains: 1.6, canyon: 1.5 };
const BARRIER = 0.6;
const ROAD = 0.65;

/** Coût d'une étape, en semaines de marche à vitesse normale. */
export function stepCost(from: Land, to: Land): number {
  const link = linkBetween(from, to.id);
  if (!link) return Infinity;
  const ground = ((GROUND[from.terrain] ?? 1.1) + (GROUND[to.terrain] ?? 1.1)) / 2;
  return (ground + (link.barrier ? BARRIER : 0)) * (link.road ? ROAD : 1) * (1.1 - to.infrastructure / 500);
}

/** Allure d'une armée : les techniques de son royaume, puis le caractère de son chef. */
export const marchBoost = (campaign: Campaign, army: Pick<Army, "kingdomId" | "commanderId">): number => 1 + (scienceOf(campaign, army.kingdomId, "marchSpeed") + traitSum(commanderOf(campaign, army), "speed")) / 100;

export interface March {
  path: readonly ProvinceId[];
  weeks: number;
}

/** Chemin le plus rapide vers une province, sans violer de frontière. Nul s'il n'y en a pas. */
export function findRoute(realm: Realm, army: Pick<Army, "kingdomId" | "landId" | "troops">, target: ProvinceId, boost = 1): March | null {
  if (army.landId === target || !mayEnter(realm, army.kingdomId, target)) return null;
  const best = new Map<ProvinceId, { cost: number; from: ProvinceId | null }>([[army.landId, { cost: 0, from: null }]]);
  const open = new Set([army.landId]);
  while (open.size > 0) {
    let current: ProvinceId | null = null;
    for (const id of open) if (current === null || best.get(id)!.cost < best.get(current)!.cost) current = id;
    if (current === target) break;
    open.delete(current!);
    const land = landOf(realm, current!);
    // Une province ennemie arrête l'armée : on ne la traverse pas sans l'avoir prise.
    if (current !== army.landId && areAtWar(realm, army.kingdomId, holderOf(land))) continue;
    for (const { id } of land.links) {
      if (!mayEnter(realm, army.kingdomId, id)) continue;
      const cost = best.get(current!)!.cost + stepCost(land, landOf(realm, id));
      if (cost < (best.get(id)?.cost ?? Infinity)) {
        best.set(id, { cost, from: current });
        open.add(id);
      }
    }
  }
  const found = best.get(target);
  if (!found) return null;
  const path: ProvinceId[] = [];
  for (let step: ProvinceId | null = target; step && step !== army.landId; step = best.get(step)!.from) path.unshift(step);
  return { path, weeks: Math.max(1, Math.ceil(found.cost / (speedOf(army.troops) * boost) - 0.001)) };
}

/** Semaines avant l'arrivée d'une armée déjà en route. */
export function weeksToArrive(realm: Realm, army: Army, boost = 1): number {
  let from = landOf(realm, army.landId);
  let cost = -army.progress;
  for (const id of army.route) {
    const to = landOf(realm, id);
    cost += stepCost(from, to);
    from = to;
  }
  return army.route.length === 0 ? 0 : Math.max(1, Math.ceil(cost / (speedOf(army.troops) * boost) - 0.001));
}

export type MarchRefusal = { reason: "here" } | { reason: "border"; kingdomId: KingdomId } | { reason: "unreachable" } | { reason: "rallying"; weeks: number } | { reason: "notNeutral" };

/** Donne un ordre de marche. `seize` prendra une terre libre à l'arrivée. */
export function orderMarch(campaign: Campaign, armyId: string, target: ProvinceId, order: Army["order"] = null): { ok: true; campaign: Campaign } | { ok: false; refusal: MarchRefusal } {
  const { realm } = campaign;
  const army = realm.armies[armyId];
  if (!army) return { ok: false, refusal: { reason: "unreachable" } };
  const land = landOf(realm, target);
  const holder = holderOf(land);
  if (order === "seize" && (land.ownerId !== null || land.occupierId !== null)) return { ok: false, refusal: { reason: "notNeutral" } };
  if (army.landId === target) return order ? { ok: true, campaign: withRealm(campaign, editArmy(realm, armyId, { route: [], progress: 0, order })) } : { ok: false, refusal: { reason: "here" } };
  if (!mayEnter(realm, army.kingdomId, target)) return { ok: false, refusal: { reason: "border", kingdomId: holder! } };
  const week = thisWeek(campaign);
  if (week < army.rallyUntil && areAtWar(realm, army.kingdomId, holder)) return { ok: false, refusal: { reason: "rallying", weeks: army.rallyUntil - week } };
  const march = findRoute(realm, army, target, marchBoost(campaign, army));
  if (!march) return { ok: false, refusal: { reason: "unreachable" } };
  // Changer la fin du trajet garde l'avance déjà prise vers la première étape.
  const progress = army.route[0] === march.path[0] ? army.progress : 0;
  return { ok: true, campaign: withRealm(campaign, editArmy(realm, armyId, { route: march.path, progress, order })) };
}

export const halt = (campaign: Campaign, armyId: string): Campaign => withRealm(campaign, editArmy(campaign.realm, armyId, { route: [], progress: 0, order: null }));

const facesEnemy = (realm: Realm, army: Army) => armiesIn(realm, army.landId).some(({ kingdomId }) => areAtWar(realm, army.kingdomId, kingdomId));

/** Fait avancer toutes les armées. Rend aussi celles qui viennent d'entrer dans une province, et d'où elles viennent. */
export function marchArmies(campaign: Campaign): { campaign: Campaign; arrived: ReadonlyMap<string, ProvinceId> } {
  const week = thisWeek(campaign);
  const arrived = new Map<string, ProvinceId>();
  let { realm } = campaign;
  for (const { id } of Object.values(realm.armies)) {
    let army = realm.armies[id]!;
    if (army.route.length === 0 || facesEnemy(realm, army)) continue;
    let progress = army.progress + speedOf(army.troops) * marchBoost(campaign, army) * (army.supply < 25 ? 0.75 : 1);
    while (army.route.length > 0) {
      const [nextId, ...route] = army.route;
      const to = landOf(realm, nextId!);
      const cost = stepCost(landOf(realm, army.landId), to);
      if (!mayEnter(realm, army.kingdomId, nextId!)) {
        // La frontière s'est fermée en chemin : l'armée attend de nouveaux ordres.
        realm = editArmy(realm, id, { route: [], progress: 0, order: null });
        break;
      }
      if (progress < cost) {
        realm = editArmy(realm, id, { progress });
        break;
      }
      progress -= cost;
      arrived.set(id, army.landId);
      realm = editArmy(realm, id, { landId: nextId!, route, progress: route.length > 0 ? progress : 0 });
      army = realm.armies[id]!;
      const isHostile = facesEnemy(realm, army) || areAtWar(realm, army.kingdomId, holderOf(to));
      if (isHostile) {
        realm = editArmy(realm, id, { route: [], progress: 0 });
        break;
      }
      if (route.length === 0 && army.kingdomId === realm.playerId && !army.order) realm = report(realm, week, "armyArrived", "military", { landId: nextId!, detail: String(army.ordinal) });
    }
  }
  return { campaign: withRealm(campaign, realm), arrived };
}

/* ---------- Ravitaillement ---------- */

export interface SupplyFactor {
  id: "home" | "friendly" | "distance" | "ground" | "roads" | "siege" | "scouts" | "crowding" | "stores" | "commander" | "appetite" | "thrift" | "depots";
  points: number;
}

/** Ce qui remplit ou vide les chariots d'une armée cette semaine, avec chaque raison. */
export function supplyFactors(campaign: Campaign, army: Army): readonly SupplyFactor[] {
  const { realm } = campaign;
  const land = landOf(realm, army.landId);
  const holder = holderOf(land);
  const men = menIn(army.troops);
  const stocks = army.kingdomId === realm.playerId ? campaign.stocks.food : kingdomOf(realm, army.kingdomId).stocks.food;
  const isHome = holder === army.kingdomId;
  const isFriendly = !isHome && holder !== null && !areAtWar(realm, army.kingdomId, holder);
  const hops = hopsIn(realm, army.landId);
  const nearest = Math.min(...Object.values(realm.lands).filter((other) => holderOf(other) === army.kingdomId).map(({ id }) => hops.get(id) ?? 9), 9);
  const scouts = (army.troops.scouts ?? 0) / Math.max(1, men);
  const isBesieging = realm.sieges.some(({ landId, attackerId }) => landId === army.landId && attackerId === army.kingdomId);
  const commander = commanderOf(campaign, army);
  const factors: SupplyFactor[] = [
    { id: "home", points: isHome ? 25 : 0 },
    { id: "friendly", points: isFriendly ? 10 : 0 },
    { id: "distance", points: isHome ? 0 : -3 - nearest * 5 },
    { id: "ground", points: isHome ? 0 : Math.round((land.fertility + land.water - 60) / 14) },
    { id: "roads", points: isHome ? 0 : Math.round(land.infrastructure / 12) },
    { id: "siege", points: isBesieging ? -3 : 0 },
    { id: "crowding", points: isHome ? 0 : -Math.round(Math.max(0, men - 1500) / 400) },
    { id: "scouts", points: isHome ? 0 : Math.round(Math.min(0.25, scouts) * 24) },
    { id: "commander", points: isHome ? 0 : Math.round(((commander?.attributes.administration ?? 3) - 4) / 2 + traitSum(commander, "supply")) },
    // Les machines boivent plus que les hommes : une armée lourde pèse sur ses chariots.
    { id: "appetite", points: isHome ? 0 : -Math.round((hungerOf(army.troops) - 1) * 6) },
    { id: "thrift", points: isHome ? 0 : Math.round(scienceOf(campaign, army.kingdomId, "supplyThrift") / 8) },
    { id: "depots", points: !isHome && nearest <= 2 && hasPower(campaign, army.kingdomId, "supplyDepots") ? 5 : 0 },
    { id: "stores", points: stocks <= 0 ? -20 : 0 },
  ];
  return factors.filter(({ points }) => points !== 0);
}

export const supplyChange = (campaign: Campaign, army: Army): number => sum(supplyFactors(campaign, army).map(({ points }) => points));
/** En dessous, les hommes commencent à manquer de tout. */
export const HUNGER = 25;

/** Vivres, moral et métier : la vie d'une armée entre deux batailles. */
export function feedArmies(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let { realm } = campaign;
  for (const army of Object.values(realm.armies)) {
    const supply = Math.max(0, Math.min(100, army.supply + supplyChange(campaign, army)));
    const isHungry = supply < HUNGER;
    const isHome = holderOf(landOf(realm, army.landId)) === army.kingdomId;
    const rest = isHome ? 65 : 55;
    const morale = isHungry ? Math.max(10, army.morale - 6) : army.morale + Math.sign(rest - army.morale) * Math.min(3, Math.abs(rest - army.morale));
    // La faim fait déserter peu à peu ; elle ne détruit jamais une armée d'un coup.
    const troops = isHungry ? scaleTroops(army.troops, supply < 8 ? 0.94 : 0.97) : army.troops;
    if (isHungry && army.supply >= HUNGER && army.kingdomId === realm.playerId) realm = report(realm, week, "armyStarving", "military", { weight: 2, tone: "bad", landId: army.landId, detail: String(army.ordinal) });
    realm = menIn(troops) < COMPANY / 4
      ? editArmy(realm, army.id, { troops: {}, supply })
      : editArmy(realm, army.id, { supply, morale: Math.round(morale), troops, experience: Math.round((army.experience + (army.commanderId && isHome ? 0.3 : 0.1)) * 10) / 10 });
  }
  return withRealm(campaign, realm);
}

export const armyAt = (realm: Realm, landId: ProvinceId, kingdomId: KingdomId): Army | undefined => armiesOf(realm, kingdomId).find((army) => army.landId === landId);
