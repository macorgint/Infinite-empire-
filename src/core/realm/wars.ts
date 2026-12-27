import { reignOf } from "@/core/dynasty/query";
import { record, withDynasty } from "@/core/dynasty/edit";
import { addDeeds, changeStanding } from "@/core/dynasty/standing";
import type { Campaign, ChronicleSubject, KingdomId, Land, ProvinceId, Realm, ResourceAmounts, Treaty, War, WarObjective, WarToll } from "@/core/types";
import { missingOf, pay } from "./accounts";
import { editRealm, editWar, report, takeRealmId, withRealm } from "./edit";
import { TEMPERS } from "./governments";
import {
  alliesOf, areAtWar, clamp, kingdomOf, landOf, landsOf, nameOfKingdom, openWars, overlordOf, sideOf, sum, thisWeek, treatyBetween,
} from "./query";
import { aggrieve, grievancesAgainst, remember, scoreBetween, shiftTrust } from "./relations";
import { blocDefenders } from "@/core/statecraft/state";
import { bindingTreaties, breakTreaty, mustDefend, settleRoutes } from "./treaties";
import { wearinessOf } from "./weariness";

/* ---------- Déclarer ---------- */

/** Raison valable d'une guerre, aux yeux des autres. */
export type Justification = "claim" | "insult" | "allyAttacked" | "grievance" | "mandate" | "interest" | "none";

/** Prix d'une guerre, en influence : une bonne raison convainc les nobles, son absence se paie. */
const COST: Readonly<Record<Justification, number>> = { claim: 12, insult: 18, allyAttacked: 0, grievance: 14, mandate: 6, interest: 26, none: 35 };

export function justificationOf(realm: Realm, attacker: KingdomId, defender: KingdomId, objective: WarObjective, landId: ProvinceId | null): Justification {
  if (objective === "defendAlly") return "allyAttacked";
  // Une condamnation du Concile vaut toutes les raisons.
  if (objective !== "conquest" && objective !== "vassalize" && hasMandate(realm, defender)) return "mandate";
  if (objective === "retaliation" || objective === "enforceTreaty" || objective === "punish" || objective === "liberation") return "grievance";
  if (landId && landOf(realm, landId).claims.includes(attacker)) return "claim";
  const marks = realm.relations[attacker < defender ? `${attacker}|${defender}` : `${defender}|${attacker}`]?.marks ?? [];
  return marks.some(({ cause, amount }) => (cause === "brokenTreaty" || cause === "threat" || cause === "ultimatum" || cause === "intrigue") && amount <= -12) ? "insult" : objective === "resourceDispute" ? "interest" : "none";
}

/** Semaines pendant lesquelles une condamnation du Concile autorise une guerre. */
const MANDATE_WEEKS = 27;
export const hasMandate = ({ council, week }: Realm, id: KingdomId): boolean => council.cases.some(({ accusedId, outcome, closes }) => accusedId === id && outcome === "adopted" && week - closes <= MANDATE_WEEKS);
/** Ressources pour lesquelles on se bat. */
const PRECIOUS: readonly Land["mainResource"][] = ["crystals", "water", "stone"];
/** Buts qui réparent un tort : ils s'achèvent par des réparations plutôt que par des terres. */
export const REDRESS: readonly WarObjective[] = ["retaliation", "enforceTreaty", "punish"];

export type WarRefusal =
  | { reason: "atWar" | "truce" | "vassal" | "fallen" | "objective" | "exhausted" }
  | { reason: "resources"; missing: ResourceAmounts };

export const warCost = (campaign: Campaign, attacker: KingdomId, defender: KingdomId, objective: WarObjective, landId: ProvinceId | null): ResourceAmounts => {
  const cost = COST[justificationOf(campaign.realm, attacker, defender, objective, landId)];
  return cost > 0 ? { influence: cost } : {};
};

