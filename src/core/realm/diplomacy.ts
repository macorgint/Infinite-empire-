import { rulesOf } from "@/core/difficulty";
import { governorOf, reignOf } from "@/core/dynasty/query";
import { record, withDynasty } from "@/core/dynasty/edit";
import { changeStanding } from "@/core/dynasty/standing";
import type { Campaign, DiplomaticActionId, Embassy, KingdomId, ProvinceId, Realm, ResourceAmounts, TechId, Treaty, TreatyKind } from "@/core/types";
import { earn, missingOf, pay } from "./accounts";
import { strengthOf } from "./combat";
import { transferLand } from "./conquest";
import { editKingdom, editLand, report, setCooldown, takeRealmId, withRealm } from "./edit";
import { ageRank } from "@/core/ages/state";
import { dreadOf } from "./dread";
import { TEMPERS } from "./governments";
import {
  activeTreaties, alliesOf, areAtWar, areNeighbours, clamp, enemiesOf, hopsIn, involves, kingdomOf, landOf, landsOf, openWars, overlordOf, realmRandom, standingKingdoms, sum, thisWeek, treatyBetween,
} from "./query";
import { wedCourts } from "@/core/lineage/courts";
import { dependencyOf } from "@/core/statecraft/dependency";
import { sharedBlocs } from "@/core/statecraft/state";
import { toggleEmbargo } from "@/core/trade/influence";
import { TECHNOLOGIES, technology } from "@/core/research/technologies";
import { PLAIN_TRUST, aggrieve, embassyFrom, grievancesAgainst, haveContact, isRival, pairKey, remember, scoreBetween, settleGrievances, shiftTrust, trustBetween } from "./relations";
import { decideIn, reasonOfFactor } from "./decisions";
import { teach } from "./learning";
import { techsOf } from "./science";
import { breakTreaty, endTreaty, sign } from "./treaties";
import { makePeace } from "./peace";
import { joinWar } from "./wars";

/* ---------- Ce que chaque démarche coûte et demande ---------- */

interface ActionRule {
  cost: ResourceAmounts;
  /** Semaines avant de pouvoir recommencer avec le même royaume. */
  cooldown: number;
  tone: "basic" | "advanced" | "hostile";
}

export const DIPLOMATIC_ACTIONS: Readonly<Record<DiplomaticActionId, ActionRule>> = {
  envoy: { cost: { influence: 5, gold: 20 }, cooldown: 6, tone: "basic" },
  gift: { cost: { gold: 160 }, cooldown: 9, tone: "basic" },
  inquire: { cost: { influence: 4 }, cooldown: 4, tone: "basic" },
  nonAggression: { cost: { influence: 10 }, cooldown: 9, tone: "basic" },
  trade: { cost: { influence: 10, gold: 60 }, cooldown: 9, tone: "advanced" },
  militaryAccess: { cost: { influence: 10 }, cooldown: 9, tone: "advanced" },
  defensivePact: { cost: { influence: 18 }, cooldown: 12, tone: "advanced" },
  alliance: { cost: { influence: 30 }, cooldown: 12, tone: "advanced" },
  marriage: { cost: { influence: 20, gold: 150 }, cooldown: 27, tone: "advanced" },
  settleClaims: { cost: { influence: 15, gold: 120 }, cooldown: 12, tone: "advanced" },
  requestVassal: { cost: { influence: 35 }, cooldown: 18, tone: "advanced" },
  offerVassal: { cost: {}, cooldown: 18, tone: "advanced" },
  integrateVassal: { cost: { influence: 70, gold: 300 }, cooldown: 18, tone: "advanced" },
  breakTreaty: { cost: {}, cooldown: 0, tone: "advanced" },
  warning: { cost: { influence: 3 }, cooldown: 9, tone: "hostile" },
  threaten: { cost: { influence: 8 }, cooldown: 12, tone: "hostile" },
  demandLand: { cost: { influence: 20 }, cooldown: 18, tone: "hostile" },
  ultimatum: { cost: { influence: 25 }, cooldown: 27, tone: "hostile" },
  establishRelations: { cost: { influence: 4 }, cooldown: 4, tone: "basic" },
  sendAmbassador: { cost: { influence: 8, gold: 60 }, cooldown: 6, tone: "basic" },
  openEmbassy: { cost: { influence: 14, gold: 220, stone: 40 }, cooldown: 12, tone: "advanced" },
  recallAmbassador: { cost: {}, cooldown: 0, tone: "hostile" },
  offerAccess: { cost: { influence: 3 }, cooldown: 9, tone: "advanced" },
  scientificCooperation: { cost: { influence: 14, gold: 80 }, cooldown: 12, tone: "advanced" },
  technologyExchange: { cost: { influence: 16 }, cooldown: 27, tone: "advanced" },
  demandReparations: { cost: { influence: 10 }, cooldown: 18, tone: "hostile" },
  declareRivalry: { cost: { influence: 5 }, cooldown: 9, tone: "hostile" },
  endRivalry: { cost: { influence: 12 }, cooldown: 9, tone: "basic" },
  offerResources: { cost: { food: 250, water: 100 }, cooldown: 9, tone: "basic" },
  requestAssistance: { cost: { influence: 18 }, cooldown: 9, tone: "advanced" },
  protest: { cost: { influence: 4 }, cooldown: 9, tone: "hostile" },
  demandTribute: { cost: { influence: 14 }, cooldown: 27, tone: "hostile" },
  embargo: { cost: { influence: 6 }, cooldown: 6, tone: "hostile" },
};
export const ACTION_IDS = Object.keys(DIPLOMATIC_ACTIONS) as DiplomaticActionId[];

