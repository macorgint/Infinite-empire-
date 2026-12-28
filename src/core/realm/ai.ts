import { rulesOf } from "@/core/difficulty";
import type { Army, Campaign, KingdomId, Land, PeaceTerm, PriorityId, ProvinceId, Realm, UnitId, War, WarObjective } from "@/core/types";
import type { Random } from "@/core/world/random";
import { earn } from "./accounts";
import { checkRecruit, disbandArmy, mergeArmies, recruit } from "./armies";
import { expectedRatio, forceOf, previewBattle, strengthOf } from "./combat";
import { annex, checkAnnex } from "./conquest";
import { judgeTreaty, negotiate, sendOffer, checkAction, disputesBetween } from "./diplomacy";
import { editArmy, editKingdom, setCooldown, withRealm } from "./edit";
import { TEMPERS } from "./governments";
import { checkWork, orderWork, reachCap, workTerms } from "./governance";
import { armyCosts, foreignBalance } from "./ledger";
import { defencesOf, facilitiesOf, manpowerCap, MANPOWER_GROWTH } from "./lands";
import { halt, orderMarch, findRoute } from "./movement";
import { judgePeace, makePeace, possibleTerms, termPrice } from "./peace";
import {
  alliesOf, areAtWar, areNeighbours, armiesIn, armiesOf, borderLands, clamp, enemiesOf, foreignKingdoms, holderOf, hopsIn, isPlayerSeat, kingdomOf, landOf, landsOf, menIn, openWars,
  overlordOf, realmRandom, nearKingdoms, sideOf, siegeAt, sum, thisWeek, treatyBetween,
} from "./query";
import { dreadOf } from "./dread";
import { haveContact, scoreBetween } from "./relations";
import { assaultRatio, orderAssault, setSiegeTactic, siegeWeeks, wallBonus } from "./sieges";
import { holdCourt } from "./court";
import { answerHunger, larderOf, tellFamine } from "./homeland";
import { decide } from "./decisions";
import { hasPower } from "./science";
import { APPROACHES_OF_BATTLE } from "./tactics";
import { bindingTreaties } from "./treaties";
import { DEPENDENT_FROM, dependencyOf } from "@/core/statecraft/dependency";
import { influenceOn } from "@/core/statecraft/influence";
import { blocDefenders, sharedBlocs } from "@/core/statecraft/state";
import { COMPANY, UNIT_IDS, unitDefinition } from "./units";
import { REDRESS, checkWar, declareWar, justificationOf, scoreFor, warObjectives } from "./wars";
import { wearinessOf } from "./weariness";

/*
 * Les souverains étrangers décident avec les mêmes ordres que le joueur : mêmes prix, mêmes
 * délais, mêmes refus. Leur caractère choisit entre ces ordres ; il ne donne aucun avantage.
 */

/* ---------- Économie des royaumes ---------- */

/** Encaisse une semaine. Une cour sans réserve ne s'endette pas : ses armées en souffrent. */
export function collectIncome(campaign: Campaign, id: KingdomId): Campaign {
  const { gold, food = 0, water = 0, stone = 0, influence = 0, crystals = 0 } = foreignBalance(campaign, id);
  const kingdom = kingdomOf(campaign.realm, id);
  const store = 900 + landsOf(campaign.realm, id).length * 350;
  let next = earn(campaign, id, { gold, food, water, stone, influence, crystals });
  const { stocks } = kingdomOf(next.realm, id);
  // Les coffres et les greniers ont une fin, comme à Memses.
  const capped = { gold: Math.min(store * 2, stocks.gold), food: Math.min(store * 2, stocks.food), water: Math.min(store, stocks.water), stone: Math.min(store, stocks.stone), influence: Math.min(200, stocks.influence), crystals: Math.min(80, stocks.crystals) };
  const target = 62 + (kingdom.crisisUntil !== null ? -20 : 0) - wearinessOf(next.realm, id) * 0.35 + (stocks.gold <= 0 ? -10 : 0) + (stocks.food <= 0 && food < 0 ? -14 : 0);
  next = withRealm(next, editKingdom(next.realm, id, { stocks: capped, stability: Math.round((kingdom.stability + clamp((target - kingdom.stability) * 0.1, -2, 2)) * 10) / 10 }));
  if (stocks.gold <= 0 && gold < 0) for (const army of armiesOf(next.realm, id)) next = withRealm(next, editArmy(next.realm, army.id, { morale: Math.max(10, army.morale - 4) }));
  return tellFamine(campaign, next, id);
}

export function growManpower(realm: Realm, campaign: Campaign, id: KingdomId): Realm {
  // Un pays affamé ne lève plus personne : ses bras restent aux champs.
  if (id !== realm.playerId && larderOf(campaign, id).isHungry) return realm;
  const cap = manpowerCap(campaign, id);
  const { manpower } = kingdomOf(realm, id);
  return editKingdom(realm, id, { manpower: manpower > cap ? Math.max(cap, manpower - cap * 0.02) : Math.min(cap, Math.round((manpower + cap * MANPOWER_GROWTH) * 10) / 10) });
}

