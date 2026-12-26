import { houseServants, isHouseMember, isTravelling } from "@/core/empire/duties";
import { eligibleCourtiers } from "@/core/dynasty/court";
import { record, withDynasty } from "@/core/dynasty/edit";
import type { Army, BattleApproach, Campaign, Character, CharacterId, KingdomId, ProvinceId, Realm, ResourceAmounts, TechId, Troops, UnitId } from "@/core/types";
import { techForUnit } from "@/core/research/technologies";
import { missingOf, pay } from "./accounts";
import { editArmy, editKingdom, editRealm, removeArmy, report, takeRealmId, withRealm } from "./edit";
import { GOVERNMENTS } from "./governments";
import { facilitiesOf } from "./lands";
import { areAtWar, armiesIn, armiesOf, clamp, kingdomOf, landOf, menIn, siegeAt, thisWeek, unitsOf } from "./query";
import { hasPower, masters } from "./science";
import { COMPANY, UNIT_IDS, addTroops, takeTroops, unitDefinition } from "./units";

/* ---------- Lever des troupes ---------- */

export type RecruitRefusal =
  | { reason: "requirement"; type: "training" | "workshop" | "palace"; level: number }
  | { reason: "technology"; id: TechId }
  | { reason: "manpower"; available: number }
  | { reason: "resources"; missing: ResourceAmounts }
  | { reason: "queue" }
  | { reason: "land" };

/** Levées menées de front : deux, et une de plus par niveau d'instruction. */
export const recruitSlots = (campaign: Campaign, id: KingdomId): number => 2 + facilitiesOf(campaign, id).training;

export function recruitCost(campaign: Campaign, id: KingdomId, unit: UnitId, men: number): ResourceAmounts {
  const discount = id === campaign.realm.playerId ? 1 - (campaign.capital.boons.recruitCost ?? 0) / 100 : 1 + GOVERNMENTS[kingdomOf(campaign.realm, id).government].recruitment / 100;
  return Object.fromEntries(Object.entries(unitDefinition(unit).cost).map(([resource, amount]) => [resource, Math.ceil((amount * men * discount) / COMPANY)]));
}

/** Une province lève des hommes quand elle est calme, intégrée et libre d'ennemis. */
export function canMuster(campaign: Campaign, id: KingdomId, landId: ProvinceId): boolean {
  const { realm } = campaign;
  const { ownerId, occupierId, revoltSince, integration, development } = landOf(realm, landId);
  return ownerId === id && !occupierId && revoltSince === null && integration >= 50 && development >= 1 && !siegeAt(realm, landId);
}

export function checkRecruit(campaign: Campaign, id: KingdomId, landId: ProvinceId, unit: UnitId, men: number): RecruitRefusal | null {
  const { realm } = campaign;
  const facilities = facilitiesOf(campaign, id);
  const lacking = unitDefinition(unit).requires.find(({ type, level }) => facilities[type] < level);
  const tech = techForUnit(unit);
  if (tech && !masters(campaign, id, tech)) return { reason: "technology", id: tech };
  if (lacking) return { reason: "requirement", ...lacking };
  if (!canMuster(campaign, id, landId)) return { reason: "land" };
  if (realm.recruits.filter(({ kingdomId }) => kingdomId === id).length >= recruitSlots(campaign, id)) return { reason: "queue" };
  const { manpower } = kingdomOf(realm, id);
  if (manpower < men) return { reason: "manpower", available: Math.floor(manpower) };
  const missing = missingOf(campaign, id, recruitCost(campaign, id, unit, men));
  return missing && { reason: "resources", missing };
}

/** Semaines d'instruction : une doctrine modulaire en fait gagner une. */
export const recruitWeeks = (campaign: Campaign, id: KingdomId, unit: UnitId): number => Math.max(1, unitDefinition(unit).weeks - (hasPower(campaign, id, "quickMuster") ? 1 : 0));

export type RecruitResult = { ok: true; campaign: Campaign } | { ok: false; refusal: RecruitRefusal };

