import type { Campaign, FactionId, KingdomId, NewsItem, ProvinceId } from "@/core/types";
import { checkAnnex } from "./conquest";
import { FACTION_IDS } from "./state";
import { UNREST, governorLoyalty, reachCap } from "./governance";
import { judgePeace } from "./peace";
import { armiesOf, borderLands, enemiesOf, foreignKingdoms, hopsIn, isPlayerSeat, landsOf, menIn, menOf, nearKingdoms, openWars, siegeAt, thisWeek, treatyBetween, vassalsOf } from "./query";
import { scoreBetween } from "./relations";
import { HUNGER } from "./movement";
import { judgeTreaty } from "./diplomacy";
import { strengthOf } from "./combat";
import { WARNING_BELOW } from "./factions";
import { wearinessOf } from "./weariness";

export type AdviceTopic = "economy" | "politics" | "diplomacy" | "military" | "opportunity";
/** Où le joueur peut agir. */
export type AdviceTarget = { kind: "land"; id: ProvinceId } | { kind: "kingdom"; id: KingdomId } | { kind: "army"; id: string } | { kind: "view"; view: "military" | "war" | "government" | "diplomacy" };
export type AdviceId =
  | "offers" | "siegeHome" | "enemyNear" | "occupied" | "hungryArmy" | "noCommander" | "weary" | "peacePossible" | "undefended"
  | "revolt" | "unrest" | "noGovernor" | "disloyalGovernor" | "overreach" | "factionCrisis" | "factionAngry" | "factionDemand"
  | "threat" | "tradePossible" | "pactPossible" | "firstLand" | "develop" | "neighbourCrisis" | "vassalReady";

export interface Advice {
  id: AdviceId;
  topic: AdviceTopic;
  /** 3 : tout de suite ; 1 : une idée. */
  urgency: 1 | 2 | 3;
  target: AdviceTarget;
  kingdomId?: KingdomId;
  landId?: ProvinceId;
  factionId?: FactionId;
  armyId?: string;
  count?: number;
}