/* ---------- Priorités ---------- */

export interface Outlook {
  income: number;
  balance: number;
  strength: number;
  /** Force du voisin le plus inquiétant, rapportée à la sienne. */
  threat: number;
  stability: number;
  weariness: number;
  atWar: boolean;
}

export function outlookOf(campaign: Campaign, id: KingdomId): Outlook {
  const { realm } = campaign;
  const { gold, income } = foreignBalance(campaign, id);
  const strength = Math.max(1, strengthOf(campaign, id));
  const lands = landsOf(realm, id);
  const threat = Math.max(0, ...nearKingdoms(realm, id).filter((other) => scoreBetween(campaign, id, other) < 0 && !treatyBetween(realm, id, other, "truce", "nonAggression")).map((other) => strengthOf(campaign, other) / strength));
  return {
    income, balance: gold, strength, threat, atWar: openWars(realm, id).length > 0, weariness: wearinessOf(realm, id),
    stability: lands.length > 0 ? Math.min(...lands.map((land) => (land.revoltSince !== null ? 0 : land.stability))) : 50,
  };
}

/** Ce qu'un souverain juge le plus urgent : la situation d'abord, son caractère ensuite. */
export function choosePriority(campaign: Campaign, id: KingdomId, outlook = outlookOf(campaign, id)): PriorityId {
  const { realm } = campaign;
  const { behaviour, ambition, stocks, crisisUntil } = kingdomOf(realm, id);
  const temper = TEMPERS[behaviour];
  const { income, balance, threat, stability, weariness, atWar } = outlook;
  const pay = armyCosts(campaign, id).pay / Math.max(1, income);
  const room = reachCap(campaign, id) - landsOf(realm, id).length;
  const scores: Record<PriorityId, number> = {
    recovery: (weariness > 30 ? weariness * 1.4 : 0) + (balance < 0 && stocks.gold < 120 ? 55 : 0) + (crisisUntil !== null ? 25 : 0),
    defence: (atWar ? 45 : 0) + clamp((threat - 1.1) * 35, 0, 50),
    stability: stability < 40 ? 60 - stability * 0.6 : 0,
    expansion: room > 0 && !atWar ? 24 * temper.growth + (ambition === "expandBorders" || ambition === "restoreClaims" ? 12 : 0) : 0,
    military: clamp(0.3 * temper.army - pay, 0, 0.4) * 90 + (ambition === "raiseArmies" ? 12 : 0),
    diplomacy: 18 * temper.trust + (ambition === "controlTrade" || ambition === "keepPeace" ? 10 : 0),
    economy: 22 * temper.build + (balance < 15 ? 10 : 0) + (ambition === "secureWater" ? 6 : 0),
  };
  return (Object.entries(scores) as [PriorityId, number][]).reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0];
}

/* ---------- Décisions ---------- */

/** Réserve qu'une cour garde pour les mauvais jours. */
const RESERVE = 90;
const isAffordable = (campaign: Campaign, id: KingdomId, gold: number) => kingdomOf(campaign.realm, id).stocks.gold >= gold + RESERVE;

/** Lève les troupes que ses installations permettent, sans dépasser ce que son trésor peut nourrir. */
function raiseTroops(campaign: Campaign, id: KingdomId, outlook: Outlook, random: Random): Campaign {
  const { realm } = campaign;
  const { behaviour, priority } = kingdomOf(realm, id);
  const share = (outlook.atWar ? 0.5 : 0.26) * TEMPERS[behaviour].army * rulesOf(campaign).military.effort + (priority === "military" ? 0.1 : 0) + (priority === "defence" ? 0.12 : 0);
  if (armyCosts(campaign, id).pay > outlook.income * share || (outlook.balance < 0 && !outlook.atWar)) return campaign;
  const lands = landsOf(realm, id).filter((land) => checkRecruit(campaign, id, land.id, "infantry", COMPANY) === null);
  const seat = lands.find((land) => land.id === kingdomOf(realm, id).capitalId) ?? lands[0];
  if (!seat) return campaign;
  const { training } = facilitiesOf(campaign, id);
  const troops = armiesOf(realm, id).reduce<Partial<Record<UnitId, number>>>((all, army) => {
    for (const [unit, men] of Object.entries(army.troops) as [UnitId, number][]) all[unit] = (all[unit] ?? 0) + men;
    return all;
  }, {});
  const wishes: UnitId[] = outlook.atWar && training >= 1 && (troops.engineers ?? 0) < 200 && random.chance(0.4) ? ["engineers"] : [];
  wishes.push(...random.shuffle<UnitId>((UNIT_IDS as readonly UnitId[]).filter((unit) => unit !== "infantry" && unit !== "engineers" && unit !== "scouts" && checkRecruit(campaign, id, seat.id, unit, COMPANY) === null)), "infantry");
  for (const unit of wishes) {
    for (const men of [300, 200, 100]) {
      if (!isAffordable(campaign, id, ((unitDefinition(unit).cost.gold ?? 0) * men) / COMPANY)) continue;
      const result = recruit(campaign, id, seat.id, unit, men);
      if (result.ok) return decide(result.campaign, id, "recruit", outlook.atWar ? "defence" : outlook.threat > 1.2 ? "threat" : "ambition", null, unit);
    }
  }
  return campaign;
}