/** Buts de guerre possibles contre un royaume, avec la province visée. */
export function warObjectives(realm: Realm, attacker: KingdomId, defender: KingdomId): readonly { objective: WarObjective; landId: ProvinceId | null }[] {
  const targets = landsOf(realm, defender);
  const claimed = targets.filter(({ claims }) => claims.includes(attacker));
  const mine = new Set(landsOf(realm, attacker).map(({ id }) => id));
  const reachable = targets.filter(({ id, links }) => !claimed.some((land) => land.id === id) && (links.some((link) => mine.has(link.id)) || targets.length === 1 || links.some((link) => landOf(realm, link.id).ownerId === null)));
  const wrongs = grievancesAgainst(realm, attacker, defender);
  const wanted = [...reachable].filter(({ mainResource }) => PRECIOUS.includes(mainResource)).sort((a, b) => b.strategicValue - a.strategicValue || a.id.localeCompare(b.id))[0];
  const captive = targets.find(({ formerOwnerId, takenWeek }) => formerOwnerId !== null && takenWeek !== null && formerOwnerId !== attacker && formerOwnerId !== defender && kingdomOf(realm, formerOwnerId).fallenWeek === null);
  return [
    ...(wrongs.some(({ cause }) => cause === "brokenTreaty" || cause === "desertion") ? [{ objective: "enforceTreaty" as const, landId: null }] : []),
    ...(wrongs.some(({ cause }) => cause !== "brokenTreaty" && cause !== "desertion") ? [{ objective: "retaliation" as const, landId: null }] : []),
    ...(hasMandate(realm, defender) ? [{ objective: "punish" as const, landId: null }] : []),
    ...(captive ? [{ objective: "liberation" as const, landId: captive.id }] : []),
    ...(wanted ? [{ objective: "resourceDispute" as const, landId: wanted.id }] : []),
    ...claimed.map(({ id }) => ({ objective: "claim" as const, landId: id })),
    ...reachable.map(({ id }) => ({ objective: "conquest" as const, landId: id })),
    ...(overlordOf(realm, defender) === null ? [{ objective: "vassalize" as const, landId: null }] : []),
    ...(alliesOf(realm, defender).some((id) => id !== attacker) ? [{ objective: "breakAlliance" as const, landId: null }] : []),
  ];
}

export function checkWar(campaign: Campaign, attacker: KingdomId, defender: KingdomId, objective: WarObjective, landId: ProvinceId | null): WarRefusal | null {
  const { realm } = campaign;
  if (attacker === defender || kingdomOf(realm, defender).fallenWeek !== null) return { reason: "fallen" };
  if (areAtWar(realm, attacker, defender)) return { reason: "atWar" };
  if (treatyBetween(realm, attacker, defender, "truce")) return { reason: "truce" };
  if (overlordOf(realm, attacker) !== null && objective !== "independence") return { reason: "vassal" };
  if (landId && landOf(realm, landId).ownerId !== defender) return { reason: "objective" };
  if (wearinessOf(realm, attacker) >= 60) return { reason: "exhausted" };
  const missing = missingOf(campaign, attacker, warCost(campaign, attacker, defender, objective, landId));
  return missing && { reason: "resources", missing };
}

/** Un royaume étranger répond-il à l'appel ? Les amis fidèles viennent, les autres trouvent une excuse. */
export function willJoin(campaign: Campaign, id: KingdomId, friend: KingdomId, enemy: KingdomId, isDefence: boolean): boolean {
  const { realm } = campaign;
  if (areAtWar(realm, id, friend) || treatyBetween(realm, id, enemy, "alliance", "vassalage")) return false;
  if (overlordOf(realm, id) === friend || overlordOf(realm, friend) === id) return true;
  if (wearinessOf(realm, id) > 55 || openWars(realm, id).length > 1) return false;
  const will = scoreBetween(campaign, id, friend) - scoreBetween(campaign, id, enemy) * 0.5;
  return isDefence ? will > 0 : will > 45 / TEMPERS[kingdomOf(realm, id).behaviour].war && alliesOf(realm, id).includes(friend);
}

export interface WarPreview {
  justification: Justification;
  cost: ResourceAmounts;
  /** Traités que cette guerre romprait. */
  broken: readonly Treaty[];
  friends: readonly KingdomId[];
  foes: readonly KingdomId[];
  legitimacy: number;
  reputation: number;
}

/** Tenu de défendre un autre royaume, par traité ou par bloc. */
export const isPledged = (campaign: Campaign, id: KingdomId, victim: KingdomId): boolean => mustDefend(campaign.realm, id, victim) || blocDefenders(campaign, victim).includes(id);

/** Tout ce que la déclaration entraînerait, pour le dire avant qu'elle ne soit faite. */
export function previewWar(campaign: Campaign, attacker: KingdomId, defender: KingdomId, objective: WarObjective, landId: ProvinceId | null): WarPreview {
  const { realm } = campaign;
  const justification = justificationOf(realm, attacker, defender, objective, landId);
  const others = Object.values(realm.kingdoms).filter(({ id, fallenWeek }) => id !== attacker && id !== defender && fallenWeek === null).map(({ id }) => id);
  const foes = others.filter((id) => isPledged(campaign, id, defender) && !isPledged(campaign, id, attacker) && (id === realm.playerId || willJoin(campaign, id, defender, attacker, true)));
  const friends = others.filter((id) => !foes.includes(id) && id !== realm.playerId && (overlordOf(realm, id) === attacker || (alliesOf(realm, id).includes(attacker) && willJoin(campaign, id, attacker, defender, false))));
  const broken = bindingTreaties(realm, attacker, defender);
  return {
    justification, broken, friends, foes, cost: warCost(campaign, attacker, defender, objective, landId),
    legitimacy: justification === "none" ? -6 : justification === "interest" ? -3 : justification === "claim" || justification === "mandate" ? 1 : 0,
    reputation: (justification === "none" ? -6 : justification === "interest" ? -3 : justification === "mandate" ? 1 : -1) - broken.length * 4,
  };
}