/** Démarches qui signent un traité si l'autre accepte. */
const TREATY_OF: Readonly<Partial<Record<DiplomaticActionId, TreatyKind>>> = {
  nonAggression: "nonAggression", trade: "trade", militaryAccess: "militaryAccess", defensivePact: "defensivePact", alliance: "alliance", marriage: "marriage", requestVassal: "vassalage", offerVassal: "vassalage", scientificCooperation: "science",
};
export const treatyOfAction = (action: DiplomaticActionId): TreatyKind | undefined => TREATY_OF[action];

/* ---------- Le jugement de l'autre ---------- */

export interface VerdictFactor {
  id: "relation" | "temper" | "ages" | "strength" | "danger" | "distance" | "bonds" | "ruler" | "price" | "need" | "demand" | "prestige" | "claims" | "pride" | "commitments" | "rivals" | "trust" | "embassy" | "grievance" | "feud" | "council" | "exchange" | "dependence" | "goodwill" | "dread";
  points: number;
}

export interface Verdict {
  /** Au-dessus de zéro, la réponse est oui. */
  total: number;
  factors: readonly VerdictFactor[];
}

const verdictOf = (factors: readonly VerdictFactor[]): Verdict => {
  const kept = factors.map(({ id, points }) => ({ id, points: Math.round(points) })).filter(({ points }) => points !== 0);
  return { total: sum(kept.map(({ points }) => points)), factors: kept };
};

/** Relation qu'il faut pour chaque traité. */
const DEMANDS: Readonly<Partial<Record<TreatyKind, number>>> = { trade: -2, nonAggression: -4, militaryAccess: 20, defensivePact: 26, alliance: 40, marriage: 26, vassalage: 60, science: 14 };

/** Ce que le passé et la présence sur place ajoutent à toute proposition. */
function standingFactors({ realm }: Campaign, from: KingdomId, judge: KingdomId): readonly VerdictFactor[] {
  const post = embassyFrom(realm, from, judge);
  return [
    { id: "trust", points: (trustBetween(realm, from, judge) - PLAIN_TRUST) * 0.3 }, { id: "embassy", points: post ? (post.kind === "embassy" ? 8 : 4) : 0 },
    { id: "grievance", points: Math.max(-14, sum(grievancesAgainst(realm, judge, from).map(({ weight }) => weight)) * -0.3) }, { id: "feud", points: isRival(realm, from, judge) ? -14 : 0 },
    { id: "council", points: realm.council.sanctions.some(({ targetId, until }) => targetId === from && until > realm.week) ? -8 : 0 },
  ];
}

/** Pourquoi un royaume accepterait ou refuserait un traité : tout y est, et rien n'est tiré au sort. */
export function judgeTreaty(campaign: Campaign, from: KingdomId, judge: KingdomId, treaty: TreatyKind, isJudgeOverlord = false): Verdict {
  const { realm, dynasty } = campaign;
  const { behaviour, ambition } = kingdomOf(realm, judge);
  const temper = TEMPERS[behaviour];
  const relation = scoreBetween(campaign, from, judge);
  const [asker, own] = [strengthOf(campaign, from), Math.max(1, strengthOf(campaign, judge))];
  const threatened = openWars(realm, judge).length > 0;
  const distance = hopsIn(realm, kingdomOf(realm, from).capitalId).get(kingdomOf(realm, judge).capitalId) ?? 8;
  const diplomat = from === realm.playerId ? governorOf(dynasty).attributes.diplomacy : (kingdomOf(realm, from).ruler?.attributes.diplomacy ?? 5);
  const prestige = from === realm.playerId ? Math.min(10, reignOf(dynasty).prestige / 14) : 0;
  const sharesFoe = enemiesOf(realm, judge).some((id) => areAtWar(realm, id, from));
  if (treaty === "vassalage" && isJudgeOverlord) {
    return verdictOf([{ id: "relation", points: relation * 0.4 }, { id: "temper", points: (temper.growth - 0.6) * 20 }, { id: "strength", points: clamp((own / Math.max(1, asker) - 1) * 14, -40, 30) }, { id: "distance", points: (4 - distance) * 4 }]);
  }
  // Une parole donnée à tous ne vaut plus grand-chose : chaque engagement de plus rend le suivant moins crédible.
  const held = (kinds: readonly TreatyKind[]) => activeTreaties(realm, from).filter(({ kind }) => kinds.includes(kind)).length;
  const servesFoe = alliesOf(realm, from).some((id) => areAtWar(realm, id, judge));
  const commitments = treaty === "alliance" || treaty === "defensivePact" ? Math.max(0, held(["alliance", "defensivePact"]) - 1) * -20
    : treaty === "marriage" ? held(["marriage"]) * -26 : treaty === "trade" ? Math.max(0, held(["trade"]) - 3) * -11 : 0;
  const common: VerdictFactor[] = [
    { id: "goodwill", points: from === realm.playerId ? rulesOf(campaign).diplomacy.goodwill : 0 }, { id: "dread", points: from === realm.playerId ? -dreadOf(campaign, judge) : 0 },
    { id: "commitments", points: commitments }, { id: "rivals", points: servesFoe ? -35 : 0 },
    { id: "relation", points: relation }, { id: "demand", points: -(DEMANDS[treaty] ?? 0) }, { id: "ruler", points: (diplomat - 5) * 2 }, { id: "prestige", points: prestige },
    { id: "ages", points: clamp((ageRank(campaign, from) - ageRank(campaign, judge)) * 3, -7, 7) },
    { id: "temper", points: (temper.trust - 1) * 14 }, ...standingFactors(campaign, from, judge),
  ];
  switch (treaty) {
    case "trade":
      return verdictOf([...common, { id: "need", points: (ambition === "controlTrade" ? 10 : 0) + 6 }, { id: "distance", points: (5 - distance) * 2 }]);
    case "nonAggression":
      return verdictOf([...common, { id: "strength", points: clamp((asker / own - 1) * 10, -10, 16) }, { id: "danger", points: threatened ? 10 : 0 }, { id: "distance", points: areNeighbours(realm, from, judge) ? 5 : 0 }]);
    case "militaryAccess":
      return verdictOf([...common, { id: "danger", points: sharesFoe ? 25 : 0 }]);
    case "alliance":
    case "defensivePact":
      return verdictOf([
        ...common, { id: "strength", points: clamp((asker / own - 0.7) * 10, -16, 12) }, { id: "danger", points: threatened ? 14 : 0 }, { id: "distance", points: (4 - distance) * 3 },
        { id: "bonds", points: treatyBetween(realm, from, judge, "marriage") ? 8 : 0 }, { id: "danger", points: openWars(realm, from).length > 0 && !sharesFoe ? -20 : 0 },
      ].reduce<VerdictFactor[]>((all, factor) => {
        const same = all.findIndex(({ id }) => id === factor.id);
        return same < 0 ? [...all, factor as VerdictFactor] : all.map((entry, index) => (index === same ? { ...entry, points: entry.points + factor.points } : entry));
      }, []));
    case "science":
      return verdictOf([...common, { id: "exchange", points: clamp((techsOf(campaign, from).length - techsOf(campaign, judge).length) * 1.5, -8, 12) + 4 }]);
    case "marriage":
      return verdictOf([...common, { id: "bonds", points: treatyBetween(realm, from, judge, "alliance", "defensivePact", "trade") ? 6 : 0 }]);
    case "vassalage":
      // Un royaume ne plie le genou que devant une force écrasante, une amitié profonde, ou les deux.
      return verdictOf([
        ...common, { id: "strength", points: clamp((asker / own - 1.8) * 20, -45, 48) }, { id: "danger", points: threatened ? 14 : 0 }, { id: "distance", points: (3 - distance) * 7 },
        { id: "pride", points: -(landsOf(realm, judge).length - 1) * 16 - (kingdomOf(realm, judge).kind === "local" ? 0 : 12) },
      ]);
    default:
      return verdictOf(common);
  }
}