function buildUp(campaign: Campaign, id: KingdomId): Campaign {
  const { realm } = campaign;
  const { ambition, priority } = kingdomOf(realm, id);
  const works = landsOf(realm, id).flatMap((land) => (["develop", "roads", "fortify"] as const).map((work) => ({ land, work })))
    .filter(({ land, work }) => checkWork(campaign, id, land.id, work) === null && isAffordable(campaign, id, workTerms(campaign, land, work).cost.gold ?? 0))
    .map((option) => ({ ...option, worth: worthOfWork(option.land, option.work, priority, ambition === "secureWater") }))
    .sort((a, b) => b.worth - a.worth || a.land.id.localeCompare(b.land.id));
  const best = works[0];
  if (!best) return campaign;
  const result = orderWork(campaign, id, best.land.id, best.work);
  return result.ok ? decide(result.campaign, id, "work", best.work === "fortify" ? "threat" : priority === "stability" ? "unrest" : "wealth", null, `${best.work}|${best.land.name}`) : campaign;
}

const worthOfWork = (land: Land, work: "develop" | "roads" | "fortify", priority: PriorityId, wantsWater: boolean) =>
  work === "develop" ? 40 + land.strategicValue * 0.3 - land.development * 9 + (wantsWater ? land.water * 0.1 : 0)
    : work === "roads" ? 34 - land.infrastructure * 0.4 : (priority === "defence" ? 46 : 14) - land.fort * 9;

const isDeterred = (realm: Realm, id: KingdomId, target: KingdomId, week: number) => (realm.cooldowns[`deterred:${id}:${target}`] ?? 0) > week;

function expand(campaign: Campaign, id: KingdomId, random: Random): Campaign {
  const { realm } = campaign;
  const week = thisWeek(campaign);
  const kingdom = kingdomOf(realm, id);
  if (landsOf(realm, id).length >= Math.min(reachCap(campaign, id), 3 + Math.round(TEMPERS[kingdom.behaviour].growth * 3))) return campaign;
  const near = new Set(landOf(realm, campaign.capital.provinceId).links.map((link) => link.id));
  const [best] = borderLands(realm, id).filter((land) => land.ownerId === null && (week >= rulesOf(campaign).rivals.landRush || !near.has(land.id)) && checkAnnex(campaign, id, land.id) === null)
    .map((land) => ({ land, worth: land.strategicValue + (land.claims.includes(id) ? 30 : 0) + (kingdom.ambition === "secureWater" ? land.water * 0.5 : 0) + influenceOn(campaign, land.id, id) * 0.3 + random.range(0, 25) }))
    .sort((a, b) => b.worth - a.worth);
  if (!best) return campaign;
  const result = annex(campaign, id, best.land.id);
  return result.ok ? decide(result.campaign, id, "expand", best.land.claims.includes(id) ? "claim" : kingdom.ambition === "secureWater" ? "need" : "ambition", null, best.land.name) : campaign;
}

/** Semaines entre un avertissement au joueur et une guerre. */
const NOTICE = 5;
const PEACE_REST = 24;

/** Une frontière que l'on voit de chez soi, sans murs ni armée : seul ce qu'un voisin peut savoir compte. */
const isExposed = ({ realm }: Campaign, id: KingdomId, other: KingdomId): boolean =>
  borderLands(realm, id).some((land) => land.ownerId === other && land.fort === 0 && armiesIn(realm, land.id).length === 0);

