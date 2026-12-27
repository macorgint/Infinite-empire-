import { rulesOf } from "@/core/difficulty";
import { reportCapital } from "@/core/capital/effects";
import { record, withDynasty } from "@/core/dynasty/edit";
import { governorOf, reignOf } from "@/core/dynasty/query";
import { changeOpinion, loyaltyOf, settledOpinion } from "@/core/dynasty/relationships";
import type { Campaign, CharacterId, DevelopmentLevel, IntegrationApproach, KingdomId, Land, LandWorkId, ProvinceId, ProvincePolicy, ResourceAmounts } from "@/core/types";
import { canPay, missingOf, pay } from "./accounts";
import { POST_COST, eligibleOfficers, releaseOfficer, type PostRefusal } from "./armies";
import { fight, forceOf, retreat } from "./combat";
import { transferLand } from "./conquest";
import { editLand, report, setCooldown, withRealm } from "./edit";
import { GOVERNMENTS } from "./governments";
import { POLICIES, approachOf, garrisonTarget, governorEffect } from "./lands";
import { armiesIn, clamp, distanceToSeat, isPlayerSeat, isStanding, kingdomOf, landOf, landsOf, siegeAt, sum, thisWeek, populationOfLand } from "./query";
import { wearinessOf } from "./weariness";

/* ---------- Gouverneurs, politiques, approches ---------- */

export function appointGovernor(campaign: Campaign, landId: ProvinceId, id: CharacterId): { ok: true; campaign: Campaign } | { ok: false; refusal: PostRefusal } {
  const { realm } = campaign;
  const land = landOf(realm, landId);
  if (land.ownerId !== realm.playerId || isPlayerSeat(campaign, landId) || !eligibleOfficers(campaign, "governor").some((person) => person.id === id)) return { ok: false, refusal: { reason: "unavailable" } };
  const missing = missingOf(campaign, realm.playerId, POST_COST);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const week = thisWeek(campaign);
  let next = pay(campaign, realm.playerId, POST_COST);
  next = withRealm(next, report(editLand(next.realm, landId, { governorId: id }), week, "governorNamed", "politics", { landId, detail: next.dynasty.characters[id]!.name }));
  if (land.governorId) next = releaseOfficer(next, land.governorId);
  const { dynasty } = next;
  return { ok: true, campaign: withDynasty(next, record(changeOpinion({ ...dynasty, candidates: dynasty.candidates.filter((other) => other !== id) }, id, 12), week, "governor", 1, [id], land.name)) };
}

/** Un rappel blesse, surtout quand la personne se croyait chez elle. */
export function recallGovernor(campaign: Campaign, landId: ProvinceId): Campaign {
  const { realm, dynasty } = campaign;
  const { governorId } = landOf(realm, landId);
  if (!governorId) return campaign;
  return releaseOfficer(withDynasty(withRealm(campaign, editLand(realm, landId, { governorId: null })), changeOpinion(dynasty, governorId, -18)), governorId);
}

/** Semaines avant de pouvoir changer de nouveau la politique d'une province. */
export const POLICY_COOLDOWN = 6;

export const policyWait = (campaign: Campaign, landId: ProvinceId): number => Math.max(0, (campaign.realm.cooldowns[`policy:${landId}`] ?? -99) + POLICY_COOLDOWN - thisWeek(campaign));

export function setPolicy(campaign: Campaign, landId: ProvinceId, policy: ProvincePolicy): Campaign {
  const { realm } = campaign;
  const land = landOf(realm, landId);
  if (land.ownerId !== realm.playerId || land.policy === policy || policyWait(campaign, landId) > 0) return campaign;
  return withRealm(campaign, setCooldown(editLand(realm, landId, { policy }), `policy:${landId}`, thisWeek(campaign)));
}

/** Change la façon de tenir une terre conquise. Accorder l'autonomie apaise tout de suite. */
export function setApproach(campaign: Campaign, landId: ProvinceId, approach: IntegrationApproach): Campaign {
  const { realm } = campaign;
  const land = landOf(realm, landId);
  if (land.ownerId !== realm.playerId || land.approach === approach || land.integration >= 100) return campaign;
  const stability = clamp(land.stability + (approach === "autonomy" ? 12 : land.approach === "autonomy" ? -12 : 0), 0, 100);
  return withRealm(campaign, editLand(realm, landId, { approach, stability, ...(approach === "autonomy" ? { revoltSince: null, unrestSince: null } : {}) }));
}

