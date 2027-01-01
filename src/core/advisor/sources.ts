import { WORKS, administrativeCapacity, checkFounding, checkWorkOrder, citiesOf, memsesId } from "@/core/cities";
import { BUILDING_TYPES, checkConstruction, checkExpansion, checkUpgrade } from "@/core/capital";
import { weekOf } from "@/core/calendar";
import { checkDecree, listAlerts, quote, type Alert, type Remedy } from "@/core/economy";
import { listMatters, type DynastyMatter } from "@/core/dynasty";
import { greatHouses } from "@/core/families/houses";
import { listDevelopments, type AdvicePath, type Development } from "@/core/mentor/advice";
import { armiesOf, eligibleOfficers, foreignKingdoms, haveContact, isPlayerSeat, landsOf, listAdvice, menOf, nearKingdoms, openWars, scoreBetween, treatyBetween, type Advice, type AdviceTarget } from "@/core/realm";
import { availableTechs, daysToLearn, researchCandidates, teamSlots, technology } from "@/core/research";
import { legaciesOf } from "@/core/story/legacies";
import { diagnosePopulation } from "./diagnosis";
import { listLineageCounsel, type LineageCounselId } from "./lineage";
import { isForbidden, lawOf, openAffairs, planPlants, summatPlants } from "@/core/summat";
import type { AdvisorId, Boons, BuildingType, Campaign, CityId, CounselSeverity, ProvinceId, TechBranch, TechId, WeekPlan, WorkId } from "@/core/types";

/*
 * D'où viennent les conseils. Le jeu savait déjà repérer un manque, une menace, une affaire de famille ou une
 * occasion : ces listes restent les seules à en juger. Le Conseil les réunit, retire ce qui dit deux fois la même
 * chose et ce que le joueur ne peut pas faire, puis donne chaque sujet à un conseiller.
 */

export type StateMatterId = "plantStopped" | "techFocus" | "summatAffair" | "delegation" | "routeProposal" | "exportRisk" | "rivalFriends" | "hostileHouse" | "oldWound" | "peopleFalling" | "slowScience" | "weakBorder";
/** Ce qui retient le plus la recherche. */
export type ScienceBrake = "arrears" | "team" | "scholar" | "funding" | "observatory";
/** Besoin réel auquel une technique prête répondrait. */
export type TechNeed = "crystals" | "summ" | "food" | "water" | "housing" | "calm" | "gold" | "arms";

export type CounselSource =
  | { from: "alert"; alert: Alert }
  | { from: "realm"; advice: Advice }
  | { from: "dynasty"; matter: DynastyMatter }
  | { from: "growth"; development: Development }
  | { from: "lineage"; id: LineageCounselId; params: Readonly<Record<string, string | number>> }
  | { from: "state"; id: StateMatterId; params: Readonly<Record<string, string | number>> };

export type CounselPath =
  | AdvicePath | { to: "remedy"; remedy: Remedy } | { to: "target"; target: AdviceTarget } | { to: "dynasty"; tab: DynastyMatter["tab"] } | { to: "tech"; tech: TechId } | { to: "routes" } | { to: "council" } | { to: "market" } | { to: "armies" } | { to: "province"; id: ProvinceId } | { to: "covert" } | { to: "ages" } | { to: "person"; id: string };

export interface Counsel {
  key: string;
  signature: string;
  advisor: AdvisorId;
  severity: CounselSeverity;
  /** Rang dans sa gravité. */
  weight: number;
  source: CounselSource;
  path: CounselPath;
}

export const SEVERITIES: readonly CounselSeverity[] = ["urgent", "decision", "warning", "opportunity", "development"];

/* ---------- Ce qui est faisable ---------- */

/** Un ouvrage de plaine n'est pas un bâtiment de la capitale : il se juge ailleurs. */
const canRaise = (campaign: Campaign, type: BuildingType): boolean =>
  (BUILDING_TYPES as readonly string[]).includes(type) &&
  (checkConstruction(campaign, campaign.capital.provinceId, type) === null || campaign.capital.buildings.some((building) => building.type === type && checkUpgrade(campaign, building) === null));

/** Un remède n'est conseillé que si le joueur peut l'appliquer aujourd'hui. */
export function isFeasible(campaign: Campaign, plan: WeekPlan, remedy: Remedy): boolean {
  switch (remedy.kind) {
    case "build": return canRaise(campaign, remedy.type);
    case "decree": return checkDecree(campaign, remedy.id) === null;
    case "expand": return checkExpansion(campaign) === null;
    case "tax": return true;
    case "market": {
      if (remedy.good === null) return true;
      const { canBuy, canSell, buy } = quote(campaign, plan, remedy.good);
      return remedy.side === "sell" ? canSell > 0 : canBuy > 0 && campaign.stocks.gold >= buy;
    }
  }
}