/** Cherche une guerre qui vaille la peine. Une cible forte, amie ou protégée décourage. */
function considerWar(campaign: Campaign, id: KingdomId, outlook: Outlook, random: Random): Campaign {
  const { realm } = campaign;
  const week = thisWeek(campaign);
  const kingdom = kingdomOf(realm, id);
  const temper = TEMPERS[kingdom.behaviour];
  const { playerId } = realm;
  const overlord = overlordOf(realm, id);
  const { grace, warlust, margin, warChest, cunning } = rulesOf(campaign).military;
  if (outlook.atWar || week < 18 || outlook.weariness > 12 || kingdom.crisisUntil !== null || outlook.stability < 30 || kingdom.stocks.gold < warChest || (kingdom.lastPeace !== null && week - kingdom.lastPeace < PEACE_REST)) return campaign;
  if (overlord) return campaign;
  // À chaque délibération, l'idée d'une guerre ne vient qu'aux tempéraments qui la cherchent.
  if (!random.chance(0.16 * temper.war * warlust)) return campaign;
  const targets = nearKingdoms(realm, id).flatMap((other) => {
    const rival = kingdomOf(realm, other);
    if (treatyBetween(realm, id, other, "truce", "alliance", "vassalage") || isDeterred(realm, id, other, week)) return [];
    if (other === playerId && (week < grace || landsOf(realm, playerId).length < 2 || realm.wars.some((war) => war.end === null && sideOf(war, playerId)))) return [];
    // On ne part pas en guerre contre la couronne que l'on partage : une union se brise d'abord.
    if (other === playerId && campaign.lineage.unions.some(({ kingdomId, ended }) => kingdomId === id && ended === null)) return [];
    const relation = scoreBetween(campaign, id, other);
    const claimed = landsOf(realm, other).find(({ claims, id: landId }) => claims.includes(id) && !isPlayerSeat(campaign, landId));
    const isWeak = rival.crisisUntil !== null || enemiesOf(realm, other).length > 0;
    // Un empire qui dépasse tous les autres fait peur, et la peur arme ses voisins.
    const greed = -relation + (other === playerId ? dreadOf(campaign, id) : 0) + (claimed ? 25 : 0) + (isWeak && kingdom.behaviour === "opportunistic" ? 30 : isWeak ? 8 : 0) + (kingdom.ambition === "expandBorders" || (kingdom.ambition === "restoreClaims" && claimed) ? 12 : 0) - bindingTreaties(realm, id, other).length * 40 + (other === playerId ? dreadOf(campaign, id) : 0) + (cunning === 2 && isExposed(campaign, id, other) ? 10 : 0) - sharedBlocs(campaign, id, other).length * 35 - (other === playerId ? dependencyOf(campaign, id).score * 0.4 : 0);
    const defenders = [...new Set([other, ...alliesOf(realm, other), ...blocDefenders(campaign, other), ...(overlordOf(realm, other) ? [overlordOf(realm, other)!] : [])])].filter((ally) => ally !== id);
    const ratio = outlook.strength / Math.max(1, sum(defenders.map((ally) => strengthOf(campaign, ally) * (ally === other ? 1 : 0.7))));
    return greed > 24 / temper.war && ratio > clamp(1.45 / temper.war, 1.1, 2.2) * margin ? [{ other, claimed, greed: greed * Math.min(2, ratio) }] : [];
  }).sort((a, b) => b.greed - a.greed);
  const [target] = targets;
  if (!target) return campaign;
  const landId = target.claimed?.id ?? nearestLand(campaign, id, target.other);
  const isSmall = landsOf(realm, target.other).length === 1;
  // Une raison connue vaut mieux qu'une conquête nue : un tort, une condamnation, une terre à rendre.
  const known = warObjectives(realm, id, target.other);
  const cause = target.claimed ? undefined : (["punish", "enforceTreaty", "retaliation", "liberation", "resourceDispute"] as const).map((wanted) => known.find((option) => option.objective === wanted)).find((option) => option !== undefined && (option.objective !== "liberation" || alliesOf(realm, id).includes(landOf(realm, option.landId!).formerOwnerId!)));
  const objective: WarObjective = target.claimed ? "claim" : cause ? cause.objective : isSmall && random.chance(0.5) ? "vassalize" : "conquest";
  const goal = objective === "vassalize" ? null : cause ? cause.landId : landId;
  if (target.other === playerId) {
    // Le joueur est toujours prévenu : une exigence d'abord, la guerre ensuite.
    const warned = realm.cooldowns[`menace:${id}`];
    if (warned === undefined || week - warned > 30) {
      const wanted = landsOf(realm, playerId).filter(({ id: own }) => !isPlayerSeat(campaign, own)).sort((a, b) => (hopsIn(realm, kingdom.capitalId).get(a.id) ?? 9) - (hopsIn(realm, kingdom.capitalId).get(b.id) ?? 9))[0];
      return wanted ? sendOffer(withRealm(campaign, setCooldown(realm, `menace:${id}`, week)), id, { kind: "demand", landId: target.claimed?.id ?? wanted.id, ultimatum: temper.war > 1.2 }) : campaign;
    }
    if (week - warned < NOTICE || objective === "vassalize") return campaign;
  }
  if (checkWar(campaign, id, target.other, objective, goal) !== null) return campaign;
  if (justificationOf(realm, id, target.other, objective, goal) === "none" && temper.war < 1 && target.other !== playerId) {
    const shaken = negotiate(campaign, id, target.other, "threaten");
    return shaken.ok ? shaken.campaign : campaign;
  }
  const result = declareWar(campaign, id, target.other, objective, goal);
  const why = target.claimed ? "claim" as const : cause && cause.objective !== "resourceDispute" ? "grievance" as const : cause ? "need" as const : kingdomOf(realm, target.other).crisisUntil !== null || enemiesOf(realm, target.other).length > 0 ? "weakNeighbour" as const : "ambition" as const;
  return result.ok ? decide(result.campaign, id, "war", why, target.other, objective) : campaign;
}

function nearestLand(campaign: Campaign, id: KingdomId, other: KingdomId): ProvinceId | null {
  const hops = hopsIn(campaign.realm, kingdomOf(campaign.realm, id).capitalId);
  return landsOf(campaign.realm, other).filter((land) => !isPlayerSeat(campaign, land.id)).sort((a, b) => (hops.get(a.id) ?? 9) - (hops.get(b.id) ?? 9) || a.id.localeCompare(b.id))[0]?.id ?? null;
}