export function recruit(campaign: Campaign, id: KingdomId, landId: ProvinceId, unit: UnitId, men: number): RecruitResult {
  const refusal = men > 0 ? checkRecruit(campaign, id, landId, unit, men) : { reason: "land" as const };
  if (refusal) return { ok: false, refusal };
  const week = thisWeek(campaign);
  const paid = pay(campaign, id, recruitCost(campaign, id, unit, men));
  const [orderId, counted] = takeRealmId(paid.realm, "levy");
  const realm = editKingdom(counted, id, { manpower: kingdomOf(counted, id).manpower - men });
  return { ok: true, campaign: editRealm(paid, { ...realm, recruits: [...realm.recruits, { id: orderId, kingdomId: id, landId, unit, men, start: week, until: week + recruitWeeks(campaign, id, unit) }] }) };
}

/** Rappelle une levée : les hommes rentrent chez eux, la moitié du prix est perdue. */
export function cancelRecruit(campaign: Campaign, orderId: string): Campaign {
  const { realm } = campaign;
  const order = realm.recruits.find(({ id }) => id === orderId);
  if (!order) return campaign;
  const next = editKingdom({ ...realm, recruits: realm.recruits.filter((other) => other !== order) }, order.kingdomId, { manpower: kingdomOf(realm, order.kingdomId).manpower + order.men });
  const back = Object.fromEntries(Object.entries(recruitCost(campaign, order.kingdomId, order.unit, order.men)).map(([id, amount]) => [id, -Math.floor(amount / 2)]));
  return pay(withRealm(campaign, next), order.kingdomId, back);
}

/** Les recrues prêtes rejoignent l'armée au repos dans leur province, ou en forment une nouvelle. */
export function finishRecruits(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let { realm } = campaign;
  for (const order of realm.recruits.filter(({ until }) => until <= week)) {
    realm = { ...realm, recruits: realm.recruits.filter(({ id }) => id !== order.id) };
    const { ownerId, occupierId } = landOf(realm, order.landId);
    const landId = ownerId === order.kingdomId && !occupierId ? order.landId : kingdomOf(realm, order.kingdomId).capitalId;
    const capacity = unitDefinition(order.unit).capacity;
    const host = armiesIn(realm, landId).find(({ kingdomId, route, troops }) => kingdomId === order.kingdomId && route.length === 0 && (troops[order.unit] ?? 0) + order.men <= capacity);
    const morale = 60 + (order.kingdomId === realm.playerId ? 0 : GOVERNMENTS[kingdomOf(realm, order.kingdomId).government].morale);
    if (host) realm = editArmy(realm, host.id, { troops: addTroops(host.troops, { [order.unit]: order.men }), ...blend(host, order.men, morale) });
    else [, realm] = formArmy(realm, order.kingdomId, landId, { [order.unit]: order.men }, { morale });
    if (order.kingdomId === realm.playerId) realm = report(realm, week, "troopsReady", "military", { tone: "good", landId, detail: `${order.unit}|${order.men}` });
  }
  return withRealm(campaign, realm);
}

/** Des recrues neuves diluent l'expérience et le moral des anciens. */
function blend({ troops, morale, experience }: Army, men: number, theirs: number, veterans = 0): Pick<Army, "morale" | "experience"> {
  const own = menIn(troops);
  return { morale: Math.round((morale * own + theirs * men) / (own + men)), experience: Math.round(((experience * own + veterans * men) / (own + men)) * 10) / 10 };
}

export function formArmy(realm: Realm, kingdomId: KingdomId, landId: ProvinceId, troops: Troops, patch: Partial<Army> = {}): [Army, Realm] {
  const [id, counted] = takeRealmId(realm, "army");
  const ordinal = kingdomOf(counted, kingdomId).armiesRaised + 1;
  const army: Army = { id, kingdomId, ordinal, commanderId: null, landId, troops, morale: 60, supply: 100, experience: 0, route: [], progress: 0, rallyUntil: 0, order: null, name: null, approach: "balanced", ...patch };
  const next = editKingdom(counted, kingdomId, { armiesRaised: ordinal });
  return [army, { ...next, armies: { ...next.armies, [id]: army } }];
}

/* ---------- Commander ---------- */