const NO_TOLL: WarToll = { losses: 0, battlesWon: 0, landsTaken: 0 };

/** Tort que laisse une guerre, selon la raison qu'on en donne. */
const WRONG: Readonly<Record<Justification, number>> = { none: 26, interest: 18, insult: 10, claim: 9, grievance: 7, allyAttacked: 4, mandate: 2 };

/** Déclare une guerre. Les traités qui l'interdisaient sont rompus, et chacun choisit son camp. */
export function declareWar(campaign: Campaign, attacker: KingdomId, defender: KingdomId, objective: WarObjective, landId: ProvinceId | null = null):
  { ok: true; campaign: Campaign } | { ok: false; refusal: WarRefusal } {
  const refusal = checkWar(campaign, attacker, defender, objective, landId);
  if (refusal) return { ok: false, refusal };
  const week = thisWeek(campaign);
  const { playerId } = campaign.realm;
  const { cost, broken, friends, foes, justification, legitimacy, reputation } = previewWar(campaign, attacker, defender, objective, landId);
  let next = pay(campaign, attacker, cost);
  for (const treaty of broken) next = breakTreaty(next, treaty, attacker);
  // Le joueur choisit lui-même s'il honore une promesse : personne ne l'engage à sa place.
  const attackers = [attacker, ...friends];
  const defenders = [defender, ...foes.filter((id) => id !== playerId)];
  const [id, counted] = takeRealmId(next.realm, "war");
  const war: War = {
    id, attackerId: attacker, defenderId: defender, attackers, defenders, objective, landId, start: week, end: null, battleScore: 0,
    tolls: Object.fromEntries([...attackers, ...defenders].map((member) => [member, NO_TOLL])), outcome: null, victor: null,
  };
  let realm: Realm = { ...counted, wars: [...counted.wars, war], offers: counted.offers.filter(({ from }) => !(attackers.includes(from) || defenders.includes(from)) || !(attackers.includes(playerId) || defenders.includes(playerId))) };
  for (const a of attackers) for (const d of defenders) realm = remember(realm, a, d, "war", justification === "none" ? -30 : -22);
  realm = aggrieve(realm, attacker, defender, "war", WRONG[justification], week);
  const isOurs = attackers.includes(playerId) || defenders.includes(playerId);
  realm = report(realm, week, "warDeclared", "military", { weight: isOurs ? 3 : 2, tone: defenders.includes(playerId) ? "bad" : "plain", kingdoms: [attacker, defender], landId, detail: objective });
  // Celui qu'un traité obligeait et qui ne vient pas perd son honneur.
  const absent = Object.keys(realm.kingdoms).filter((other) => other !== playerId && !defenders.includes(other) && !attackers.includes(other) && kingdomOf(realm, other).fallenWeek === null && mustDefend(realm, other, defender));
  next = settleRoutes(editRealm(next, realm));
  for (const other of absent) {
    const treaty = treatyBetween(next.realm, other, defender, "alliance", "defensivePact");
    if (treaty) next = breakTreaty(next, treaty, other);
  }
  if (foes.includes(playerId)) next = callPlayer(next, war, defender);
  if (attacker === playerId || defender === playerId) {
    const other = nameOfKingdom(next.realm, attacker === playerId ? defender : attacker);
    const dynasty = changeStanding(next.dynasty, attacker === playerId ? { legitimacy, reputation } : { legitimacy: 2 });
    next = withDynasty(next, record(dynasty, week, attacker === playerId ? "warDeclared" : "warSuffered", 3, [], `${other}|${objective}|${landId ? landOf(next.realm, landId).name : ""}`));
  }
  return { ok: true, campaign: next };
}

/** Un allié attaqué appelle le joueur : il a quelques semaines pour répondre. */
function callPlayer(campaign: Campaign, war: War, from: KingdomId): Campaign {
  const week = thisWeek(campaign);
  const [id, realm] = takeRealmId(campaign.realm, "offer");
  return editRealm(campaign, report({ ...realm, offers: [...realm.offers, { id, from, week, until: week + 3, content: { kind: "callToArms", warId: war.id } }] }, week, "offer", "diplomacy", { weight: 3, kingdoms: [from], detail: "callToArms" }));
}