/** Un vassal assez fort et assez mécontent reprend sa liberté. */
function considerFreedom(campaign: Campaign, id: KingdomId, outlook: Outlook): Campaign {
  const overlord = overlordOf(campaign.realm, id);
  if (!overlord || outlook.atWar || scoreBetween(campaign, id, overlord) > -22 || outlook.strength < strengthOf(campaign, overlord) * 0.8) return campaign;
  const result = declareWar(campaign, id, overlord, "independence");
  return result.ok ? result.campaign : campaign;
}

/** Semaines entre deux propositions étrangères au joueur : une cour, pas un marché. */
const OFFER_REST = 5;

/** Une armée bien plus faible que celles d'alentour ne se défend pas seule : elle cherche un protecteur. */
const OUTMATCHED = 0.6;
function isOutmatched(campaign: Campaign, id: KingdomId, strength: number): boolean {
  const near = nearKingdoms(campaign.realm, id);
  return near.length > 0 && strength < (sum(near.map((other) => strengthOf(campaign, other))) / near.length) * OUTMATCHED;
}

function negotiateWithOthers(campaign: Campaign, id: KingdomId, outlook: Outlook, random: Random): Campaign {
  const { realm } = campaign;
  const week = thisWeek(campaign);
  const { playerId } = realm;
  const { behaviour, stocks, ambition } = kingdomOf(realm, id);
  const seat = kingdomOf(realm, id).capitalId;
  const dread = dreadOf(campaign, id);
  const isWeak = isOutmatched(campaign, id, outlook.strength);
  const isBound = dependencyOf(campaign, id).score >= DEPENDENT_FROM;
  const others = random.shuffle(Object.values(realm.kingdoms).filter((other) => other.id !== id && other.fallenWeek === null && (hopsIn(realm, seat).get(other.capitalId) ?? 9) <= 6 && !areAtWar(realm, id, other.id)));
  // Une cour qui dépend trop de Nephar cherche d'abord d'autres marchés.
  for (const { id: other } of isBound ? others.toSorted((a, b) => Number(a.id === playerId) - Number(b.id === playerId)) : others) {
    const relation = scoreBetween(campaign, id, other);
    const wants = [
      ...(isBound && other !== playerId ? (["trade"] as const) : []),
      ...(outlook.atWar || isWeak || outlook.threat > 1.2 || (dread > 6 && other !== playerId) ? (["alliance", "defensivePact"] as const) : TEMPERS[behaviour].trust > 1.2 ? (["defensivePact"] as const) : []),
      ...(relation > 20 && haveContact(realm, id, other) && other !== playerId ? (["scientificCooperation"] as const) : []),
      ...(relation > 45 && TEMPERS[behaviour].trust >= 0.9 ? (["alliance", "marriage"] as const) : []),
      "trade" as const, ...(areNeighbours(realm, id, other) ? (["nonAggression"] as const) : []),
    ];
    for (const kind of wants) {
      const treaty = kind === "scientificCooperation" ? "science" as const : kind;
      if (kind === "trade" && behaviour === "isolationist" && ambition !== "controlTrade") continue;
      if (checkAction(campaign, id, other, kind) !== null) continue;
      if (other === playerId) {
        // On ne propose au joueur que ce qu'on accepterait de lui.
        const last = realm.cooldowns["offer:any"] ?? -99;
        const lastOwn = realm.cooldowns[`offer:${id}`] ?? -99;
        if (week < 5 || week - last < OFFER_REST || week - lastOwn < 24 || judgeTreaty(campaign, playerId, id, treaty).total < 4) continue;
        return sendOffer(withRealm(campaign, setCooldown(setCooldown(realm, "offer:any", week), `offer:${id}`, week)), id, { kind: "treaty", treaty });
      }
      if (judgeTreaty(campaign, id, other, treaty).total <= 0 || judgeTreaty(campaign, other, id, treaty).total <= -4) continue;
      const result = negotiate(campaign, id, other, kind);
      if (result.ok) return result.outcome.success ? decide(result.campaign, id, "treaty", kind === "trade" ? (isBound ? "dependence" : "commerce") : enemiesOf(realm, id).some((foe) => enemiesOf(realm, other).includes(foe)) ? "sharedEnemy" : outlook.threat > 1.2 ? "threat" : isWeak ? "weakness" : "friendship", other, treaty) : result.campaign;
    }
    if (stocks.influence > 45 && relation > -25 && relation < 40 && (areNeighbours(realm, id, other) || ambition === "keepPeace")) {
      const action = disputesBetween(realm, id, other).length > 0 && TEMPERS[behaviour].trust >= 1 ? "settleClaims" as const : stocks.gold > 500 && random.chance(0.3) ? "gift" as const : "envoy" as const;
      const result = negotiate(campaign, id, other, action);
      if (result.ok) return result.campaign;
    }
  }
  return campaign;
}

/* ---------- Conduire la guerre ---------- */