/** Charge qu'une personne exerce déjà hors de la cour. */
export function postOf(realm: Realm, id: CharacterId): { kind: "governor"; landId: ProvinceId } | { kind: "commander"; armyId: string } | null {
  const land = Object.values(realm.lands).find(({ governorId }) => governorId === id);
  if (land) return { kind: "governor", landId: land.id };
  const army = armiesOf(realm, realm.playerId).find(({ commanderId }) => commanderId === id);
  return army ? { kind: "commander", armyId: army.id } : null;
}

/** Qui peut mener une armée ou gouverner une province : candidats, famille, et le commandant de la cour pour les armées. */
export function eligibleOfficers(campaign: Campaign, post: "governor" | "commander"): readonly Character[] {
  const { dynasty, realm } = campaign;
  const marshal = post === "commander" && dynasty.court.commander ? dynasty.characters[dynasty.court.commander] : undefined;
  const people = [...(marshal ? [marshal] : []), ...eligibleCourtiers(dynasty, thisWeek(campaign), houseServants(campaign))].filter(({ id }) => !postOf(realm, id) && !isTravelling(campaign, id));
  const key = post === "governor" ? "administration" : "military";
  return people.sort((a, b) => b.attributes[key] - a.attributes[key]);
}

export const POST_COST: ResourceAmounts = { influence: 6 };

/** Libère une personne de son poste ; sans autre lien avec la cour, elle redevient candidate. */
export function releaseOfficer(campaign: Campaign, id: CharacterId): Campaign {
  const { dynasty } = campaign;
  const person = dynasty.characters[id];
  if (!person || person.deathWeek !== null || person.royal || person.spouse || Object.values(dynasty.court).includes(id) || dynasty.candidates.includes(id) || isHouseMember(campaign, id)) return campaign;
  return withDynasty(campaign, { ...dynasty, candidates: [...dynasty.candidates, id] });
}

export type PostRefusal = { reason: "unavailable" } | { reason: "resources"; missing: ResourceAmounts };

export function assignCommander(campaign: Campaign, armyId: string, id: CharacterId | null): { ok: true; campaign: Campaign } | { ok: false; refusal: PostRefusal } {
  const { realm, dynasty } = campaign;
  const army = realm.armies[armyId];
  if (!army || army.kingdomId !== realm.playerId) return { ok: false, refusal: { reason: "unavailable" } };
  if (id === null) return { ok: true, campaign: army.commanderId ? releaseOfficer(withRealm(campaign, editArmy(realm, armyId, { commanderId: null })), army.commanderId) : campaign };
  if (!eligibleOfficers(campaign, "commander").some((person) => person.id === id)) return { ok: false, refusal: { reason: "unavailable" } };
  const missing = missingOf(campaign, realm.playerId, POST_COST);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  let next = pay(campaign, realm.playerId, POST_COST);
  next = withRealm(next, editArmy(next.realm, armyId, { commanderId: id }));
  if (army.commanderId) next = releaseOfficer(next, army.commanderId);
  const { dynasty: court } = next;
  const freed = { ...court, candidates: court.candidates.filter((other) => other !== id) };
  return { ok: true, campaign: withDynasty(next, dynasty.court.commander === id ? freed : record(freed, thisWeek(campaign), "commander", 1, [id], String(army.ordinal))) };
}

/* ---------- Organiser ---------- */

/** Une armée ne se divise pas face à l'ennemi. */
const isIdle = (realm: Realm, { landId, kingdomId }: Army) => !armiesIn(realm, landId).some((other) => areAtWar(realm, kingdomId, other.kingdomId));

/** Réunit deux armées qui campent au même endroit. */
export function mergeArmies(campaign: Campaign, intoId: string, fromId: string): Campaign {
  const { realm } = campaign;
  const [into, from] = [realm.armies[intoId], realm.armies[fromId]];
  if (!into || !from || into === from || into.kingdomId !== from.kingdomId || into.landId !== from.landId) return campaign;
  const men = menIn(from.troops);
  const total = menIn(into.troops) + men;
  let next = editArmy(realm, intoId, {
    troops: addTroops(into.troops, from.troops), ...blend(into, men, from.morale, from.experience), supply: Math.round((into.supply * (total - men) + from.supply * men) / total),
    commanderId: into.commanderId ?? from.commanderId, rallyUntil: Math.max(into.rallyUntil, from.rallyUntil),
  });
  next = removeArmy(next, fromId);
  const merged = withRealm(campaign, next);
  return into.commanderId && from.commanderId && from.kingdomId === realm.playerId ? releaseOfficer(merged, from.commanderId) : merged;
}