/** Une cour prendrait-elle les armes pour une guerre qui n'est pas la sienne ? */
function judgeAssistance(campaign: Campaign, from: KingdomId, judge: KingdomId): Verdict {
  const { realm } = campaign;
  const foe = foeFor(campaign, from, judge);
  const own = Math.max(1, strengthOf(campaign, judge));
  const hops = foe ? (hopsIn(realm, kingdomOf(realm, judge).capitalId).get(kingdomOf(realm, foe).capitalId) ?? 9) : 9;
  return verdictOf([
    { id: "relation", points: scoreBetween(campaign, from, judge) * 0.9 }, { id: "demand", points: -34 }, ...standingFactors(campaign, from, judge),
    { id: "bonds", points: treatyBetween(realm, from, judge, "alliance", "defensivePact", "vassalage") ? 26 : sharedBlocs(campaign, from, judge).length > 0 ? 14 : 0 },
    { id: "rivals", points: foe ? clamp(-scoreBetween(campaign, judge, foe) * 0.4, -24, 24) : 0 },
    { id: "strength", points: foe ? clamp(((strengthOf(campaign, from) + own) / Math.max(1, strengthOf(campaign, foe)) - 1.6) * 12, -26, 16) : 0 },
    { id: "distance", points: (3 - hops) * 5 }, { id: "danger", points: openWars(realm, judge).length * -22 }, { id: "temper", points: (TEMPERS[kingdomOf(realm, judge).behaviour].war - 1) * 12 },
    { id: "dependence", points: dependencePoints(campaign, from, judge, 0.2) },
  ]);
}
const dependencePoints = (campaign: Campaign, from: KingdomId, judge: KingdomId, weight: number) => (from === campaign.realm.playerId ? dependencyOf(campaign, judge).score * weight : 0);
/** Ennemi principal contre lequel on demande de l'aide. */
export function foeFor(campaign: Pick<Campaign, "realm">, from: KingdomId, judge: KingdomId): KingdomId | null {
  const war = warFor(campaign, from, judge);
  return !war ? null : war.defenders.includes(from) ? war.attackerId : war.defenderId;
}
const warFor = ({ realm }: Pick<Campaign, "realm">, from: KingdomId, judge: KingdomId) => openWars(realm, from).find(({ attackers, defenders }) => !attackers.includes(judge) && !defenders.includes(judge));