/** Rapport de force d'une armée contre tout ce qui garde une province. */
function oddsAt(campaign: Campaign, army: Army, landId: ProvinceId): { field: number; hold: number } {
  const { realm } = campaign;
  const land = landOf(realm, landId);
  const foes = armiesIn(realm, landId).filter(({ kingdomId }) => areAtWar(realm, army.kingdomId, kingdomId));
  const own = [army, ...armiesIn(realm, landId).filter(({ kingdomId, id }) => id !== army.id && kingdomId === army.kingdomId)];
  const attacker = forceOf(campaign, army.kingdomId, own);
  const field = foes.length === 0 ? 9 : expectedRatio(campaign, { landId, attacker, defender: forceOf(campaign, foes[0]!.kingdomId, foes) });
  const garrison = land.occupierId ? 0 : defencesOf(campaign, land).garrison;
  return { field, hold: sum(own.map(({ troops }) => menIn(troops))) / Math.max(60, garrison) };
}

function commandArmies(campaign: Campaign, id: KingdomId): Campaign {
  let next = campaign;
  const week = thisWeek(campaign);
  // Les armées au repos dans une même province n'en font qu'une.
  for (const army of armiesOf(next.realm, id)) {
    const host = armiesOf(next.realm, id).find((other) => other.id !== army.id && other.landId === army.landId && other.route.length === 0 && army.route.length === 0);
    if (host && next.realm.armies[army.id] && next.realm.armies[host.id]) next = menIn(host.troops) >= menIn(army.troops) ? mergeArmies(next, host.id, army.id) : mergeArmies(next, army.id, host.id);
  }
  const wars = openWars(next.realm, id);
  for (const { id: armyId } of armiesOf(next.realm, id)) {
    const { realm } = next;
    const army = realm.armies[armyId]!;
    const here = landOf(realm, army.landId);
    const siege = siegeAt(realm, army.landId);
    if (siege?.attackerId === id) {
      next = manageSiege(next, siege.id, army);
      continue;
    }
    const isEngaged = armiesIn(realm, army.landId).some(({ kingdomId }) => areAtWar(realm, id, kingdomId));
    if (isEngaged || (areAtWar(realm, id, holderOf(here)) && oddsAt(next, army, army.landId).hold >= 1.2)) {
      if (army.route.length > 0) next = halt(next, armyId);
      continue;
    }
    if (wars.length === 0 || week < army.rallyUntil || army.supply < 30 || army.morale < 35) {
      next = goHome(next, army);
      continue;
    }
    const target = pickTarget(next, army, wars);
    if (!target) {
      next = goHome(next, army);
      continue;
    }
    next = chooseApproach(next, army, target);
    if (army.route.at(-1) === target) continue;
    const result = orderMarch(next, armyId, target);
    if (result.ok) next = result.campaign;
  }
  return next;
}

/** Un chef choisit sa façon de combattre selon ce qui l'attend, avec la même estimation que le joueur. */
function chooseApproach(campaign: Campaign, army: Army, target: ProvinceId): Campaign {
  if (rulesOf(campaign).military.cunning === 0) return campaign;
  const { realm } = campaign;
  const land = landOf(realm, target);
  const { fort, garrison } = land.occupierId ? { fort: 0, garrison: 0 } : defencesOf(campaign, land);
  const preview = previewBattle(campaign, army, target, { garrison, bonus: fort === 0 ? 0 : wallBonus(fort, siegeAt(realm, target)?.breach ?? 0) });
  if (!preview) return campaign;
  const options = preview.approaches.filter(({ id }) => id !== "withdraw" || (preview.ratio < 0.4 && hasPower(campaign, army.kingdomId, "rearguard")));
  const best = [...options].sort((a, b) => b.ratio - a.ratio || APPROACHES_OF_BATTLE.indexOf(a.id) - APPROACHES_OF_BATTLE.indexOf(b.id))[0]?.id ?? "balanced";
  return best === army.approach ? campaign : withRealm(campaign, editArmy(realm, army.id, { approach: best }));
}

/** En paix, une armée garde la capitale ou calme une province ; blessée, elle rentre. */
function goHome(campaign: Campaign, army: Army): Campaign {
  const { realm } = campaign;
  const { capitalId } = kingdomOf(realm, army.kingdomId);
  const troubled = landsOf(realm, army.kingdomId).find(({ revoltSince, occupierId }) => revoltSince !== null && !occupierId);
  const seat = holderOf(landOf(realm, capitalId)) === army.kingdomId ? capitalId : landsOf(realm, army.kingdomId).find((land) => holderOf(land) === army.kingdomId)?.id;
  const goal = troubled && army.morale > 40 ? troubled.id : seat;
  if (!goal || army.landId === goal || army.route.at(-1) === goal) return campaign;
  const result = orderMarch(campaign, army.id, goal);
  return result.ok ? result.campaign : campaign;
}