/** Le bâtiment conseillé d'une ville, retiré du chemin s'il ne peut pas s'y élever. */
function withoutDeadEnd(campaign: Campaign, path: AdvicePath): AdvicePath {
  if (path.to !== "city" || !path.building) return path;
  const isOk = path.cityId === memsesId(campaign) ? canRaise(campaign, path.building as BuildingType) || canWork(campaign, path.cityId, path.building) : canWork(campaign, path.cityId, path.building);
  return isOk ? path : { to: "city", cityId: path.cityId, tab: path.tab };
}
/** Un ouvrage qui n'attend plus que sa case est possible ; tout autre refus ferme la porte. */
function canWork(campaign: Campaign, cityId: CityId, type: string): boolean {
  if (!isWorkId(type)) return false;
  const refusal = checkWorkOrder(campaign, cityId, type);
  return refusal === null || (refusal as { reason: string }).reason === "tileNeeded";
}

/* ---------- Techniques utiles ---------- */

const NEED_BOONS: Readonly<Record<TechNeed, readonly (keyof Boons)[]>> = {
  crystals: ["crystals", "crystalStorage"], summ: ["summYield"], food: ["food", "farming"], water: ["water", "waterEfficiency"], housing: ["housing"], calm: ["stability", "prosperity"], gold: ["gold", "trade", "tradeIncome"], arms: [],
};
const ARMS: readonly TechBranch[] = ["arms", "military", "armoured"];
const answers = (id: TechId, need: TechNeed): boolean => {
  const { branch, boons } = technology(id);
  return need === "arms" ? ARMS.includes(branch) : NEED_BOONS[need].some((boon) => (boons[boon] ?? 0) > 0);
};

function techFocus(campaign: Campaign, plan: WeekPlan): { tech: TechId; need: TechNeed } | null {
  const { research, realm, economy, capital } = campaign;
  const { playerId } = realm;
  const plants = planPlants(campaign);
  const isThreatened = openWars(realm, playerId).length > 0 || nearKingdoms(realm, playerId).some((id) => scoreBetween(campaign, playerId, id) <= -25);
  const needs: readonly (readonly [TechNeed, boolean])[] = [
    ["food", plan.flows.food.net < 0], ["water", plan.flows.water.net < 0], ["crystals", plants.some(({ status }) => status === "noCrystals")], ["summ", plants.some(({ status }) => status === "noSumm")],
    ["arms", isThreatened], ["gold", plan.flows.gold.net < 0], ["housing", capital.population > plan.population.capacity * 0.95], ["calm", economy.satisfaction < 45],
  ];
  const running = [research.current, ...research.queue].filter((id) => id !== null);
  const ready = availableTechs(campaign);
  for (const [need, isReal] of needs) {
    if (!isReal || running.some((id) => answers(id, need))) continue;
    const [tech] = ready.filter((id) => !running.includes(id) && answers(id, need)).toSorted((a, b) => technology(a).tier - technology(b).tier || a.localeCompare(b));
    if (tech) return { tech, need };
  }
  return null;
}

/* ---------- Réunion ---------- */

const ALERT_RANK = { critical: "urgent", warning: "warning", notice: "development" } as const;
const REALM_ADVISOR: Readonly<Record<Advice["id"], AdvisorId>> = {
  offers: "diplomatic", siegeHome: "military", enemyNear: "military", occupied: "military", hungryArmy: "military", noCommander: "military", weary: "royal", peacePossible: "diplomatic", undefended: "military", revolt: "royal", unrest: "royal",
  noGovernor: "royal", disloyalGovernor: "royal", overreach: "royal", factionCrisis: "royal", factionAngry: "royal", factionDemand: "royal", threat: "military", tradePossible: "diplomatic", pactPossible: "diplomatic", firstLand: "military",
  develop: "economic", neighbourCrisis: "diplomatic", vassalReady: "diplomatic",
};
const GROWTH_ADVISOR: Readonly<Record<Development["id"], AdvisorId>> = {
  foodDeficit: "economic", waterDeficit: "economic", goldDeficit: "economic", cityNeed: "economic", freePlots: "economic", peopleShort: "economic", research: "scientific", expandCapital: "economic", foundCity: "economic", explore: "scientific",
  firstRoute: "economic", firstContact: "diplomatic", treatyReady: "diplomatic", accordReady: "diplomatic", blocInvite: "diplomatic", spyCrisis: "diplomatic", summatPlant: "economic", heir: "royal", agents: "diplomatic",
};
const growthSeverity = ({ id }: Development): CounselSeverity =>
  id === "spyCrisis" ? "urgent" : id === "blocInvite" ? "decision" : id === "cityNeed" || id === "peopleShort" || id === "heir" || id.endsWith("Deficit") ? "warning" : id === "freePlots" || id === "explore" || id === "agents" ? "development" : "opportunity";