/** Réponse à une menace ou à une exigence : la peur contre la fierté. */
export function judgeDemand(campaign: Campaign, from: KingdomId, judge: KingdomId, action: "threaten" | "demandLand" | "ultimatum", landId: ProvinceId | null): Verdict {
  const { realm } = campaign;
  const [asker, own] = [strengthOf(campaign, from), Math.max(1, strengthOf(campaign, judge))];
  const land = landId ? landOf(realm, landId) : null;
  const near = areNeighbours(realm, from, judge);
  return verdictOf([
    { id: "strength", points: clamp((asker / own - 1.3) * 26, -50, 60) },
    { id: "temper", points: (1 - TEMPERS[kingdomOf(realm, judge).behaviour].war) * 18 },
    { id: "distance", points: near ? 6 : -20 },
    { id: "danger", points: openWars(realm, judge).length * 14 },
    { id: "bonds", points: -activeTreaties(realm, judge).filter(({ kind }) => kind === "alliance" || kind === "defensivePact").length * 12 },
    { id: "claims", points: land?.claims.includes(from) ? 14 : 0 },
    { id: "pride", points: action === "threaten" ? 0 : -18 - (land ? land.development * 6 + (kingdomOf(realm, judge).capitalId === land.id ? 60 : 0) : 0) },
    { id: "demand", points: action === "ultimatum" ? 8 : 0 },
  ]);
}

/* ---------- Conditions ---------- */

export type DiplomaticRefusal =
  | { reason: "noContact" | "noEmbassy" | "hasEmbassy" | "unwelcome" | "noTechs" | "noGrievance" | "isRival" | "notRival" | "atWar" | "already" | "vassal" | "noTreaty" | "noClaim" | "noLand" | "noHeir" | "tooSoon" | "relation" | "rushed" | "bound" | "notVassal" | "fallen" | "noWar" }
  | { reason: "cooldown"; weeks: number }
  | { reason: "resources"; missing: ResourceAmounts };

const cooldownKey = (action: DiplomaticActionId, from: KingdomId, to: KingdomId) => `${action}:${from}:${to}`;
/** Semaines de fidélité avant qu'un vassal puisse rejoindre le royaume. */
export const VASSAL_PATIENCE = 36;

/** Une proposition qui n'a aucune chance n'est pas interdite, mais l'interface en montre toutes les raisons. */
export function checkAction(campaign: Campaign, from: KingdomId, to: KingdomId, action: DiplomaticActionId, landId: ProvinceId | null = null): DiplomaticRefusal | null {
  const { realm } = campaign;
  const week = thisWeek(campaign);
  if (kingdomOf(realm, to).fallenWeek !== null) return { reason: "fallen" };
  const isWar = areAtWar(realm, from, to);
  if (isWar && action !== "inquire") return { reason: "atWar" };
  const treaty = TREATY_OF[action];
  if (treaty && treatyBetween(realm, from, to, treaty)) return { reason: "already" };
  if ((action === "nonAggression" || action === "defensivePact" || action === "militaryAccess") && treatyBetween(realm, from, to, "alliance", "vassalage")) return { reason: "already" };
  if (action === "alliance" && treatyBetween(realm, from, to, "vassalage")) return { reason: "already" };
  if ((action === "requestVassal" || action === "offerVassal") && (overlordOf(realm, from) !== null || overlordOf(realm, to) !== null)) return { reason: "vassal" };
  if (action === "breakTreaty" && breakable(realm, from, to).length === 0) return { reason: "noTreaty" };
  if (action === "settleClaims" && disputesBetween(realm, from, to).length === 0) return { reason: "noClaim" };
  if ((action === "demandLand" || action === "ultimatum") && (!landId || landOf(realm, landId).ownerId !== to)) return { reason: "noLand" };
  if ((action === "threaten" || action === "demandLand" || action === "ultimatum" || action === "warning" || action === "demandTribute") && treatyBetween(realm, from, to, "alliance", "vassalage", "truce")) return { reason: "bound" };
  if (action === "integrateVassal") {
    const bond = treatyBetween(realm, from, to, "vassalage");
    if (!bond || bond.parties[0] !== from) return { reason: "notVassal" };
    if (week - bond.start < VASSAL_PATIENCE) return { reason: "rushed" };
    if (scoreBetween(campaign, from, to) < 45) return { reason: "relation" };
  }
  const extra = checkPresence(campaign, from, to, action);
  if (extra) return { reason: extra };
  const last = realm.cooldowns[cooldownKey(action, from, to)];
  const wait = last === undefined ? 0 : last + DIPLOMATIC_ACTIONS[action].cooldown - week;
  if (wait > 0) return { reason: "cooldown", weeks: wait };
  const missing = missingOf(campaign, from, DIPLOMATIC_ACTIONS[action].cost);
  return missing && { reason: "resources", missing };
}

/** Démarches qui demandent des relations officielles, une présence ou un motif. */
function checkPresence(campaign: Campaign, from: KingdomId, to: KingdomId, action: DiplomaticActionId): "noWar" | "noContact" | "noEmbassy" | "hasEmbassy" | "unwelcome" | "noTechs" | "noGrievance" | "isRival" | "notRival" | "already" | null {
  const { realm } = campaign;
  const post = embassyFrom(realm, from, to);
  switch (action) {
    case "establishRelations": return haveContact(realm, from, to) ? "already" : null;
    case "sendAmbassador": return !haveContact(realm, from, to) ? "noContact" : post ? "hasEmbassy" : scoreBetween(campaign, from, to) < -38 ? "unwelcome" : null;
    case "openEmbassy": return post?.kind === "embassy" ? "hasEmbassy" : post ? (scoreBetween(campaign, from, to) < -5 ? "unwelcome" : null) : "noEmbassy";
    case "recallAmbassador": return post ? null : "noEmbassy";
    case "offerAccess": return activeTreaties(realm, from).some(({ kind, parties }) => (kind === "passage" && parties[0] === from && parties[1] === to) || (kind === "militaryAccess" && parties.includes(to)) || (kind === "alliance" && parties.includes(to))) ? "already" : null;
    case "scientificCooperation": return haveContact(realm, from, to) ? null : "noContact";
    case "technologyExchange": return !post ? "noEmbassy" : exchangeable(campaign, from, to) ? null : "noTechs";
    case "demandReparations": return grievancesAgainst(realm, from, to).length > 0 ? null : "noGrievance";
    case "declareRivalry": return isRival(realm, from, to) ? "isRival" : null;
    case "endRivalry": return isRival(realm, from, to) ? null : "notRival";
    case "requestAssistance": return warFor(campaign, from, to) ? null : "noWar";
    case "protest": return !haveContact(realm, from, to) ? "noContact" : grievancesAgainst(realm, from, to).length > 0 ? null : "noGrievance";
    default: return null;
  }
}

