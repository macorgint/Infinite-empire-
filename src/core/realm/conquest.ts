import { record, withDynasty } from "@/core/dynasty/edit";
import { addDeeds, changeStanding } from "@/core/dynasty/standing";
import { spend } from "@/core/economy/inventory";
import type { Campaign, KingdomId, ProvinceId, Realm, ResourceAmounts, ResourceId } from "@/core/types";
import { earn } from "./accounts";
import { releaseOfficer, disbandArmy } from "./armies";
import { editKingdom, editLand, report, withRealm } from "./edit";
import { armiesOf, clamp, hopsIn, isPlayerSeat, kingdomOf, landOf, landsOf, nameOfKingdom, thisWeek, vassalsOf, activeTreaties } from "./query";
import { aggrieve, alarmNeighbours, remember } from "./relations";
import { endTreaty, settleRoutes } from "./treaties";

/** Comment une province a changé de mains : chaque voie a son prix. */
export type Acquisition = "annexed" | "seized" | "ceded" | "conquered" | "claimed" | "inherited" | "joined";

const WELCOME: Readonly<Record<Acquisition, { stability: number; integration: number; alarm: number; damage: number }>> = {
  annexed: { stability: 62, integration: 45, alarm: 2, damage: 0 },
  seized: { stability: 36, integration: 12, alarm: 7, damage: 10 },
  ceded: { stability: 44, integration: 18, alarm: 8, damage: 0 },
  conquered: { stability: 30, integration: 5, alarm: 13, damage: 0 },
  claimed: { stability: 48, integration: 28, alarm: 5, damage: 0 },
  inherited: { stability: 58, integration: 45, alarm: 3, damage: 0 },
  joined: { stability: 66, integration: 40, alarm: 1, damage: 0 },
};

/** Donne une province à un nouveau propriétaire. Seul endroit où la carte politique change. */
export function transferLand(campaign: Campaign, landId: ProvinceId, to: KingdomId | null, how: Acquisition): Campaign {
  const week = thisWeek(campaign);
  const land = landOf(campaign.realm, landId);
  const { playerId } = campaign.realm;
  const from = land.ownerId;
  // Memphis ne change jamais de mains : la partie peut mal tourner, elle ne peut pas finir.
  if (from === to || isPlayerSeat(campaign, landId)) return campaign;
  const { stability, integration, alarm, damage } = WELCOME[how];
  let next = land.governorId ? releaseOfficer(withRealm(campaign, editLand(campaign.realm, landId, { governorId: null })), land.governorId) : campaign;
  const isKin = to !== null && land.culture === kingdomOf(next.realm, to).culture;
  const isReturning = to !== null && land.formerOwnerId === to;
  let realm = editLand(next.realm, landId, {
    ownerId: to, occupierId: null, formerOwnerId: from, takenWeek: week, revoltSince: null, unrestSince: null, work: null, policy: "balanced", approach: "administration",
    stability: to === null ? 45 : clamp(stability + (isKin ? 10 : 0) + (isReturning ? 20 : 0), 10, 80), integration: to === null ? 0 : isReturning ? 70 : integration + (isKin ? 15 : 0),
    damage: clamp(land.damage + damage, 0, 80), garrison: Math.max(60, Math.round(land.garrison * 0.5)),
    // L'ancien maître n'oublie pas ce qu'il a perdu ; le nouveau n'a plus rien à réclamer.
    claims: [...new Set([...land.claims, ...(from && how !== "annexed" && how !== "inherited" ? [from] : [])])].filter((id) => id !== to),
  });
  realm = { ...realm, missions: realm.missions.filter((mission) => mission.landId !== landId), sieges: realm.sieges.filter((siege) => siege.landId !== landId) };
  next = withRealm(next, realm);
  if (to !== null) {
    realm = alarmNeighbours(next, to, landId, alarm);
    if (from) realm = remember(realm, to, from, "conquest", how === "ceded" ? -14 : how === "annexed" || how === "inherited" ? 0 : -22);
    if (from && (how === "conquered" || how === "claimed" || how === "seized")) realm = aggrieve(realm, to, from, "conquest", how === "claimed" ? 12 : 22, week);
    const ours = to === playerId || from === playerId;
    const kind = to === playerId ? (from ? "landTaken" : "landAnnexed") : from === playerId ? "landLost" : from ? "landTakenAbroad" : "landAnnexedAbroad";
    realm = report(realm, week, kind, "politics", { weight: ours ? 3 : 1, tone: to === playerId ? "good" : from === playerId ? "bad" : "plain", kingdoms: from ? [to, from] : [to], landId, detail: how });
    next = withRealm(next, realm);
  } else if (from === playerId) next = withRealm(next, report(next.realm, week, "landSeceded", "politics", { weight: 3, tone: "bad", kingdoms: [playerId], landId }));
  if (to === playerId) {
    const isPeaceful = how === "annexed" || how === "inherited" || how === "joined";
    const dynasty = addDeeds(changeStanding(next.dynasty, { prestige: isPeaceful ? 5 : 9, legitimacy: isPeaceful ? 1 : 0 }), isPeaceful ? { reform: 0.5 } : { conquest: 1 });
    next = withDynasty(next, record(dynasty, week, isPeaceful ? "landJoined" : "conquest", isPeaceful ? 2 : 3, [], `${land.name}|${from ? nameOfKingdom(next.realm, from) : ""}|${how}`));
  } else if (from === playerId) {
    next = withDynasty(next, record(changeStanding(next.dynasty, { prestige: -6, legitimacy: -4 }), week, "landLost", 3, [], `${land.name}|${to ? nameOfKingdom(next.realm, to) : ""}`));
  }
  return from ? settleFall(next, from) : next;
}