/** Conseils tirés de l'état réel du royaume, du plus pressant au plus léger. */
export function listAdvice(campaign: Campaign): readonly Advice[] {
  const { realm, stocks } = campaign;
  const { playerId } = realm;
  const week = thisWeek(campaign);
  const lands = landsOf(realm, playerId);
  const outer = lands.filter(({ id }) => !isPlayerSeat(campaign, id));
  const wars = openWars(realm, playerId);
  const armies = armiesOf(realm, playerId);
  const advice: Advice[] = [];
  const add = (entry: Advice) => advice.push(entry);
  if (realm.offers.length > 0) add({ id: "offers", topic: "diplomacy", urgency: realm.offers.some(({ until }) => until - week <= 2) ? 3 : 2, target: { kind: "view", view: "diplomacy" }, count: realm.offers.length });
  for (const land of lands) {
    if (siegeAt(realm, land.id)) add({ id: "siegeHome", topic: "military", urgency: 3, target: { kind: "view", view: "war" }, landId: land.id });
    if (land.occupierId) add({ id: "occupied", topic: "military", urgency: 3, target: { kind: "land", id: land.id }, landId: land.id, kingdomId: land.occupierId });
    if (land.revoltSince !== null) add({ id: "revolt", topic: "politics", urgency: 3, target: { kind: "land", id: land.id }, landId: land.id });
    else if (land.stability < UNREST + 6 && !isPlayerSeat(campaign, land.id)) add({ id: "unrest", topic: "politics", urgency: 2, target: { kind: "land", id: land.id }, landId: land.id });
  }
  const foes = new Set(enemiesOf(realm, playerId));
  const near = new Set(lands.flatMap(({ id, links }) => [id, ...links.map((link) => link.id)]));
  const intruder = Object.values(realm.armies).find(({ kingdomId, landId }) => foes.has(kingdomId) && near.has(landId));
  if (intruder) add({ id: "enemyNear", topic: "military", urgency: 3, target: { kind: "land", id: intruder.landId }, landId: intruder.landId, kingdomId: intruder.kingdomId });
  for (const army of armies) {
    if (army.supply < HUNGER + 10) add({ id: "hungryArmy", topic: "military", urgency: 3, target: { kind: "army", id: army.id }, armyId: army.id, landId: army.landId });
    else if (!army.commanderId && menIn(army.troops) >= 300) add({ id: "noCommander", topic: "military", urgency: wars.length > 0 ? 2 : 1, target: { kind: "army", id: army.id }, armyId: army.id });
  }
  const weary = wearinessOf(realm, playerId);
  if (weary > 35) add({ id: "weary", topic: "politics", urgency: weary > 55 ? 3 : 2, target: { kind: "view", view: "war" }, count: weary });
  for (const war of wars) {
    const foe = war.attackerId === playerId ? war.defenderId : war.defenderId === playerId ? war.attackerId : null;
    if (foe && judgePeace(campaign, war, foe, [{ kind: "white" }]).accepts) add({ id: "peacePossible", topic: "opportunity", urgency: 2, target: { kind: "view", view: "war" }, kingdomId: foe });
  }
  if (outer.length > 0 && menOf(realm, playerId) < 200) add({ id: "undefended", topic: "military", urgency: 2, target: { kind: "view", view: "military" } });
  for (const id of FACTION_IDS) {
    const { crisisSince, satisfaction, demand } = realm.factions[id];
    if (crisisSince !== null) add({ id: "factionCrisis", topic: "politics", urgency: 3, target: { kind: "view", view: "government" }, factionId: id });
    else if (satisfaction < WARNING_BELOW + 4) add({ id: "factionAngry", topic: "politics", urgency: 2, target: { kind: "view", view: "government" }, factionId: id });
    else if (demand) add({ id: "factionDemand", topic: "politics", urgency: demand.until - week <= 3 ? 2 : 1, target: { kind: "view", view: "government" }, factionId: id });
  }
  const traitor = outer.find((land) => (governorLoyalty(campaign, land) ?? 100) < 38);
  if (traitor) add({ id: "disloyalGovernor", topic: "politics", urgency: 2, target: { kind: "land", id: traitor.id }, landId: traitor.id });
  const headless = outer.filter(({ governorId }) => governorId === null);
  if (headless.length > 0) add({ id: "noGovernor", topic: "politics", urgency: 1, target: { kind: "land", id: headless[0]!.id }, landId: headless[0]!.id, count: headless.length });
  if (lands.length > reachCap(campaign, playerId)) add({ id: "overreach", topic: "politics", urgency: 2, target: { kind: "view", view: "government" }, count: lands.length - reachCap(campaign, playerId) });
  const own = Math.max(1, strengthOf(campaign, playerId));
  const danger = nearKingdoms(realm, playerId).find((id) => !foes.has(id) && scoreBetween(campaign, playerId, id) < -20 && strengthOf(campaign, id) > own * 1.2 && !treatyBetween(realm, playerId, id, "truce", "nonAggression"));
  if (danger && outer.length > 0) add({ id: "threat", topic: "diplomacy", urgency: 2, target: { kind: "kingdom", id: danger }, kingdomId: danger });
  const hops = hopsIn(realm, campaign.capital.provinceId);
  const around = foreignKingdoms(realm).filter(({ id, capitalId }) => (hops.get(capitalId) ?? 9) <= 6 && !foes.has(id));
  const partner = around.find(({ id }) => !treatyBetween(realm, playerId, id, "trade") && judgeTreaty(campaign, playerId, id, "trade").total > 4);
  if (partner && stocks.influence >= 10) add({ id: "tradePossible", topic: "opportunity", urgency: 1, target: { kind: "kingdom", id: partner.id }, kingdomId: partner.id });
  const friend = around.find(({ id }) => !treatyBetween(realm, playerId, id, "alliance", "defensivePact", "vassalage") && judgeTreaty(campaign, playerId, id, "defensivePact").total > 4);
  if (friend && stocks.influence >= 18) add({ id: "pactPossible", topic: "opportunity", urgency: 1, target: { kind: "kingdom", id: friend.id }, kingdomId: friend.id });
  const crisis = around.find(({ crisisUntil }) => crisisUntil !== null);
  if (crisis) add({ id: "neighbourCrisis", topic: "opportunity", urgency: 1, target: { kind: "kingdom", id: crisis.id }, kingdomId: crisis.id });
  const free = borderLands(realm, playerId).filter((land) => land.ownerId === null && checkAnnex(campaign, playerId, land.id) === null).sort((a, b) => b.strategicValue - a.strategicValue)[0];
  if (free && lands.length <= reachCap(campaign, playerId) - 1) add({ id: "firstLand", topic: "opportunity", urgency: 1, target: { kind: "land", id: free.id }, landId: free.id });
  const loyal = vassalsOf(realm, playerId).find((id) => scoreBetween(campaign, playerId, id) >= 45);
  if (loyal) add({ id: "vassalReady", topic: "opportunity", urgency: 1, target: { kind: "kingdom", id: loyal }, kingdomId: loyal });
  const poor = outer.find(({ development, work, stability, integration }) => development < 2 && !work && stability > 45 && integration > 30);
  if (poor && stocks.gold > 500) add({ id: "develop", topic: "economy", urgency: 1, target: { kind: "land", id: poor.id }, landId: poor.id });
  return advice.sort((a, b) => b.urgency - a.urgency);
}

/** Nouvelles récentes qui méritent d'être relues, des plus marquantes aux plus légères. */
export function recentNews({ realm, day }: Campaign, weeks: number, limit: number): readonly NewsItem[] {
  const week = thisWeek({ realm, day } as Campaign);
  const recent = realm.news.filter((item) => week - item.week < weeks);
  const kept = new Set([...recent].sort((a, b) => b.weight - a.weight || b.week - a.week).slice(0, limit));
  return recent.filter((item) => kept.has(item)).reverse();
}