/** Une technique contre une autre : chacun donne ce que l'autre pourrait déjà comprendre. */
export function exchangeable(campaign: Campaign, a: KingdomId, b: KingdomId): { given: TechId; received: TechId } | null {
  const [ours, theirs] = [techsOf(campaign, a), techsOf(campaign, b)];
  const lesson = (from: readonly TechId[], to: readonly TechId[]) => TECHNOLOGIES.filter(({ id, requires, mystery }) => from.includes(id) && !to.includes(id) && !mystery && requires.every((other) => to.includes(other))).sort((x, y) => y.tier - x.tier || x.id.localeCompare(y.id))[0]?.id;
  const [given, received] = [lesson(ours, theirs), lesson(theirs, ours)];
  return given && received ? { given, received } : null;
}

export const breakable = (realm: Realm, a: KingdomId, b: KingdomId): readonly Treaty[] =>
  activeTreaties(realm, a).filter((treaty) => involves(treaty, b) && treaty.kind !== "marriage" && !(treaty.kind === "vassalage" && treaty.parties[1] === a));
export const disputesBetween = (realm: Realm, a: KingdomId, b: KingdomId): readonly ProvinceId[] =>
  Object.values(realm.lands).filter(({ ownerId, claims }) => (ownerId === a && claims.includes(b)) || (ownerId === b && claims.includes(a))).map(({ id }) => id);

/** Chance de réussite annoncée, en pour cent : une marge étroite reste incertaine, une marge large ne l'est plus. */
export const chanceFrom = ({ total }: Verdict): number => clamp(Math.round(50 + total * 3.4), 0, 100);

export function verdictFor(campaign: Campaign, from: KingdomId, to: KingdomId, action: DiplomaticActionId, landId: ProvinceId | null = null): Verdict | null {
  const treaty = TREATY_OF[action];
  if (action === "offerVassal") return judgeTreaty(campaign, from, to, "vassalage", true);
  if (treaty) return judgeTreaty(campaign, from, to, treaty);
  if (action === "threaten" || action === "demandLand" || action === "ultimatum") return judgeDemand(campaign, from, to, action, landId);
  if (action === "requestAssistance") return judgeAssistance(campaign, from, to);
  if (action === "protest") {
    const wrong = sum(grievancesAgainst(campaign.realm, from, to).map(({ weight }) => weight));
    return verdictOf([{ id: "relation", points: scoreBetween(campaign, from, to) * 0.6 }, { id: "grievance", points: Math.min(14, wrong * 0.4) }, { id: "strength", points: clamp((strengthOf(campaign, from) / Math.max(1, strengthOf(campaign, to)) - 1) * 10, -14, 16) }, { id: "temper", points: (TEMPERS[kingdomOf(campaign.realm, to).behaviour].trust - 1) * 18 }, { id: "dependence", points: dependencePoints(campaign, from, to, 0.3) }, { id: "pride", points: -4 }]);
  }
  if (action === "demandTribute") {
    const { factors } = judgeDemand(campaign, from, to, "threaten", null);
    return verdictOf([...factors, { id: "pride", points: -14 - landsOf(campaign.realm, to).length * 2 }, { id: "dependence", points: dependencePoints(campaign, from, to, 0.4) }]);
  }
  if (action === "technologyExchange") {
    const deal = exchangeable(campaign, from, to);
    const gain = deal ? (technology(deal.given).tier - technology(deal.received).tier) * 12 : -40;
    return verdictOf([{ id: "relation", points: scoreBetween(campaign, from, to) * 0.7 }, { id: "demand", points: -8 }, { id: "exchange", points: gain }, { id: "temper", points: (TEMPERS[kingdomOf(campaign.realm, to).behaviour].trust - 1) * 14 }, ...standingFactors(campaign, from, to)]);
  }
  if (action === "demandReparations") {
    const [asker, own] = [strengthOf(campaign, from), Math.max(1, strengthOf(campaign, to))];
    const wrong = sum(grievancesAgainst(campaign.realm, from, to).map(({ weight }) => weight));
    return verdictOf([{ id: "strength", points: clamp((asker / own - 1.2) * 20, -36, 36) }, { id: "grievance", points: Math.min(26, wrong * 0.6) }, { id: "council", points: campaign.realm.council.cases.some(({ accuserId, accusedId, outcome }) => accuserId === from && accusedId === to && outcome === "adopted") ? 18 : 0 }, { id: "relation", points: scoreBetween(campaign, from, to) * 0.25 }, { id: "pride", points: -16 }, { id: "temper", points: (1 - TEMPERS[kingdomOf(campaign.realm, to).behaviour].war) * 14 }]);
  }
  if (action === "establishRelations") return verdictOf([{ id: "relation", points: scoreBetween(campaign, from, to) }, { id: "temper", points: (TEMPERS[kingdomOf(campaign.realm, to).behaviour].trust - 1) * 14 }, { id: "need", points: 30 }]);
  if (action === "endRivalry") return verdictOf([{ id: "relation", points: scoreBetween(campaign, from, to) * 0.5 }, { id: "price", points: 16 }, { id: "temper", points: (TEMPERS[kingdomOf(campaign.realm, to).behaviour].trust - 1) * 16 }]);
  if (action === "settleClaims") return verdictOf([{ id: "relation", points: scoreBetween(campaign, from, to) }, { id: "temper", points: (TEMPERS[kingdomOf(campaign.realm, to).behaviour].trust - 1) * 16 }, { id: "price", points: 14 }]);
  return null;
}