/** Un royaume sans terre s'éteint, ou déplace sa cour s'il lui reste des provinces. */
function settleFall(campaign: Campaign, id: KingdomId): Campaign {
  const { realm } = campaign;
  if (id === realm.playerId) return campaign;
  const week = thisWeek(campaign);
  const kingdom = kingdomOf(realm, id);
  const left = landsOf(realm, id);
  if (left.length > 0) {
    if (left.some((land) => land.id === kingdom.capitalId)) return campaign;
    const seat = [...left].sort((a, b) => b.development - a.development || b.population - a.population)[0]!;
    return withRealm(campaign, editKingdom(realm, id, { capitalId: seat.id, stability: clamp(kingdom.stability - 15, 5, 100) }));
  }
  let next = campaign;
  for (const { id: armyId } of armiesOf(realm, id)) next = disbandArmy(next, armyId);
  let after: Realm = editKingdom(next.realm, id, { fallenWeek: week, crisisUntil: null });
  for (const treaty of activeTreaties(after, id)) after = endTreaty(after, treaty, week, "expired");
  after = {
    ...after, offers: after.offers.filter(({ from }) => from !== id), recruits: after.recruits.filter(({ kingdomId }) => kingdomId !== id), missions: after.missions.filter(({ kingdomId }) => kingdomId !== id),
    lands: Object.fromEntries(Object.entries(after.lands).map(([landId, land]) => [landId, land.claims.includes(id) || land.occupierId === id ? { ...land, claims: land.claims.filter((other) => other !== id), occupierId: land.occupierId === id ? null : land.occupierId } : land])),
    wars: after.wars.map((war) => (war.end === null && (war.attackerId === id || war.defenderId === id) ? { ...war, end: week, outcome: war.outcome ?? [], victor: war.attackerId === id ? "defender" : "attacker" }
      : { ...war, attackers: war.attackers.filter((other) => other !== id || war.end !== null), defenders: war.defenders.filter((other) => other !== id || war.end !== null) })),
  };
  after = releaseOccupied(after);
  for (const vassal of vassalsOf(realm, id)) after = report(after, week, "vassalFreed", "politics", { kingdoms: [vassal, id] });
  return settleRoutes(withRealm(next, report(after, week, "kingdomFell", "politics", { weight: 3, kingdoms: [id] })));
}