export const RELIEF: ResourceAmounts = { gold: 70, food: 80 };
const RELIEF_COOLDOWN = 9;
export const reliefWait = (campaign: Campaign, landId: ProvinceId): number => Math.max(0, (campaign.realm.cooldowns[`relief:${landId}`] ?? -99) + RELIEF_COOLDOWN - thisWeek(campaign));

/** Des vivres et de l'argent pour une province qui gronde. */
export function sendRelief(campaign: Campaign, landId: ProvinceId): Campaign {
  const { realm } = campaign;
  const land = landOf(realm, landId);
  if (land.ownerId !== realm.playerId || reliefWait(campaign, landId) > 0 || !canPay(campaign, realm.playerId, RELIEF)) return campaign;
  const paid = pay(campaign, realm.playerId, RELIEF);
  const stability = clamp(land.stability + 14, 0, 100);
  return withRealm(paid, setCooldown(editLand(paid.realm, landId, { stability, revoltSince: stability >= 30 ? null : land.revoltSince }), `relief:${landId}`, thisWeek(campaign)));
}

/* ---------- Travaux de province ---------- */

export type WorkRefusal = { reason: "busy" | "max" | "notYours" | "unrest" } | { reason: "resources"; missing: ResourceAmounts };

export function workTerms(campaign: Campaign, land: Land, id: LandWorkId): { cost: ResourceAmounts; weeks: number } {
  const speed = 1 - (governorEffect(campaign, land)?.works ?? 0) / 100;
  const { development, fort, infrastructure } = land;
  switch (id) {
    case "develop":
      return { cost: { gold: Math.round(130 * 1.55 ** development), stone: Math.round(80 * 1.5 ** development) }, weeks: Math.max(2, Math.round((6 + development * 3) * speed)) };
    case "roads":
      return { cost: { gold: 60 + Math.round(infrastructure), stone: 90 + Math.round(infrastructure * 1.2) }, weeks: Math.max(2, Math.round(5 * speed)) };
    case "fortify":
      return { cost: { gold: 90 + fort * 70, stone: 140 + fort * 110 }, weeks: Math.max(2, Math.round((6 + fort * 2) * speed)) };
  }
}

export function checkWork(campaign: Campaign, by: KingdomId, landId: ProvinceId, id: LandWorkId): WorkRefusal | null {
  const land = landOf(campaign.realm, landId);
  if (land.ownerId !== by || land.occupierId || isPlayerSeat(campaign, landId)) return { reason: "notYours" };
  if (land.work) return { reason: "busy" };
  if (land.revoltSince !== null || siegeAt(campaign.realm, landId)) return { reason: "unrest" };
  if ((id === "develop" && land.development >= 5) || (id === "roads" && land.infrastructure >= 95) || (id === "fortify" && land.fort >= 5)) return { reason: "max" };
  const missing = missingOf(campaign, by, workTerms(campaign, land, id).cost);
  return missing && { reason: "resources", missing };
}

export function orderWork(campaign: Campaign, by: KingdomId, landId: ProvinceId, id: LandWorkId): { ok: true; campaign: Campaign } | { ok: false; refusal: WorkRefusal } {
  const refusal = checkWork(campaign, by, landId, id);
  if (refusal) return { ok: false, refusal };
  const week = thisWeek(campaign);
  const { cost, weeks } = workTerms(campaign, landOf(campaign.realm, landId), id);
  const paid = pay(campaign, by, cost);
  return { ok: true, campaign: withRealm(paid, editLand(paid.realm, landId, { work: { id, start: week, until: week + weeks } })) };
}

/* ---------- Une semaine dans les provinces ---------- */

export interface StabilityFactor {
  id: "base" | "government" | "policy" | "approach" | "governor" | "troops" | "strangers" | "culture" | "oldLoyalty" | "weariness" | "damage" | "distance" | "overreach" | "legitimacy" | "crisis" | "infrastructure";
  points: number;
}