function pickTarget(campaign: Campaign, army: Army, wars: readonly War[]): ProvinceId | null {
  const { realm } = campaign;
  const id = army.kingdomId;
  const enemies = new Set(enemiesOf(realm, id));
  const isShrewd = rulesOf(campaign).military.cunning === 2;
  const goals = new Set(wars.filter((war) => sideOf(war, id) === "attacker").flatMap(({ landId }) => landId ?? []));
  const options = Object.values(realm.lands).flatMap((land) => {
    const holder = holderOf(land);
    const isOwn = land.ownerId === id;
    const intruders = armiesIn(realm, land.id).some(({ kingdomId }) => enemies.has(kingdomId));
    if (!(isOwn && (intruders || (holder && enemies.has(holder)))) && !(holder && enemies.has(holder))) return [];
    // Une ville qui a déjà payé rançon ne vaut plus le voyage.
    if (isPlayerSeat(campaign, land.id) && landsOf(realm, realm.playerId).length > 1) return [];
    const march = findRoute(realm, army, land.id);
    if (!march || march.weeks > 8) return [];
    const { field, hold } = oddsAt(campaign, army, land.id);
    if (field < (isOwn ? 0.9 : 1.1) || (!isOwn && hold < 1.6)) return [];
    const worth = 30 + land.strategicValue * 0.3 + (isOwn ? 45 : 0) + (goals.has(land.id) ? 50 : 0) - (land.fort * 6);
    // Un chef rusé frappe d'abord là où la garde est mince.
    const ease = isShrewd ? clamp(hold / 2.4, 0.75, 1.5) : 1;
    return [{ id: land.id, worth: (worth * ease) / (march.weeks + 1.5) }];
  });
  return options.sort((a, b) => b.worth - a.worth || a.id.localeCompare(b.id))[0]?.id ?? null;
}

function manageSiege(campaign: Campaign, siegeId: string, army: Army): Campaign {
  const siege = campaign.realm.sieges.find((other) => other.id === siegeId)!;
  if (army.supply < 18 || army.morale < 20) return goHome(campaign, army);
  const wanted = (army.troops.engineers ?? 0) >= 100 ? "engines" as const : "blockade" as const;
  const next = siege.tactic === wanted ? campaign : setSiegeTactic(campaign, siegeId, wanted);
  const ratio = assaultRatio(next, siege);
  return ratio > 1.8 || (siegeWeeks(next, siege) > 5 && ratio > 1.4) ? orderAssault(next, siegeId) : next;
}

/* ---------- Finir la guerre ---------- */

/** Clauses qu'un vainqueur peut obtenir : l'objectif d'abord, puis tant que l'autre accepte. */
export function bargain(campaign: Campaign, war: War, by: KingdomId): readonly PeaceTerm[] {
  const other = by === war.attackerId ? war.defenderId : war.attackerId;
  const isWanted = (term: PeaceTerm) => (term.kind === "land" && term.landId === war.landId) || (term.kind === "vassalage" && war.objective === "vassalize") || (term.kind === "independence" && war.objective === "independence") || (term.kind === "breakAlliance" && war.objective === "breakAlliance") || (term.kind === "reparations" && REDRESS.includes(war.objective));
  const options = possibleTerms(campaign, war, by).filter((term) => termPrice(campaign.realm, term, other) > 0 && !(term.kind === "vassalage" && war.objective !== "vassalize"))
    .sort((a, b) => Number(isWanted(b)) - Number(isWanted(a)) || termPrice(campaign.realm, b, other) - termPrice(campaign.realm, a, other));
  const chosen: PeaceTerm[] = [];
  for (const term of options) {
    if (chosen.some(({ kind }) => kind === "vassalage") || (term.kind === "vassalage" && chosen.length > 0)) continue;
    if (chosen.filter(({ kind }) => kind === "land").length >= 2 && term.kind === "land") continue;
    if (judgePeace(campaign, war, other, [...chosen, term]).accepts) chosen.push(term);
  }
  return chosen;
}

const WHITE: readonly PeaceTerm[] = [{ kind: "white" }];

function seekPeace(campaign: Campaign, id: KingdomId): Campaign {
  const { realm } = campaign;
  const week = thisWeek(campaign);
  let next = campaign;
  for (const { id: warId } of openWars(realm, id)) {
    const war = next.realm.wars.find((other) => other.id === warId)!;
    if (war.end !== null || (war.attackerId !== id && war.defenderId !== id) || week - war.start < 5) continue;
    const other = war.attackerId === id ? war.defenderId : war.attackerId;
    const score = scoreFor(next.realm, war, id);
    const tired = wearinessOf(next.realm, id);
    const white = judgePeace(next, war, id, WHITE).accepts;
    if (other === realm.playerId) {
      const last = next.realm.cooldowns[`peace:${warId}`] ?? -99;
      if (week - last < 6 || next.realm.offers.some(({ content }) => content.kind === "peace" && content.warId === warId)) continue;
      let terms: readonly PeaceTerm[] | null = null;
      if (score >= 25) terms = harshTerms(next, war, id, score);
      else if (white && score <= -30) terms = [concession(next, war, id) ?? { kind: "white" }];
      else if (white) terms = WHITE;
      if (terms) next = sendOffer(withRealm(next, setCooldown(next.realm, `peace:${warId}`, week)), id, { kind: "peace", warId, terms });
      continue;
    }
    if (score > 15) {
      const terms = bargain(next, war, id);
      const hasGoal = terms.length > 0;
      if (hasGoal && (score > 45 || tired > 25 || terms.some((term) => term.kind === "land" && term.landId === war.landId) || terms.some(({ kind }) => kind === "vassalage" || kind === "independence" || kind === "breakAlliance") || REDRESS.includes(war.objective))) {
        next = decide(makePeace(next, warId, terms), id, "peace", "victory", other);
        continue;
      }
    }
    if (white && judgePeace(next, war, other, WHITE).accepts) next = decide(makePeace(next, warId, WHITE), id, "peace", score < -15 ? "defeat" : "weariness", other);
  }
  return next;
}