/** Rend les provinces occupées dont la guerre est finie, et lève les sièges qui n'ont plus de raison. */
export function releaseOccupied(realm: Realm): Realm {
  const isHostile = (a: KingdomId, b: KingdomId) => realm.wars.some((war) => war.end === null && ((war.attackers.includes(a) && war.defenders.includes(b)) || (war.attackers.includes(b) && war.defenders.includes(a))));
  const lands = Object.fromEntries(Object.entries(realm.lands).map(([id, land]) => [id, land.occupierId && (!land.ownerId || !isHostile(land.occupierId, land.ownerId)) ? { ...land, occupierId: null } : land]));
  return { ...realm, lands, sieges: realm.sieges.filter(({ attackerId, defenderId, warId }) => isHostile(attackerId, defenderId) && realm.wars.some((war) => war.id === warId && war.end === null)) };
}

/** Plante la bannière de l'occupant : la province change de main jusqu'à la paix. */
export function occupy(campaign: Campaign, landId: ProvinceId, by: KingdomId, violence: number): Campaign {
  const { realm } = campaign;
  const land = landOf(realm, landId);
  const isLiberation = land.ownerId === by || (land.ownerId !== null && realm.wars.some((war) => war.end === null && [war.attackers, war.defenders].some((side) => side.includes(by) && side.includes(land.ownerId!))));
  return withRealm(campaign, editLand(realm, landId, {
    occupierId: isLiberation ? null : by, garrison: 60, work: null, damage: clamp(land.damage + violence, 0, 80), stability: clamp(land.stability - (isLiberation ? 0 : violence), 8, 100),
  }));
}

/** Part des réserves que l'ennemi emporte quand Memphis ouvre ses portes. */
const RANSOM = 0.3;
/** Semaines pendant lesquelles aucun ennemi ne revient assiéger une ville déjà rançonnée. */
export const RANSOM_PEACE = 16;

/** Memphis est tombée : elle paie une rançon et reste libre. C'est grave, et on s'en relève. */
export function ransomCapital(campaign: Campaign, by: KingdomId): Campaign {
  const week = thisWeek(campaign);
  const { stocks, realm, capital } = campaign;
  const taken = Object.fromEntries((["gold", "food", "stone", "crystals"] as const satisfies readonly ResourceId[]).map((id) => [id, Math.floor(stocks[id] * RANSOM)])) as ResourceAmounts;
  let next = earn(spend(campaign, taken, "realm"), by, taken);
  next = withRealm(next, report({ ...next.realm, cooldowns: { ...next.realm.cooldowns, ransom: week }, sieges: next.realm.sieges.filter(({ landId }) => landId !== capital.provinceId) }, week, "sacked", "military", { weight: 3, tone: "bad", kingdoms: [by], landId: capital.provinceId }));
  next = withRealm(next, editLand(next.realm, capital.provinceId, { garrison: 150, damage: clamp(landOf(realm, capital.provinceId).damage + 20, 0, 80) }));
  next = { ...next, economy: { ...next.economy, satisfaction: Math.max(20, next.economy.satisfaction - 12) } };
  return withDynasty(next, record(changeStanding(next.dynasty, { legitimacy: -10, prestige: -8, reputation: -6 }), week, "sacked", 3, [], nameOfKingdom(realm, by)));
}

export const isRansomed = ({ cooldowns }: Realm, week: number): boolean => cooldowns.ransom !== undefined && week - cooldowns.ransom < RANSOM_PEACE;

/* ---------- Ralliement pacifique ---------- */

export type AnnexRefusal =
  | { reason: "owned" | "far" | "busy" | "underway" | "contested" }
  | { reason: "resources"; missing: ResourceAmounts };

/** Missions menées de front. */
export const MISSION_SLOTS = 2;