/** Provinces qu'un royaume administre sans peine. Au-delà, tout se relâche un peu. */
export function reachCap(campaign: Campaign, id: KingdomId): number {
  const { realm, dynasty, capital } = campaign;
  if (id === realm.playerId) return 4 + Math.floor(governorOf(dynasty).attributes.administration / 3) + Math.floor(reportCapital(capital).administration / 15) + Math.floor(landsOf(realm, id).filter(({ governorId }) => governorId).length / 2);
  return 5 + Math.floor((kingdomOf(realm, id).ruler?.attributes.administration ?? 4) / 2);
}

/** Pourquoi une province est calme ou inquiète. Memphis a ses propres comptes. */
export function stabilityFactors(campaign: Campaign, land: Land): readonly StabilityFactor[] {
  const { realm, dynasty } = campaign;
  const { ownerId } = land;
  if (!ownerId) return [{ id: "base", points: 50 }];
  const kingdom = kingdomOf(realm, ownerId);
  const isPlayer = ownerId === realm.playerId;
  const men = sum(armiesIn(realm, land.id).filter(({ kingdomId }) => kingdomId === ownerId).map(({ troops }) => sum(Object.values(troops))));
  const former = land.formerOwnerId && land.integration < 100 ? kingdomOf(realm, land.formerOwnerId) : null;
  const factionCrisis = isPlayer ? (["nobility", "people"] as const).filter((id) => realm.factions[id].crisisSince !== null).length * -6 : 0;
  const all: StabilityFactor[] = [
    { id: "base", points: 58 },
    { id: "government", points: isPlayer ? 0 : GOVERNMENTS[kingdom.government].stability + Math.round((kingdom.stability - 60) * 0.2) },
    { id: "policy", points: POLICIES[land.policy].stability },
    { id: "approach", points: approachOf(land).stability },
    { id: "governor", points: governorEffect(campaign, land)?.stability ?? 0 },
    { id: "troops", points: Math.min(land.integration < 100 ? 16 : 6, Math.round(men / 60)) },
    { id: "strangers", points: Math.round((land.integration - 100) * 0.26) },
    { id: "culture", points: land.culture !== null && land.integration < 100 ? (land.culture === kingdom.culture ? 6 : -6) : 0 },
    { id: "oldLoyalty", points: former && isStanding(former) && former.id !== ownerId ? -5 : 0 },
    { id: "weariness", points: Math.round(wearinessOf(realm, ownerId) * -0.18) },
    { id: "damage", points: Math.round(land.damage * -0.2) },
    { id: "distance", points: -Math.max(0, distanceToSeat(realm, land, ownerId) - 2) * 2 },
    { id: "overreach", points: -Math.max(0, landsOf(realm, ownerId).length - reachCap(campaign, ownerId)) * 3 },
    { id: "legitimacy", points: isPlayer ? Math.round((reignOf(dynasty).legitimacy - 50) * 0.16) : 0 },
    { id: "crisis", points: factionCrisis + (kingdom.crisisUntil !== null ? -8 : 0) },
    { id: "infrastructure", points: Math.round((land.infrastructure - 30) / 14) },
  ];
  return all.filter(({ points }) => points !== 0);
}

export const stabilityTarget = (campaign: Campaign, land: Land): number => clamp(sum(stabilityFactors(campaign, land).map(({ points }) => points)), 0, 100);

/** Intégration gagnée par semaine. */
export function integrationPace(campaign: Campaign, land: Land): number {
  if (!land.ownerId || land.occupierId || land.revoltSince !== null) return 0;
  const isKin = land.culture === null || land.culture === kingdomOf(campaign.realm, land.ownerId).culture;
  const pace = 0.7 + approachOf(land).integration + POLICIES[land.policy].integration + (governorEffect(campaign, land)?.integration ?? 0) + (isKin ? 0.4 : 0) - (land.stability < 35 ? 0.8 : 0);
  return Math.max(0, Math.round(pace * 100) / 100);
}

export const UNREST = 24;
/** Semaines d'agitation avant la révolte, puis de révolte avant la sécession. */
export const UNREST_WEEKS = 6;
export const REVOLT_WEEKS = 9;

/** Hommes en armes dans une province révoltée. */
export const rebelsIn = (campaign: Campaign, land: Land): number => Math.round(160 + Math.sqrt(populationOfLand(campaign, land)) * 1.6);

const SETTLED: readonly number[] = [0.03, 0.2, 0.36, 0.6, 0.8, 1];