/** Détache une partie d'une armée. Refuse une moitié vide. */
export function splitArmy(campaign: Campaign, armyId: string, detached: Troops): Campaign {
  const { realm } = campaign;
  const army = realm.armies[armyId];
  if (!army || !isIdle(realm, army)) return campaign;
  const part = Object.fromEntries(unitsOf(detached).map(([id, men]) => [id, Math.min(men, army.troops[id] ?? 0)])) as Troops;
  const rest = takeTroops(army.troops, part);
  if (menIn(part) < COMPANY / 2 || menIn(rest) < COMPANY / 2) return campaign;
  const { morale, supply, experience, rallyUntil, approach } = army;
  const [, next] = formArmy(editArmy(realm, armyId, { troops: rest }), army.kingdomId, army.landId, part, { morale, supply, experience, rallyUntil, approach });
  return withRealm(campaign, next);
}

export const halfOf = (troops: Troops): Troops => Object.fromEntries(UNIT_IDS.map((id) => [id, Math.floor((troops[id] ?? 0) / 2)] as const).filter(([, men]) => men > 0));

const NAME_LENGTH = 32;
/** Donne un nom à une armée ; un nom vide lui rend son rang. */
export function renameArmy(campaign: Campaign, armyId: string, name: string): Campaign {
  const clean = name.replace(/\s+/g, " ").trim().slice(0, NAME_LENGTH);
  return withRealm(campaign, editArmy(campaign.realm, armyId, { name: clean === "" ? null : clean }));
}
export const setBattleApproach = (campaign: Campaign, armyId: string, approach: BattleApproach): Campaign => withRealm(campaign, editArmy(campaign.realm, armyId, { approach }));

/** Licencie une partie d'une armée. Il en reste toujours une demi-compagnie : pour tout renvoyer, on dissout. */
export function disbandUnits(campaign: Campaign, armyId: string, leaving: Troops): Campaign {
  const { realm } = campaign;
  const army = realm.armies[armyId];
  if (!army || !isIdle(realm, army)) return campaign;
  const part = Object.fromEntries(unitsOf(leaving).map(([id, men]) => [id, Math.min(men, army.troops[id] ?? 0)])) as Troops;
  const rest = takeTroops(army.troops, part);
  if (menIn(part) === 0 || menIn(rest) < COMPANY / 2) return campaign;
  const isHome = landOf(realm, army.landId).ownerId === army.kingdomId;
  return withRealm(campaign, editKingdom(editArmy(realm, armyId, { troops: rest }), army.kingdomId, { manpower: Math.round(kingdomOf(realm, army.kingdomId).manpower + menIn(part) * (isHome ? 0.8 : 0.3)) }));
}

/** Renvoie les hommes chez eux : ils redeviennent disponibles, sauf loin de la patrie. */
export function disbandArmy(campaign: Campaign, armyId: string): Campaign {
  const { realm } = campaign;
  const army = realm.armies[armyId];
  if (!army) return campaign;
  const isHome = landOf(realm, army.landId).ownerId === army.kingdomId;
  const kingdom = kingdomOf(realm, army.kingdomId);
  const next = editKingdom(removeArmy(realm, armyId), army.kingdomId, { manpower: Math.round(kingdom.manpower + menIn(army.troops) * (isHome ? 0.8 : 0.3)) });
  const freed = withRealm(campaign, next);
  return army.commanderId && army.kingdomId === realm.playerId ? releaseOfficer(freed, army.commanderId) : freed;
}

export const changeMorale = (realm: Realm, id: KingdomId, change: number): Realm =>
  armiesOf(realm, id).reduce((next, army) => editArmy(next, army.id, { morale: clamp(army.morale + change, 5, 100) }), realm);