/* ---------- Agir ---------- */

export interface DiplomaticOutcome {
  action: DiplomaticActionId;
  /** Vrai quand la démarche a obtenu ce qu'elle demandait. */
  success: boolean;
  /** Changement de la relation. */
  change: number;
  /** Suite d'une menace : l'autre a reculé, tenu bon, ou prépare la guerre. */
  answer: "accepted" | "refused" | "done" | "yielded" | "defiant";
}
export type DiplomaticResult = { ok: true; campaign: Campaign; outcome: DiplomaticOutcome } | { ok: false; refusal: DiplomaticRefusal };

/**
 * Mène une démarche auprès d'un autre royaume. Le résultat dépend du jugement affiché ;
 * le tirage ne départage que les cas serrés.
 */
export function negotiate(campaign: Campaign, from: KingdomId, to: KingdomId, action: DiplomaticActionId, landId: ProvinceId | null = null, treatyId: string | null = null): DiplomaticResult {
  const refusal = checkAction(campaign, from, to, action, landId);
  if (refusal) return { ok: false, refusal };
  const week = thisWeek(campaign);
  const before = scoreBetween(campaign, from, to);
  const verdict = verdictFor(campaign, from, to, action, landId);
  const isWon = verdict === null || realmRandom(campaign.worldSeed, `deal-${week}-${from}-${to}-${action}`).next() * 100 < chanceFrom(verdict);
  const { playerId } = campaign.realm;
  let next = pay(campaign, from, DIPLOMATIC_ACTIONS[action].cost);
  next = withRealm(next, setCooldown(next.realm, cooldownKey(action, from, to), week));
  const mark = (cause: Parameters<typeof remember>[3], amount: number) => (next = withRealm(next, remember(next.realm, from, to, cause, amount)));
  let answer: DiplomaticOutcome["answer"] = isWon ? "accepted" : "refused";
  const treaty = TREATY_OF[action];
  if (treaty) {
    // Signer un traité, c'est déjà se reconnaître.
    if (isWon) next = withRealm(next, openContact(next.realm, from, to, week));
    if (isWon) next = sign(next, treaty, action === "offerVassal" ? [to, from] : [from, to]);
    else mark("refusal", action === "requestVassal" ? -10 : -3);
    if (isWon && treaty === "marriage") next = from !== playerId && to !== playerId ? wedCourts(celebrate(next, from, to), from, to, thisWeek(next)) : celebrate(next, from, to);
    return finish();
  }
  switch (action) {
    case "envoy": {
      const skill = from === playerId ? governorOf(campaign.dynasty).attributes.diplomacy : (kingdomOf(campaign.realm, from).ruler?.attributes.diplomacy ?? 5);
      mark("envoy", 4 + skill * 0.8);
      answer = "done";
      break;
    }
    case "gift":
      mark("gift", 14);
      answer = "done";
      break;
    case "inquire":
      next = withRealm(next, editKingdom(next.realm, to, { knownUntil: week + 18 }));
      answer = "done";
      break;
    case "settleClaims": {
      if (!isWon) {
        mark("refusal", -5);
        break;
      }
      // Chacun renonce : la dispute s'éteint au lieu de se trancher.
      let { realm } = next;
      for (const id of disputesBetween(realm, from, to)) realm = editLand(realm, id, { claims: landOf(realm, id).claims.filter((claimant) => claimant !== from && claimant !== to) });
      next = withRealm(next, remember(realm, from, to, "settlement", 10));
      break;
    }
    case "integrateVassal": {
      const bond = treatyBetween(next.realm, from, to, "vassalage")!;
      next = withRealm(next, endTreaty(next.realm, bond, week, "expired"));
      for (const { id } of landsOf(next.realm, to)) next = transferLand(next, id, from, "inherited");
      answer = "accepted";
      break;
    }
    case "breakTreaty": {
      const options = breakable(next.realm, from, to);
      const broken = options.find(({ id }) => id === treatyId) ?? options[0]!;
      next = breakTreaty(next, broken, from);
      answer = "done";
      break;
    }
    case "establishRelations":
      if (isWon) {
        next = withRealm(next, openContact(next.realm, from, to, week));
        mark("envoy", 4);
      } else mark("refusal", -2);
      break;
    case "sendAmbassador":
    case "openEmbassy":
      next = withRealm(next, openPost(next.realm, from, to, action === "openEmbassy" ? "embassy" : "ambassador", week));
      mark("embassy", action === "openEmbassy" ? 8 : 5);
      answer = "done";
      break;
    case "recallAmbassador":
      next = withRealm(next, report({ ...next.realm, embassies: next.realm.embassies.filter((post) => !(post.from === from && post.to === to)) }, week, "embassyClosed", "diplomacy", { kingdoms: [from, to] }));
      mark("embassy", -12);
      answer = "done";
      break;
    case "offerAccess":
      next = sign(next, "passage", [from, to]);
      mark("gift", 6);
      answer = "done";
      break;
    case "technologyExchange": {
      const deal = exchangeable(next, from, to);
      if (isWon && deal) {
        next = teach(teach(next, to, deal.given), from, deal.received);
        mark("aid", 6);
      } else mark("refusal", -2);
      break;
    }
    case "demandReparations":
      if (isWon) {
        const wrong = sum(grievancesAgainst(next.realm, from, to).map(({ weight }) => weight));
        next = sign(next, "reparations", [to, from], { weekly: clamp(Math.round(wrong * 0.5), 5, 18), weeks: 18 });
        next = withRealm(next, settleGrievances(next.realm, from, to));
        mark("yielded", -6);
      } else mark("demand", -8);
      answer = isWon ? "yielded" : "defiant";
      break;
    case "declareRivalry":
      next = withRealm(next, report({ ...next.realm, rivalries: [...next.realm.rivalries, { by: from, against: to, since: week }] }, week, "rivalryDeclared", "diplomacy", { weight: from === playerId || to === playerId ? 2 : 1, tone: to === playerId ? "bad" : "plain", kingdoms: [from, to] }));
      mark("rivalry", -8);
      answer = "done";
      break;
    case "endRivalry":
      if (isWon) {
        next = withRealm(next, { ...next.realm, rivalries: next.realm.rivalries.filter(({ by, against }) => !((by === from && against === to) || (by === to && against === from))) });
        mark("settlement", 6);
      } else mark("refusal", -2);
      break;
    case "offerResources":
      next = earn(next, to, { food: 250, water: 100 });
      mark("aid", 11);
      next = withRealm(next, shiftTrust(next.realm, from, to, 2));
      answer = "done";
      break;
    case "requestAssistance": {
      const war = warFor(next, from, to);
      if (isWon && war) next = joinWar(next, war.id, to, war.defenders.includes(from) ? "defender" : "attacker");
      else mark("refusal", -3);
      break;
    }
    case "protest":
      // Une protestation entendue ferme la querelle ; ignorée, elle prend toutes les cours à témoin.
      if (isWon) {
        next = withRealm(next, settleGrievances(next.realm, from, to));
        mark("settlement", 5);
      } else {
        mark("protest", -5);
        for (const other of standingKingdoms(next.realm)) if (other.id !== from && other.id !== to && scoreBetween(next, other.id, from) > 0) next = withRealm(next, remember(next.realm, to, other.id, "protest", -3));
      }
      break;
    case "demandTribute":
      mark("tribute", isWon ? -14 : -18);
      next = withRealm(next, aggrieve(next.realm, from, to, "threat", 8, week));
      if (isWon) next = sign(next, "reparations", [to, from], { weekly: clamp(Math.round(kingdomOf(next.realm, to).stocks.gold / 60), 5, 14), weeks: 18 });
      answer = isWon ? "yielded" : "defiant";
      break;
    case "embargo":
      next = toggleEmbargo(next, to);
      answer = "done";
      break;
    case "warning":
      mark("warning", -5);
      // Un avertissement calme ceux qui ne cherchent pas la guerre.
      next = withRealm(next, setCooldown(next.realm, `deterred:${to}:${from}`, week + (TEMPERS[kingdomOf(next.realm, to).behaviour].war > 1.2 ? 4 : 14)));
      answer = "done";
      break;
    case "threaten":
      mark("threat", isWon ? -14 : -20);
      next = withRealm(next, aggrieve(next.realm, from, to, "threat", 10, week));
      if (isWon) next = withRealm(next, setCooldown(next.realm, `deterred:${to}:${from}`, week + 27));
      answer = isWon ? "yielded" : "defiant";
      break;
    case "demandLand":
    case "ultimatum":
      mark(action === "ultimatum" ? "ultimatum" : "demand", isWon ? -16 : -24);
      next = withRealm(next, aggrieve(next.realm, from, to, "threat", action === "ultimatum" ? 16 : 10, week));
      answer = isWon ? "yielded" : "defiant";
      if (isWon) next = transferLand(next, landId!, from, landOf(next.realm, landId!).claims.includes(from) ? "claimed" : "ceded");
      // Refuser un ultimatum donne une raison de guerre à celui qui l'a lancé.
      else if (action === "ultimatum") next = withRealm(next, editLand(next.realm, landId!, { claims: [...new Set([...landOf(next.realm, landId!).claims, from])] }));
      break;
  }
  return finish();

  function finish(): DiplomaticResult {
    // Le motif d'un refus est celui qui a le plus pesé : le joueur peut le lire tel quel.
    const worst = !isWon && verdict ? [...verdict.factors].sort((a, b) => a.points - b.points)[0] : undefined;
    if (worst) next = withRealm(next, decideIn(next.realm, week, to, "refusal", reasonOfFactor(worst.id), from, action));
    return { ok: true, campaign: next, outcome: { action, success: isWon, answer, change: Math.round(scoreBetween(next, from, to) - before) } };
  }
}