/** Ce qu'un vainqueur demande au joueur, à la mesure de son avantage. */
function harshTerms(campaign: Campaign, war: War, id: KingdomId, score: number): readonly PeaceTerm[] {
  const other = campaign.realm.playerId;
  const chosen: PeaceTerm[] = [];
  let left = score;
  for (const term of [...possibleTerms(campaign, war, id)].sort((a, b) => Number(b.kind === "land" && b.landId === war.landId) - Number(a.kind === "land" && a.landId === war.landId))) {
    const price = termPrice(campaign.realm, term, other);
    if (term.kind === "vassalage" || price <= 0 || price > left || chosen.length >= 2) continue;
    chosen.push(term);
    left -= price;
  }
  return chosen.length > 0 ? chosen : WHITE;
}

function concession(campaign: Campaign, war: War, id: KingdomId): PeaceTerm | null {
  const { playerId } = campaign.realm;
  const options = possibleTerms(campaign, war, id).filter((term) => (term.kind === "land" && term.to === playerId) || (term.kind === "reparations" && term.from === id));
  return options.find((term) => judgePeace(campaign, war, id, [term]).accepts) ?? null;
}

/* ---------- Une semaine de gouvernement ---------- */

/** Fait décider un souverain : une priorité, un ou deux ordres, et ses armées. */
export function govern(campaign: Campaign, id: KingdomId): Campaign {
  const week = thisWeek(campaign);
  const random = realmRandom(campaign.worldSeed, `govern-${id}-${week}`);
  const rank = Number(id.replace(/\D/g, "")) || 0;
  let outlook = outlookOf(campaign, id);
  let next = campaign;
  // Chaque cour délibère à son tour, toutes les trois semaines ; la guerre, elle, n'attend pas.
  const isCouncil = (week + rank) % 3 === 0;
  if (isCouncil || (outlook.atWar && kingdomOf(next.realm, id).priority !== "defence" && kingdomOf(next.realm, id).priority !== "recovery")) {
    next = withRealm(next, editKingdom(next.realm, id, { priority: choosePriority(next, id, outlook) }));
  }
  const { priority, stocks } = kingdomOf(next.realm, id);
  if (stocks.gold < 30 && outlook.balance < 0 && !outlook.atWar) {
    const [smallest] = [...armiesOf(next.realm, id)].sort((a, b) => menIn(a.troops) - menIn(b.troops));
    if (smallest) next = trim(next, smallest);
  }
  if (isCouncil) {
    next = answerHunger(next, id);
    if (priority === "military" || priority === "defence") next = raiseTroops(next, id, outlook, random);
    if (priority === "economy" || priority === "stability" || priority === "recovery") next = buildUp(next, id);
    if (priority === "expansion") next = expand(next, id, random);
    if (priority === "diplomacy" || random.chance(0.35)) next = negotiateWithOthers(next, id, outlook, random);
    if (priority !== "recovery" && random.chance(0.5)) next = raiseTroops(next, id, outlook, random);
    if (kingdomOf(next.realm, id).stocks.gold > 900) next = buildUp(next, id);
    if (priority !== "recovery" && priority !== "stability") next = considerWar(next, id, outlook, random);
    next = holdCourt(considerFreedom(next, id, outlook), id, random);
  } else if (outlook.atWar) next = raiseTroops(next, id, outlook, random);
  outlook = { ...outlook, atWar: openWars(next.realm, id).length > 0 };
  next = commandArmies(next, id);
  return outlook.atWar ? seekPeace(next, id) : next;
}

/** Une armée trop chère est réduite, pas effacée : on ne renvoie que ce que le trésor ne peut plus nourrir. */
function trim(campaign: Campaign, army: Army): Campaign {
  if (armiesOf(campaign.realm, army.kingdomId).length > 1) return disbandArmy(campaign, army.id);
  const troops = Object.fromEntries(Object.entries(army.troops).map(([unit, men]) => [unit, Math.floor(men * 0.8)]));
  const kingdom = kingdomOf(campaign.realm, army.kingdomId);
  return withRealm(campaign, editKingdom(editArmy(campaign.realm, army.id, { troops }), kingdom.id, { manpower: kingdom.manpower + menIn(army.troops) - menIn(troops) }));
}

export function governAll(campaign: Campaign): Campaign {
  return foreignKingdoms(campaign.realm).reduce((next, { id }) => (kingdomOf(next.realm, id).fallenWeek === null ? govern(next, id) : next), campaign);
}