/** Tous les conseils que l'état de la partie justifie, du plus pressant au plus léger. */
export function listCounsel(campaign: Campaign, plan: WeekPlan): readonly Counsel[] {
  const { realm, industry, trade, families, day } = campaign;
  const { playerId } = realm;
  const found: Counsel[] = [];
  const add = (entry: Counsel) => { if (!found.some(({ key }) => key === entry.key)) found.push(entry); };

  const alerts = listAlerts(campaign, plan);
  for (const alert of alerts) {
    const remedy = alert.remedies.find((one) => isFeasible(campaign, plan, one));
    // Une réserve presque pleine n'est pas un sujet de Conseil : l'écran de l'économie le montre déjà.
    if (alert.id === "nearlyFull") continue;
    add({
      key: ["alert", alert.id, alert.resource].join("-"), signature: `${alert.severity}|${alert.weeks === null ? "" : Math.min(3, Math.floor(alert.weeks / 4))}`, advisor: alert.id === "unrest" ? "royal" : "economic",
      severity: ALERT_RANK[alert.severity], weight: alert.severity === "critical" ? 98 : 74, source: { from: "alert", alert }, path: remedy ? { to: "remedy", remedy } : { to: "economy" },
    });
  }
  const alerted = new Set(alerts.map(({ resource, id }) => (id === "running" || id === "shortage" || id === "arrears" || id === "deficit" ? resource : null)));

  for (const matter of listMatters(campaign)) {
    if (matter.kind === "decision" || matter.kind === "succession") continue;
    const isSmall = matter.kind === "improvement" || matter.kind === "suitors" || matter.kind === "vacant" || matter.kind === "single";
    // Une personne ne se garde pas entière dans l'historique : son nom suffit.
    const source = { from: "dynasty", matter: "who" in matter ? ({ ...matter, who: { id: matter.who.id, name: matter.who.name } } as DynastyMatter) : matter } as const;
    add({ key: `dynasty-${matter.kind}`, signature: `${matter.urgent}|${"who" in matter ? matter.who.id : ""}`, advisor: "royal", severity: matter.urgent ? "urgent" : matter.kind === "suitors" || matter.kind === "improvement" ? "decision" : isSmall ? "opportunity" : "warning", weight: matter.urgent ? 90 : isSmall ? 50 : 68, source, path: { to: "dynasty", tab: matter.tab } });
  }

  for (const advice of listAdvice(campaign)) {
    // Personne à nommer : le conseil attendrait un candidat qui n'existe pas.
    if (advice.id === "noCommander" && eligibleOfficers(campaign, "commander").length === 0) continue;
    if (advice.id === "noGovernor" && eligibleOfficers(campaign, "governor").length === 0) continue;
    const severity = advice.id === "offers" || advice.id === "factionDemand" ? "decision" : advice.urgency === 3 ? "urgent" : advice.topic === "opportunity" ? "opportunity" : advice.urgency === 2 ? "warning" : "development";
    add({
      key: ["realm", advice.id, advice.kingdomId, advice.landId, advice.factionId, advice.armyId].join("-"), signature: `${advice.urgency}`, advisor: REALM_ADVISOR[advice.id], severity, weight: advice.urgency * 30 + (advice.topic === "military" ? 6 : 0),
      source: { from: "realm", advice }, path: { to: "target", target: advice.target },
    });
  }

  const isTold = (kind: DynastyMatter["kind"]) => found.some(({ source }) => source.from === "dynasty" && source.matter.kind === kind);
  const isAdvised = (id: Advice["id"]) => found.some(({ source }) => source.from === "realm" && source.advice.id === id);
  for (const development of listDevelopments(campaign, plan)) {
    const { id, weight, key, path, params } = development;
    if ((id === "foodDeficit" && alerted.has("food")) || (id === "waterDeficit" && alerted.has("water")) || (id === "goldDeficit" && alerted.has("gold"))) continue;
    if (id === "heir" && isTold("noHeir")) continue;
    if (id === "treatyReady" && isAdvised("tradePossible")) continue;
    if (id === "foundCity" && !canFound(campaign)) continue;
    // L'absence d'héritier est normale au premier jour d'un jeune règne.
    const severity = id === "heir" && weekOf(day) < 60 ? "development" : growthSeverity(development);
    add({ key: `growth-${key}`, signature: `${severity}|${params.warning ?? params.group ?? params.kingdomId ?? ""}`, advisor: GROWTH_ADVISOR[id], severity, weight, source: { from: "growth", development }, path: withoutDeadEnd(campaign, path) });
  }

  const state = (id: StateMatterId, advisor: AdvisorId, severity: CounselSeverity, weight: number, path: CounselPath, params: Record<string, string | number>, key: string = id, signature = "") => add({ key: `state-${key}`, signature, advisor, severity, weight, source: { from: "state", id, params }, path });
  const stopped = planPlants(campaign).find(({ status }) => status === "noSumm" || status === "noCrystals" || status === "full" || status === "noWorkers");
  if (stopped) state("plantStopped", "economic", "warning", 72, { to: "summat" }, { work: stopped.work.type, status: stopped.status }, "plantStopped", stopped.status);
  const focus = techFocus(campaign, plan);
  if (focus) state("techFocus", "scientific", "opportunity", campaign.research.current === null ? 82 : 56, { to: "tech", tech: focus.tech }, focus, "techFocus", `${focus.tech}`);
  for (const affair of openAffairs(campaign)) state("summatAffair", "economic", "decision", 80, { to: "summat" }, { affair: affair.kind }, affair.id);
  for (const { id, merchant, kingdomId, until } of industry.delegations) if (until > day) state("delegation", "economic", "opportunity", 52, { to: "summat" }, { merchant, kingdomId }, id);
  for (const { id, kingdomId, until } of trade.proposals) if (until > day) state("routeProposal", "economic", "opportunity", 51, { to: "routes" }, { kingdomId }, id);
  // Une contrebande visible chez un royaume qui interdit le Summat finit en incident.
  const leaked = industry.history.slice(-9).reduce((sum, week) => sum + week.leaked, 0);
  const strict = leaked > 1 && summatPlants(campaign).length > 0 ? foreignKingdoms(realm).filter(({ id }) => haveContact(realm, playerId, id) && isForbidden(lawOf(campaign, id))).toSorted((a, b) => (campaign.covert.suspicion[b.id] ?? 0) - (campaign.covert.suspicion[a.id] ?? 0) || a.id.localeCompare(b.id))[0] : undefined;
  if (strict && industry.networks !== "crackdown") state("exportRisk", "diplomatic", "warning", 60, { to: "summat" }, { kingdomId: strict.id }, "exportRisk", strict.id);
  // Avant une guerre : qui viendrait au secours du royaume avec lequel on est brouillé ?
  const rival = nearKingdoms(realm, playerId).filter((id) => scoreBetween(campaign, playerId, id) <= -25).toSorted((a, b) => scoreBetween(campaign, playerId, a) - scoreBetween(campaign, playerId, b))[0];
  const friend = rival && foreignKingdoms(realm).find(({ id }) => id !== rival && treatyBetween(realm, rival, id, "alliance", "defensivePact"));
  if (rival && friend) state("rivalFriends", "diplomatic", "warning", 58, { to: "kingdom", id: rival }, { kingdomId: rival, friendId: friend.id }, "rivalFriends", `${rival}|${friend.id}`);
  const [angry] = greatHouses(families).filter(({ stance }) => stance <= -35).toSorted((a, b) => a.stance - b.stance || a.id.localeCompare(b.id));
  if (angry) state("hostileHouse", "royal", "warning", 62, { to: "dynasty", tab: "houses" }, { house: angry.name }, `hostileHouse-${angry.id}`, angry.stance <= -60 ? "open" : "");
  // Une décision passée pèse encore sur une province ou sur une cour.
  for (const { kind, cast, id } of legaciesOf(campaign)) {
    if (kind === "frontierWound" && cast.landId && realm.lands[cast.landId]!.ownerId === playerId && !isPlayerSeat(campaign, cast.landId)) state("oldWound", "royal", "warning", 57, { to: "target", target: { kind: "land", id: cast.landId } }, { legacy: kind, landId: cast.landId }, id);
    if (kind === "namedRival" && cast.kingdomId && realm.kingdoms[cast.kingdomId]!.fallenWeek === null) state("oldWound", "diplomatic", "warning", 55, { to: "kingdom", id: cast.kingdomId }, { legacy: kind, kingdomId: cast.kingdomId }, id);
  }
  // Une ville qui se vide : la première cause et le premier remède viennent du même diagnostic que son écran.
  for (const cityId of [memsesId(campaign), ...citiesOf(campaign, playerId).map(({ id }) => id)]) {
    const found = diagnosePopulation(campaign, plan, cityId);
    if (found?.id === "falling" && found.amount >= 5 && found.cures[0]) state("peopleFalling", "economic", "warning", 76, reachable(campaign, found.cures[0].path), { cityId, amount: Math.round(found.amount), cause: found.causes[0]?.kind === "factor" ? found.causes[0].id : "" }, `peopleFalling-${cityId}`);
  }
  const brake = scienceBrake(campaign);
  if (brake) state("slowScience", "scientific", brake.brake === "arrears" ? "warning" : "opportunity", 57, brake.path, { brake: brake.brake, tech: campaign.research.current!, days: daysToLearn(campaign, campaign.research.current!) }, "slowScience", brake.brake);
  const gap = weakBorder(campaign);
  if (gap && !isAdvised("undefended")) state("weakBorder", "military", "warning", 64, { to: "province", id: gap.landId }, gap, `weakBorder-${gap.landId}`, gap.kingdomId);
  for (const { id, params, key, signature, advisor, severity, weight, path } of listLineageCounsel(campaign)) add({ key, signature, advisor, severity, weight, path, source: { from: "lineage", id, params } });
  return found.toSorted((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || b.weight - a.weight || a.key.localeCompare(b.key));
}

const reachable = (campaign: Campaign, path: CounselPath): CounselPath => (path.to === "city" ? withoutDeadEnd(campaign, path) : path);

/** Recherche en cours qui traîne : le premier frein que le joueur peut lever, du plus lourd au plus léger. */
const SLOW_DAYS = 45;
function scienceBrake(campaign: Campaign): { brake: ScienceBrake; path: CounselPath } | null {
  const { research, dynasty, economy } = campaign;
  if (research.current === null || daysToLearn(campaign, research.current) < SLOW_DAYS) return null;
  if (economy.streaks.gold > 0) return { brake: "arrears", path: { to: "economy" } };
  if (research.team.length < teamSlots(campaign) && researchCandidates(campaign).length > 0) return { brake: "team", path: { to: "technology" } };
  if (dynasty.court.scholar === null) return { brake: "scholar", path: { to: "dynasty", tab: "court" } };
  if (research.funding === "lean") return { brake: "funding", path: { to: "technology" } };
  return canRaise(campaign, "observatory") ? { brake: "observatory", path: { to: "city", cityId: memsesId(campaign), tab: "build", building: "observatory" } } : null;
}

/** Province de frontière sans armée à portée, face au voisin le plus hostile. */
function weakBorder(campaign: Campaign): { landId: ProvinceId; kingdomId: string } | null {
  const { realm } = campaign;
  const { playerId } = realm;
  const guarded = new Set(armiesOf(realm, playerId).map(({ landId }) => landId));
  const open = landsOf(realm, playerId).filter((land) => !guarded.has(land.id) && !land.links.some(({ id }) => guarded.has(id)));
  const gaps = open.flatMap((land) => land.links.flatMap(({ id }) => {
    const foe = realm.lands[id]!.ownerId;
    if (foe === null || foe === playerId || treatyBetween(realm, playerId, foe, "nonAggression", "alliance", "vassalage", "truce") || menOf(realm, foe) < 300) return [];
    const score = scoreBetween(campaign, playerId, foe);
    return score <= -25 ? [{ landId: land.id, kingdomId: foe, score }] : [];
  }));
  const [worst] = gaps.toSorted((a, b) => a.score - b.score || a.landId.localeCompare(b.landId));
  return worst ? { landId: worst.landId, kingdomId: worst.kingdomId } : null;
}

/** Une ville de plus n'est conseillée que s'il existe une province capable de l'accueillir. */
function canFound(campaign: Campaign): boolean {
  const { realm, atlas } = campaign;
  if (citiesOf(campaign, realm.playerId).length >= administrativeCapacity(campaign)) return false;
  const own = new Set(landsOf(realm, realm.playerId).map(({ id }) => id));
  return atlas.provinces.some((id, tile) => id !== null && own.has(id) && checkFounding(campaign, realm.playerId, tile) === null);
}

const WORK_IDS: ReadonlySet<string> = new Set(WORKS.map(({ id }) => id));
const isWorkId = (id: string): id is WorkId => WORK_IDS.has(id);