/** Fait passer la semaine de toutes les provinces : humeur, intégration, réparations, travaux et révoltes. */
export function advanceLands(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let next = campaign;
  const { repair } = rulesOf(campaign).recovery;
  const lands = { ...campaign.realm.lands };
  for (const land of Object.values(campaign.realm.lands)) {
    const effects = approachOf(land);
    const target = garrisonTarget(campaign, land);
    const isBesieged = siegeAt(campaign.realm, land.id) !== undefined;
    const goal = stabilityTarget(campaign, land);
    const step = clamp((goal - land.stability) * 0.16, -4, 3);
    const recovery = 1 + (effects.recovery + POLICIES[land.policy].recovery) / 100;
    const comfort = land.capacity * SETTLED[land.development]!;
    const grown = land.population + (isPlayerSeat(campaign, land.id) || land.damage > 25 ? 0 : clamp((comfort - land.population) * 0.004, -land.population * 0.002, land.population * 0.012));
    let edited: Land = {
      ...land,
      stability: Math.round((land.stability + step) * 10) / 10,
      integration: land.ownerId ? Math.min(100, Math.round((land.integration + (land.integration < 100 ? integrationPace(campaign, land) : 0)) * 100) / 100) : 0,
      damage: isBesieged || land.occupierId ? land.damage : Math.max(0, Math.round((land.damage - 1.1 * recovery * repair) * 10) / 10),
      infrastructure: clamp(Math.round((land.infrastructure + (land.ownerId && !land.occupierId ? 0.04 * land.development : 0) - (land.damage > 40 ? 0.3 : 0)) * 100) / 100, 0, 100),
      garrison: isBesieged || land.occupierId ? land.garrison : Math.round(land.garrison + clamp(target - land.garrison, -20, 14 + target * 0.02)),
      population: Math.round(grown),
    };
    if (land.work && week >= land.work.until) edited = completeWork(edited, land.work.id);
    lands[land.id] = edited;
  }
  next = withRealm(next, { ...next.realm, lands });
  for (const land of Object.values(campaign.realm.lands)) {
    const { ownerId, work } = land;
    if (ownerId === null || isPlayerSeat(campaign, land.id)) continue;
    const isOurs = ownerId === next.realm.playerId;
    if (work && week >= work.until && isOurs) next = withRealm(next, report(next.realm, week, "workDone", "economy", { tone: "good", landId: land.id, detail: work.id }));
    if (isOurs && land.integration < 100 && landOf(next.realm, land.id).integration >= 100) next = withRealm(next, report(next.realm, week, "landIntegrated", "politics", { weight: 2, tone: "good", landId: land.id }));
    next = watchUnrest(next, land.id);
  }
  return next;
}

function completeWork(land: Land, id: LandWorkId): Land {
  const done = { ...land, work: null };
  if (id === "develop") return { ...done, development: Math.min(5, land.development + 1) as DevelopmentLevel, stability: clamp(land.stability + 4, 0, 100) };
  if (id === "roads") return { ...done, infrastructure: clamp(land.infrastructure + 18, 0, 100) };
  return { ...done, fort: Math.min(5, land.fort + 1) };
}