/** Relations officielles : la porte des ambassades, des savants et des accords durables. */
export const openContact = (realm: Realm, a: KingdomId, b: KingdomId, week: number): Realm =>
  haveContact(realm, a, b) ? realm : report({ ...realm, contacts: [...realm.contacts, pairKey(a, b)] }, week, "relationsOpened", "diplomacy", { weight: a === realm.playerId || b === realm.playerId ? 2 : 1, tone: "good", kingdoms: [a, b] });
export const openPost = (realm: Realm, from: KingdomId, to: KingdomId, kind: Embassy["kind"], week: number): Realm =>
  report({ ...realm, embassies: [...realm.embassies.filter((post) => !(post.from === from && post.to === to)), { from, to, kind, since: week }] }, week, "embassyOpened", "diplomacy", { weight: from === realm.playerId || to === realm.playerId ? 2 : 1, tone: "good", kingdoms: [from, to], detail: kind });

/** Un mariage entre maisons : des liens, des droits sur la succession, et une date de plus dans la chronique. */
function celebrate(campaign: Campaign, from: KingdomId, to: KingdomId): Campaign {
  const { realm } = campaign;
  const { playerId } = realm;
  if (from !== playerId && to !== playerId) return campaign;
  const other = kingdomOf(realm, from === playerId ? to : from);
  const dynasty = changeStanding(campaign.dynasty, { prestige: 6, legitimacy: 3 });
  return withDynasty(campaign, record(dynasty, thisWeek(campaign), "treaty", 3, [], `${other.name}|marriage`));
}