/** Entre dans une guerre en cours. */
export function joinWar(campaign: Campaign, warId: string, id: KingdomId, side: "attacker" | "defender"): Campaign {
  const war = campaign.realm.wars.find((other) => other.id === warId);
  if (!war || war.end !== null || sideOf(war, id)) return campaign;
  const week = thisWeek(campaign);
  const enemies = side === "attacker" ? war.defenders : war.attackers;
  let next = campaign;
  for (const enemy of enemies) for (const treaty of bindingTreaties(next.realm, id, enemy)) next = breakTreaty(next, treaty, id);
  const friend = side === "attacker" ? war.attackerId : war.defenderId;
  let realm = editWar(next.realm, warId, {
    [side === "attacker" ? "attackers" : "defenders"]: [...(side === "attacker" ? war.attackers : war.defenders), id], tolls: { ...war.tolls, [id]: NO_TOLL },
  });
  for (const enemy of enemies) realm = remember(realm, id, enemy, "war", -20);
  realm = remember(realm, id, friend, "aid", 25);
  return settleRoutes(withRealm(next, report(realm, week, "warJoined", "military", { weight: 2, kingdoms: [id, friend] })));
}

/* ---------- Appeler, aider ---------- */

export const HELP_COST: ResourceAmounts = { influence: 10 };
export const AID: ResourceAmounts = { gold: 150, food: 200 };
const HELP_REST = 9;
export type HelpRefusal = { reason: "noWar" | "involved" | "asked" | "unwilling" } | { reason: "resources"; missing: ResourceAmounts };

/** Royaumes que le belligérant peut appeler, et ceux qui viendraient. */
export function checkHelp(campaign: Campaign, warId: string, by: KingdomId, friend: KingdomId): HelpRefusal | null {
  const { realm } = campaign;
  const war = realm.wars.find(({ id }) => id === warId);
  if (!war || war.end !== null || sideOf(war, by) === null) return { reason: "noWar" };
  if (sideOf(war, friend) !== null || kingdomOf(realm, friend).fallenWeek !== null) return { reason: "involved" };
  if (thisWeek(campaign) - (realm.cooldowns[`help:${warId}:${friend}`] ?? -HELP_REST) < HELP_REST) return { reason: "asked" };
  const missing = missingOf(campaign, by, HELP_COST);
  return missing && { reason: "resources", missing };
}
export function askHelp(campaign: Campaign, warId: string, by: KingdomId, friend: KingdomId): { ok: true; campaign: Campaign; joined: boolean } | { ok: false; refusal: HelpRefusal } {
  const refusal = checkHelp(campaign, warId, by, friend);
  if (refusal) return { ok: false, refusal };
  const war = campaign.realm.wars.find(({ id }) => id === warId)!;
  const side = sideOf(war, by)!;
  const enemy = side === "attacker" ? war.defenderId : war.attackerId;
  let next = pay(campaign, by, HELP_COST);
  next = withRealm(next, { ...next.realm, cooldowns: { ...next.realm.cooldowns, [`help:${warId}:${friend}`]: thisWeek(campaign) } });
  const joined = willJoin(campaign, friend, by, enemy, side === "defender");
  if (joined) return { ok: true, joined, campaign: joinWar(next, warId, friend, side) };
  return { ok: true, joined, campaign: withRealm(next, remember(next.realm, by, friend, "refusal", -3)) };
}
/** Envoie de l'or et des vivres à un royaume en guerre : aider sans se battre. */
export function sendAid(campaign: Campaign, from: KingdomId, to: KingdomId): { ok: true; campaign: Campaign } | { ok: false; refusal: HelpRefusal } {
  if (openWars(campaign.realm, to).length === 0 || areAtWar(campaign.realm, from, to)) return { ok: false, refusal: { reason: "noWar" } };
  const missing = missingOf(campaign, from, AID);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const next = pay(pay(campaign, from, AID), to, Object.fromEntries(Object.entries(AID).map(([id, amount]) => [id, -amount])));
  let realm = shiftTrust(remember(next.realm, from, to, "aid", 12), from, to, 3);
  for (const enemy of openWars(realm, to).flatMap((war) => (sideOf(war, to) === "attacker" ? war.defenders : war.attackers))) realm = remember(realm, from, enemy, "aid", -5);
  return { ok: true, campaign: withRealm(next, report(realm, thisWeek(campaign), "aidSent", "diplomacy", { tone: "good", kingdoms: [from, to] })) };
}