export function annexTerms(campaign: Campaign, id: KingdomId, landId: ProvinceId): { cost: ResourceAmounts; weeks: number } {
  const { realm } = campaign;
  const land = landOf(realm, landId);
  const held = landsOf(realm, id).length;
  const diplomacy = id === realm.playerId ? (campaign.dynasty.characters[campaign.dynasty.regentId ?? campaign.dynasty.reigns.at(-1)!.rulerId]?.attributes.diplomacy ?? 5) : (kingdomOf(realm, id).ruler?.attributes.diplomacy ?? 5);
  // Plus un royaume est grand, plus il coûte cher de convaincre la terre suivante.
  const factor = (1 + (held - 1) * 0.12) * (1.15 - diplomacy * 0.03);
  return {
    cost: { gold: Math.round((60 + land.strategicValue * 1.3) * factor), influence: Math.round((8 + land.strategicValue / 9) * factor), food: Math.round(30 + land.population / 200) },
    weeks: 4 + Math.round(land.strategicValue / 25) + ((hopsIn(realm, kingdomOf(realm, id).capitalId).get(landId) ?? 1) > 3 ? 2 : 0),
  };
}

export function checkAnnex(campaign: Campaign, id: KingdomId, landId: ProvinceId): AnnexRefusal | null {
  const { realm } = campaign;
  const land = landOf(realm, landId);
  if (land.ownerId !== null) return { reason: "owned" };
  if (!land.links.some((link) => landOf(realm, link.id).ownerId === id)) return { reason: "far" };
  if (realm.missions.some((mission) => mission.landId === landId && mission.kingdomId === id)) return { reason: "underway" };
  if (realm.missions.some((mission) => mission.landId === landId)) return { reason: "contested" };
  if (realm.missions.filter(({ kingdomId }) => kingdomId === id).length >= MISSION_SLOTS) return { reason: "busy" };
  const { cost } = annexTerms(campaign, id, landId);
  const missing = Object.entries(cost).filter(([resource, amount]) => (id === realm.playerId ? campaign.stocks : kingdomOf(realm, id).stocks)[resource as ResourceId] < amount);
  return missing.length === 0 ? null : { reason: "resources", missing: Object.fromEntries(missing.map(([resource, amount]) => [resource, Math.ceil(amount - (id === realm.playerId ? campaign.stocks : kingdomOf(realm, id).stocks)[resource as ResourceId])])) };
}

/** Envoie des émissaires et des vivres : dans quelques semaines, la terre libre rejoindra le royaume. */
export function annex(campaign: Campaign, id: KingdomId, landId: ProvinceId): { ok: true; campaign: Campaign } | { ok: false; refusal: AnnexRefusal } {
  const refusal = checkAnnex(campaign, id, landId);
  if (refusal) return { ok: false, refusal };
  const week = thisWeek(campaign);
  const { cost, weeks } = annexTerms(campaign, id, landId);
  const paid = id === campaign.realm.playerId ? spend(campaign, cost, "realm") : earn(campaign, id, Object.fromEntries(Object.entries(cost).map(([resource, amount]) => [resource, -amount])));
  const { realm } = paid;
  return { ok: true, campaign: withRealm(paid, { ...realm, nextId: realm.nextId + 1, missions: [...realm.missions, { id: `mission-${realm.nextId}`, kingdomId: id, landId, start: week, until: week + weeks }] }) };
}

export function finishMissions(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let next = campaign;
  for (const mission of campaign.realm.missions) {
    const { ownerId, links } = landOf(next.realm, mission.landId);
    const isPossible = ownerId === null && links.some((link) => landOf(next.realm, link.id).ownerId === mission.kingdomId);
    if (isPossible && week < mission.until) continue;
    next = withRealm(next, { ...next.realm, missions: next.realm.missions.filter(({ id }) => id !== mission.id) });
    if (isPossible) next = transferLand(next, mission.landId, mission.kingdomId, "annexed");
  }
  return next;
}