/** Une révolte se voit venir : agitation, puis soulèvement, puis sécession. À chaque étape, on peut encore agir. */
function watchUnrest(campaign: Campaign, landId: ProvinceId): Campaign {
  const week = thisWeek(campaign);
  let { realm } = campaign;
  const land = landOf(realm, landId);
  if (land.occupierId || !land.ownerId) return campaign;
  const isOurs = land.ownerId === realm.playerId;
  const tell = (kind: "unrest" | "revolt" | "revoltCrushed", weight: 1 | 2 | 3, tone: "good" | "bad") =>
    (realm = isOurs || kind === "revolt" ? report(realm, week, kind, "politics", { weight: isOurs ? weight : 1, tone: isOurs ? tone : "plain", kingdoms: [land.ownerId!], landId }) : realm);
  if (land.revoltSince !== null) {
    const loyal = armiesIn(realm, landId).filter(({ kingdomId, route }) => kingdomId === land.ownerId && route.length === 0);
    if (loyal.length > 0) {
      const result = fight(campaign, { kind: "revolt", landId, warId: null, attacker: forceOf(campaign, land.ownerId, loyal), defender: forceOf(campaign, null, [], rebelsIn(campaign, land)) });
      ({ realm } = result.campaign);
      if (result.battle.winner === "defender") return loyal.reduce((next, { id }) => retreat(next, id), withRealm(result.campaign, realm));
      realm = editLand(realm, landId, { revoltSince: null, unrestSince: null, stability: 34, damage: clamp(land.damage + 8, 0, 80) });
      tell("revoltCrushed", 2, "good");
      return withRealm(result.campaign, realm);
    }
    if (land.stability >= 38) {
      realm = editLand(realm, landId, { revoltSince: null, unrestSince: null });
      return withRealm(campaign, realm);
    }
    if (week - land.revoltSince < REVOLT_WEEKS) return campaign;
    const former = land.formerOwnerId ? kingdomOf(realm, land.formerOwnerId) : null;
    const heir = former && isStanding(former) && former.id !== land.ownerId && land.links.some(({ id }) => landOf(realm, id).ownerId === former.id) ? former.id : null;
    return transferLand(campaign, landId, landsOf(realm, land.ownerId).length > 1 || isOurs ? heir : land.ownerId, "joined");
  }
  if (land.stability >= UNREST) return land.unrestSince === null || land.stability < UNREST + 6 ? campaign : withRealm(campaign, editLand(realm, landId, { unrestSince: null }));
  if (land.unrestSince === null) {
    realm = editLand(realm, landId, { unrestSince: week });
    tell("unrest", 2, "bad");
    return withRealm(campaign, realm);
  }
  // Une terre pleinement intégrée gronde, mais ne quitte pas le royaume.
  if (week - land.unrestSince < UNREST_WEEKS || land.integration >= 100 || kingdomOf(realm, land.ownerId).capitalId === landId) return campaign;
  realm = editLand(realm, landId, { revoltSince: week });
  tell("revolt", 3, "bad");
  let next = withRealm(campaign, realm);
  if (isOurs) next = withDynasty(next, record(next.dynasty, week, "revolt", 2, [], land.name));
  return next;
}

/** Libère les postes que la mort, le trône ou la cour ont pris. */
export function settlePosts(campaign: Campaign): Campaign {
  const { dynasty, realm } = campaign;
  const busy = new Set<string>([reignOf(dynasty).rulerId, ...(dynasty.regentId ? [dynasty.regentId] : []), ...Object.entries(dynasty.court).flatMap(([role, id]) => (id && role !== "commander" ? [id] : []))]);
  const isFree = (id: CharacterId | null) => id !== null && dynasty.characters[id]?.deathWeek === null && !busy.has(id);
  const lands = Object.values(realm.lands).filter(({ governorId }) => governorId !== null && (!isFree(governorId) || dynasty.court.commander === governorId));
  const armies = Object.values(realm.armies).filter(({ kingdomId, commanderId }) => kingdomId === realm.playerId && commanderId !== null && !isFree(commanderId));
  if (lands.length + armies.length === 0) return campaign;
  let next = realm;
  for (const { id } of lands) next = editLand(next, id, { governorId: null });
  for (const army of armies) next = { ...next, armies: { ...next.armies, [army.id]: { ...army, commanderId: null } } };
  return withRealm(campaign, next);
}

/** Loin du palais aussi, les avis reviennent peu à peu vers leurs raisons durables ; l'ambition, elle, grandit avec le pouvoir. */
export function driftServants(campaign: Campaign): Campaign {
  let { dynasty } = campaign;
  for (const { governorId, development, policy } of landsOf(campaign.realm, campaign.realm.playerId)) {
    const person = governorId ? dynasty.characters[governorId] : undefined;
    if (!person) continue;
    const pride = person.traits.includes("ambitious") || person.attributes.administration >= 8 ? -2 - development : 1;
    dynasty = changeOpinion(dynasty, person.id, clamp(settledOpinion(dynasty, person) + pride * 3 + (policy === "autonomy" ? 6 : 0) - person.opinion, -4, 4));
  }
  return withDynasty(campaign, dynasty);
}

export const governorLoyalty = (campaign: Campaign, land: Land): number | null => (land.governorId ? loyaltyOf(campaign.dynasty, campaign.dynasty.characters[land.governorId]!) : null);