/* ---------- Mesurer ---------- */

const landWorth = (realm: Realm, land: Land) => 10 + land.strategicValue / 8 + land.development * 4 + (land.ownerId && kingdomOf(realm, land.ownerId).capitalId === land.id ? 18 : 0);

export interface WarScore {
  total: number;
  battles: number;
  occupation: number;
  objective: number;
}

/** Où en est la guerre, de -100 à 100, du point de vue de l'attaquant. */
export function warScore(realm: Realm, war: War): WarScore {
  const share = (side: "attacker" | "defender") => {
    const [own, enemies] = side === "attacker" ? [war.attackers, war.defenders] : [war.defenders, war.attackers];
    const main = side === "attacker" ? war.defenderId : war.attackerId;
    // Ce qui compte, c'est la part du royaume principal que l'ennemi a perdue.
    const lands = Object.values(realm.lands).filter(({ ownerId }) => ownerId !== null && enemies.includes(ownerId));
    const all = sum(lands.filter(({ ownerId }) => ownerId === main).map((land) => landWorth(realm, land)));
    const lost = sum(lands.filter(({ occupierId }) => occupierId !== null && own.includes(occupierId)).map((land) => landWorth(realm, land) * (land.ownerId === main ? 1 : 0.4)));
    return all === 0 ? 0 : Math.min(70, (lost / Math.max(all, 55)) * 80);
  };
  const occupation = Math.round(share("attacker") - share("defender"));
  const target = war.landId ? realm.lands[war.landId] : undefined;
  const objective = target?.occupierId && war.attackers.includes(target.occupierId) ? 15 : 0;
  const battles = Math.round(war.battleScore);
  return { total: clamp(battles + occupation + objective, -100, 100), battles, occupation, objective };
}

export const scoreFor = (realm: Realm, war: War, id: KingdomId): number => warScore(realm, war).total * (sideOf(war, id) === "attacker" ? 1 : -1);

/** Un combat gagné pèse dans la guerre, selon ce qu'il a coûté à l'autre. */
export function countBattle(realm: Realm, warId: string, winner: "attacker" | "defender", points: number, losses: Readonly<Record<KingdomId, number>>, victorId: KingdomId | null): Realm {
  const war = realm.wars.find(({ id }) => id === warId);
  if (!war) return realm;
  const tolls = { ...war.tolls };
  for (const [id, men] of Object.entries(losses)) tolls[id] = { ...(tolls[id] ?? NO_TOLL), losses: (tolls[id]?.losses ?? 0) + men };
  if (victorId) tolls[victorId] = { ...(tolls[victorId] ?? NO_TOLL), battlesWon: (tolls[victorId]?.battlesWon ?? 0) + 1 };
  return editWar(realm, warId, { battleScore: clamp(war.battleScore + (winner === "attacker" ? points : -points), -60, 60), tolls });
}

export function countLand(realm: Realm, warId: string, id: KingdomId): Realm {
  const war = realm.wars.find((other) => other.id === warId);
  const toll = war?.tolls[id] ?? NO_TOLL;
  return war ? editWar(realm, warId, { tolls: { ...war.tolls, [id]: { ...toll, landsTaken: toll.landsTaken + 1 } } }) : realm;
}

/** Une victoire éclatante grandit le souverain ; une défaite l'entame. */
export function honourBattle(campaign: Campaign, landName: string, enemy: string, isVictory: boolean, scale: number, about: ChronicleSubject = {}): Campaign {
  const week = thisWeek(campaign);
  const change = isVictory ? { prestige: Math.round(2 + scale * 4), reputation: 1 } : { prestige: -1, reputation: -1 };
  let dynasty = changeStanding(campaign.dynasty, change);
  if (isVictory) dynasty = addDeeds(dynasty, { valor: 1 });
  // Les escarmouches ne laissent pas de trace dans l'histoire.
  const [kind, detail] = [isVictory ? "victory" as const : "defeat" as const, `${landName}|${enemy}`];
  // Deux combats au même endroit la même semaine ne font qu'une page.
  const isTold = dynasty.chronicle.slice(-6).some((entry) => entry.week === week && entry.kind === kind && entry.detail === detail);
  if (scale >= 0.5 && !isTold) dynasty = record(dynasty, week, kind, 2, [], detail, about);
  return withDynasty(campaign, dynasty);
}

/** Légitimité du souverain, pour les royaumes comme pour le joueur. */
export const legitimacyOf = ({ realm, dynasty }: Campaign, id: KingdomId): number => (id === realm.playerId ? reignOf(dynasty).legitimacy : kingdomOf(realm, id).stability);