/* ---------- Propositions reçues ---------- */

export const OFFER_WEEKS = 5;

export function sendOffer(campaign: Campaign, from: KingdomId, content: Campaign["realm"]["offers"][number]["content"]): Campaign {
  const { realm } = campaign;
  if (realm.offers.some((offer) => offer.from === from && offer.content.kind === content.kind)) return campaign;
  const week = thisWeek(campaign);
  const [id, next] = takeRealmId(realm, "offer");
  const isHostile = content.kind === "demand";
  return withRealm(campaign, report({ ...next, offers: [...next.offers, { id, from, week, until: week + OFFER_WEEKS, content }] }, week, isHostile ? "threatened" : "offer", "diplomacy", {
    weight: isHostile || content.kind === "peace" ? 3 : 2, tone: isHostile ? "bad" : "plain", kingdoms: [from], landId: content.kind === "demand" ? content.landId : null, detail: content.kind === "treaty" ? content.treaty : content.kind,
  }));
}

/** Répond à une proposition étrangère, une seule fois. */
export function answerOffer(campaign: Campaign, offerId: string, accept: boolean): Campaign {
  const { realm } = campaign;
  const offer = realm.offers.find(({ id }) => id === offerId);
  if (!offer) return campaign;
  const { playerId } = realm;
  const { from, content } = offer;
  let next = withRealm(campaign, { ...realm, offers: realm.offers.filter(({ id }) => id !== offerId) });
  const mark = (cause: Parameters<typeof remember>[3], amount: number) => (next = withRealm(next, remember(next.realm, playerId, from, cause, amount)));
  switch (content.kind) {
    case "treaty":
      if (!accept) mark("refusal", -4);
      else {
        next = sign(withRealm(next, openContact(next.realm, from, playerId, thisWeek(next))), content.treaty, [from, playerId]);
        if (content.treaty === "marriage") next = celebrate(next, from, playerId);
      }
      break;
    case "peace":
      if (accept) next = makePeace(next, content.warId, content.terms);
      break;
    case "demand":
      if (accept) {
        next = transferLand(next, content.landId, from, landOf(next.realm, content.landId).claims.includes(from) ? "claimed" : "ceded");
        mark("yielded", 16);
      } else {
        mark(content.ultimatum ? "ultimatum" : "demand", content.ultimatum ? -18 : -8);
        next = withRealm(next, aggrieve(next.realm, from, playerId, "threat", content.ultimatum ? 14 : 7, thisWeek(next)));
      }
      break;
    case "callToArms": {
      const war = next.realm.wars.find(({ id }) => id === content.warId);
      if (!war || war.end !== null) break;
      if (accept) next = joinWar(next, war.id, playerId, war.defenders.includes(from) ? "defender" : "attacker");
      else {
        const bond = treatyBetween(next.realm, playerId, from, "alliance", "defensivePact", "vassalage");
        if (bond) next = breakTreaty(next, bond, playerId);
        mark("desertion", -20);
        next = withRealm(next, aggrieve(next.realm, playerId, from, "desertion", 16, thisWeek(next)));
      }
      break;
    }
  }
  return next;
}

/** Une proposition sans réponse est retirée ; seul un appel aux armes ignoré compte comme un refus. */
export function expireOffers(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let next = campaign;
  for (const { id, until, content, from } of campaign.realm.offers) {
    const isStale = (content.kind === "peace" || content.kind === "callToArms") && next.realm.wars.find((war) => war.id === content.warId)?.end !== null;
    const isGone = kingdomOf(next.realm, from).fallenWeek !== null || (content.kind === "demand" && landOf(next.realm, content.landId).ownerId !== next.realm.playerId)
      || (content.kind === "treaty" && (areAtWar(next.realm, from, next.realm.playerId) || treatyBetween(next.realm, from, next.realm.playerId, content.treaty) !== undefined));
    if (isStale || isGone) next = withRealm(next, { ...next.realm, offers: next.realm.offers.filter((offer) => offer.id !== id) });
    else if (week >= until) next = content.kind === "callToArms" ? answerOffer(next, id, false) : withRealm(next, { ...next.realm, offers: next.realm.offers.filter((offer) => offer.id !== id) });
  }
  return next;
}

