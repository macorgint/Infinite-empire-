import type { Army, Campaign, KingdomId, ProvinceId, Realm, Siege, SiegeDefence, SiegeTactic, War } from "@/core/types";
import { canPay, pay } from "./accounts";
import { expectedRatio, fight, forceOf, hasBarrier, retreat, type ClashResult } from "./combat";
import { isRansomed, occupy, ransomCapital, transferLand } from "./conquest";
import { editArmy, editLand, report, takeRealmId, withRealm } from "./edit";
import { defencesOf } from "./lands";
import {
  areAtWar, armiesIn, clamp, holderOf, isPlayerSeat, landOf, menIn, nameOfKingdom, sideOf, siegeAt, sum, thisWeek, warBetween,
} from "./query";
import { countBattle, countLand, honourBattle } from "./wars";
import { tire } from "./weariness";
import { siegePowerOf, scaleTroops } from "./units";

/* ---------- Conséquences d'un combat ---------- */

/** Inscrit un combat dans la guerre : score, pertes, lassitude, nouvelles et repli du vaincu. */
function settleBattle(campaign: Campaign, { battle }: ClashResult, war: War | null): Campaign {
  const week = thisWeek(campaign);
  const { attacker, defender, winner, landId } = battle;
  const [won, lost] = winner === "attacker" ? [attacker, defender] : [defender, attacker];
  const scale = Math.min(1.5, (won.before + lost.before) / 2000);
  let next = campaign;
  let { realm } = next;
  const { playerId } = realm;
  if (war) {
    const side = won.kingdomId ? sideOf(war, won.kingdomId) : null;
    const losses = Object.fromEntries([attacker, defender].filter(({ kingdomId }) => kingdomId).map(({ kingdomId, before, after }) => [kingdomId!, before - after]));
    if (side) realm = countBattle(realm, war.id, side, 5 + scale * 9, losses, won.kingdomId);
  }
  for (const { kingdomId, before, after } of [attacker, defender]) if (kingdomId) realm = tire(realm, kingdomId, "losses", (before - after) / 130);
  if (lost.kingdomId) realm = tire(realm, lost.kingdomId, "failures", 1.5 + scale * 2);
  const parties = [attacker, defender].flatMap(({ kingdomId }) => kingdomId ?? []);
  const isOurs = parties.includes(playerId);
  const isVictory = won.kingdomId === playerId;
  realm = report(realm, week, isOurs ? (isVictory ? "battleWon" : "battleLost") : "battleAbroad", "military", { weight: isOurs ? 3 : 1, tone: isOurs ? (isVictory ? "good" : "bad") : "plain", kingdoms: parties, landId, detail: battle.id });
  next = withRealm(next, realm);
  if (isOurs && battle.kind !== "militia") {
    const enemy = parties.find((id) => id !== playerId);
    next = honourBattle(next, landOf(realm, landId).name, enemy ? nameOfKingdom(realm, enemy) : "", isVictory, scale);
  }
  return next;
}

const retreatAll = (campaign: Campaign, armies: readonly Army[]): Campaign => armies.reduce((next, { id }) => retreat(next, id), campaign);

/* ---------- Batailles rangées ---------- */

/** Livre toutes les batailles de la semaine : une par province où deux ennemis se font face. */
export function resolveBattles(campaign: Campaign, arrived: ReadonlyMap<string, ProvinceId>): Campaign {
  let next = campaign;
  const places = [...new Set(Object.values(campaign.realm.armies).map(({ landId }) => landId))].sort();
  for (const landId of places) {
    // Plusieurs guerres peuvent se croiser dans une même province.
    for (let round = 0; round < 3; round++) {
      const { realm } = next;
      const present = armiesIn(realm, landId);
      const pair = present.flatMap((a) => present.filter((b) => a.id < b.id && areAtWar(realm, a.kingdomId, b.kingdomId)).map((b) => [a, b] as const))[0];
      if (!pair) break;
      const war = warBetween(realm, pair[0].kingdomId, pair[1].kingdomId)!;
      const sides = { attacker: present.filter(({ kingdomId }) => sideOf(war, kingdomId) === "attacker"), defender: present.filter(({ kingdomId }) => sideOf(war, kingdomId) === "defender") };
      const land = landOf(realm, landId);
      const holder = holderOf(land);
      const holderSide = holder ? sideOf(war, holder) : null;
      // Celui qui tient la terre se défend ; en terre libre, c'est le premier arrivé.
      const newcomers = sides.attacker.every(({ id }) => arrived.has(id)) ? "attacker" : "defender";
      const aggressor = holderSide ? (holderSide === "attacker" ? "defender" as const : "attacker" as const) : newcomers;
      const [assailants, holders] = aggressor === "attacker" ? [sides.attacker, sides.defender] : [sides.defender, sides.attacker];
      const lead = (armies: readonly Army[]) => armies.reduce((best, army) => (menIn(army.troops) > menIn(best.troops) ? army : best)).kingdomId;
      // Une garnison assiégée sort épauler l'armée de secours.
      const siege = siegeAt(realm, landId);
      const helps = siege && holder === siege.defenderId && !land.occupierId ? Math.round(land.garrison * 0.5) : 0;
      const attack = forceOf(next, lead(assailants), assailants);
      const defence = forceOf(next, lead(holders), holders, helps);
      const crossing = assailants.some(({ id }) => arrived.has(id) && hasBarrier(realm, arrived.get(id)!, landId));
      const result = fight(next, { kind: "field", landId, warId: war.id, attacker: attack, defender: defence, crossing });
      next = settleBattle(result.campaign, result, war);
      next = retreatAll(next, result.battle.winner === "attacker" ? holders : assailants);
    }
  }
  return next;
}

/* ---------- Terres libres prises par la force ---------- */

export function seizeFreeLands(campaign: Campaign): Campaign {
  let next = campaign;
  for (const { id } of Object.values(campaign.realm.armies)) {
    const army = next.realm.armies[id];
    if (!army || army.order !== "seize" || army.route.length > 0) continue;
    const land = landOf(next.realm, army.landId);
    const isShared = armiesIn(next.realm, land.id).some(({ kingdomId, order }) => kingdomId !== army.kingdomId && order === "seize");
    if (land.ownerId !== null || land.occupierId !== null || isShared) {
      next = withRealm(next, editArmy(next.realm, id, { order: null }));
      continue;
    }
    const result = fight(next, { kind: "militia", landId: land.id, warId: null, attacker: forceOf(next, army.kingdomId, [army]), defender: forceOf(next, null, [], land.garrison) });
    next = settleBattle(result.campaign, result, null);
    if (result.battle.winner === "attacker") next = transferLand(next, land.id, army.kingdomId, "seized");
    else next = retreat(withRealm(next, editLand(next.realm, land.id, { garrison: result.garrison })), id);
  }
  return next;
}

/* ---------- Sièges ---------- */

/** Vivres perdus chaque semaine par les assiégés. */
export function storesLoss(realm: Realm, siege: Siege, fort: number): number {
  const { water, fertility } = landOf(realm, siege.landId);
  const reserve = 3.5 + fort * 1.3 + water / 60 + fertility / 100;
  return Math.round((100 / reserve) * (siege.tactic === "blockade" ? 1.25 : 0.85) * (siege.defence === "ration" ? 0.7 : 1));
}

const besiegers = (realm: Realm, { landId, attackerId, warId }: Siege): readonly Army[] => {
  const war = realm.wars.find(({ id }) => id === warId);
  const side = war && sideOf(war, attackerId);
  return war ? armiesIn(realm, landId).filter(({ kingdomId }) => sideOf(war, kingdomId) === side) : [];
};

/** Brèche ouverte chaque semaine par les assiégeants. */
export function breachGain(realm: Realm, siege: Siege, fort: number): number {
  const power = sum(besiegers(realm, siege).map(({ troops }) => siegePowerOf(troops)));
  return Math.round(Math.min(45, (power * 2) / (1 + fort)) * (siege.tactic === "engines" ? 1 : 0.35));
}

/** Semaines avant que la place ne cède, si rien ne change. */
export function siegeWeeks(campaign: Campaign, siege: Siege): number {
  const { fort } = defencesOf(campaign, landOf(campaign.realm, siege.landId));
  return Math.max(1, Math.min(Math.ceil(siege.stores / Math.max(1, storesLoss(campaign.realm, siege, fort))), Math.ceil((100 - siege.breach) / Math.max(1, breachGain(campaign.realm, siege, fort)))));
}

/** Avantage que les remparts donnent encore aux défenseurs, en pour cent. */
export const wallBonus = (fort: number, breach: number): number => (40 + fort * 35) * (1 - breach / 110);

/** La place est prise : occupation, ou rançon si c'est Memses. */
function capture(campaign: Campaign, landId: ProvinceId, by: KingdomId, war: War, violence: number): Campaign {
  const week = thisWeek(campaign);
  const land = landOf(campaign.realm, landId);
  const loser = holderOf(land)!;
  if (isPlayerSeat(campaign, landId)) {
    let next = ransomCapital(campaign, by);
    const side = sideOf(war, by)!;
    next = withRealm(next, countBattle(next.realm, war.id, side, 35, {}, null));
    return retreatAll(next, armiesIn(next.realm, landId).filter(({ kingdomId }) => areAtWar(next.realm, kingdomId, next.realm.playerId)));
  }
  let next = occupy(campaign, landId, by, violence);
  let { realm } = next;
  const isFreed = landOf(realm, landId).occupierId === null;
  realm = countLand({ ...realm, sieges: realm.sieges.filter((siege) => siege.landId !== landId) }, war.id, by);
  realm = tire(realm, loser, "failures", 4);
  const isOurs = by === realm.playerId || loser === realm.playerId || land.ownerId === realm.playerId;
  const isGood = by === realm.playerId || (isFreed && land.ownerId === realm.playerId);
  realm = report(realm, week, isGood ? "landTaken" : isOurs ? "landLost" : "landTakenAbroad", "military", { weight: isOurs ? 3 : 1, tone: isGood ? "good" : isOurs ? "bad" : "plain", kingdoms: [by, loser], landId, detail: isFreed ? "freed" : "occupied" });
  next = withRealm(next, realm);
  return next;
}

/** Fait avancer tous les sièges : ouverture, brèche, famine, assaut et levée. */
export function advanceSieges(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let next = campaign;
  // Un siège sans assiégeant est levé.
  for (const siege of campaign.realm.sieges) {
    const war = campaign.realm.wars.find(({ id }) => id === siege.warId);
    const holder = holderOf(landOf(next.realm, siege.landId));
    if (war?.end === null && besiegers(next.realm, siege).length > 0 && holder && areAtWar(next.realm, siege.attackerId, holder)) continue;
    const isOurs = siege.attackerId === next.realm.playerId || siege.defenderId === next.realm.playerId;
    next = withRealm(next, { ...next.realm, sieges: next.realm.sieges.filter(({ id }) => id !== siege.id) });
    if (isOurs) next = withRealm(next, report(next.realm, week, "siegeLifted", "military", { weight: 2, tone: siege.defenderId === next.realm.playerId ? "good" : "bad", kingdoms: [siege.attackerId, siege.defenderId], landId: siege.landId }));
  }
  const places = [...new Set(Object.values(next.realm.armies).map(({ landId }) => landId))].sort();
  for (const landId of places) {
    const { realm } = next;
    const land = landOf(realm, landId);
    const holder = holderOf(land);
    if (!holder) continue;
    const lead = armiesIn(realm, landId).filter(({ kingdomId, route }) => route.length === 0 && areAtWar(realm, kingdomId, holder)).sort((a, b) => menIn(b.troops) - menIn(a.troops))[0];
    if (!lead || armiesIn(realm, landId).some(({ kingdomId }) => areAtWar(realm, kingdomId, lead.kingdomId))) continue;
    if (isPlayerSeat(next, landId) && isRansomed(realm, week)) continue;
    const war = warBetween(realm, lead.kingdomId, holder)!;
    const { fort, garrison } = land.occupierId ? { fort: 0, garrison: 0 } : defencesOf(next, land);
    const existing = siegeAt(realm, landId);
    // Sans remparts, ou presque sans garde, la province tombe après un simple combat.
    if (garrison < 25) {
      next = capture(next, landId, lead.kingdomId, war, 10);
      continue;
    }
    const attackers = armiesIn(realm, landId).filter(({ kingdomId }) => sideOf(war, kingdomId) === sideOf(war, lead.kingdomId));
    const isAssault = attackers.some(({ order }) => order === "assault");
    if (fort === 0 || isAssault) {
      const breach = existing?.breach ?? 0;
      const result = fight(next, {
        kind: "assault", landId, warId: war.id, attacker: forceOf(next, lead.kingdomId, attackers), defender: forceOf(next, holder, [], garrison), walls: fort === 0 ? 0 : wallBonus(fort, breach),
      });
      next = settleBattle(result.campaign, result, war);
      if (result.battle.winner === "attacker") next = capture(next, landId, lead.kingdomId, war, 22);
      else {
        next = withRealm(next, editLand(next.realm, landId, { garrison: result.garrison }));
        // Un assaut manqué laisse les assiégeants devant les murs, sauf s'ils sont brisés.
        if (fort === 0) next = retreatAll(next, attackers);
      }
      continue;
    }
    if (!existing) {
      const [id, counted] = takeRealmId(realm, "siege");
      const engines = sum(attackers.map(({ troops }) => troops.engineers ?? 0));
      const siege: Siege = { id, landId, warId: war.id, attackerId: lead.kingdomId, defenderId: holder, start: week, breach: 0, stores: 100, tactic: engines >= 100 ? "engines" : "blockade", defence: "hold" };
      const isOurs = lead.kingdomId === realm.playerId || holder === realm.playerId;
      next = withRealm(next, report({ ...counted, sieges: [...counted.sieges, siege] }, week, "siegeBegun", "military", { weight: isOurs ? 3 : 1, tone: holder === realm.playerId ? "bad" : "plain", kingdoms: [lead.kingdomId, holder], landId }));
      continue;
    }
    const breach = clamp(existing.breach + breachGain(realm, existing, fort), 0, 100);
    const stores = clamp(existing.stores - storesLoss(realm, existing, fort), 0, 100);
    const isHarassed = existing.defence === "harass";
    let after = editLand({ ...realm, sieges: realm.sieges.map((siege) => (siege.id === existing.id ? { ...siege, breach, stores } : siege)) }, landId, {
      garrison: Math.round(land.garrison * (existing.defence === "ration" ? 0.96 : isHarassed ? 0.95 : 0.98)), stability: clamp(land.stability - 1, 8, 100),
    });
    for (const army of attackers) after = editArmy(after, army.id, { troops: scaleTroops(army.troops, isHarassed ? 0.975 : 0.992), morale: clamp(army.morale - (isHarassed ? 4 : 1), 10, 100) });
    next = withRealm(next, after);
    if (breach >= 100 || stores <= 0) next = capture(next, landId, lead.kingdomId, war, breach >= 100 ? 18 : 8);
  }
  return next;
}

export const setSiegeTactic = (campaign: Campaign, siegeId: string, tactic: SiegeTactic): Campaign =>
  withRealm(campaign, { ...campaign.realm, sieges: campaign.realm.sieges.map((siege) => (siege.id === siegeId ? { ...siege, tactic } : siege)) });
export const setSiegeDefence = (campaign: Campaign, siegeId: string, defence: SiegeDefence): Campaign =>
  withRealm(campaign, { ...campaign.realm, sieges: campaign.realm.sieges.map((siege) => (siege.id === siegeId ? { ...siege, defence } : siege)) });

/** Chances d'un assaut immédiat : rapport de force attendu, murs compris. */
export function assaultRatio(campaign: Campaign, siege: Siege): number {
  const { realm } = campaign;
  const land = landOf(realm, siege.landId);
  const { fort, garrison } = defencesOf(campaign, land);
  return expectedRatio(campaign, { landId: siege.landId, attacker: forceOf(campaign, siege.attackerId, besiegers(realm, siege)), defender: forceOf(campaign, siege.defenderId, [], garrison), walls: wallBonus(fort, siege.breach) });
}

export const orderAssault = (campaign: Campaign, siegeId: string): Campaign => {
  const siege = campaign.realm.sieges.find(({ id }) => id === siegeId);
  if (!siege) return campaign;
  return withRealm(campaign, besiegers(campaign.realm, siege).filter(({ kingdomId }) => kingdomId === siege.attackerId).reduce((realm, { id }) => editArmy(realm, id, { order: "assault" }), campaign.realm));
};

export const TERMS_COST = { influence: 10, gold: 60 } as const;
/** Les assiégés écoutent une offre quand la faim gagne et qu'aucun secours n'est possible. */
export function acceptsTerms(campaign: Campaign, siege: Siege): boolean {
  const { garrison } = defencesOf(campaign, landOf(campaign.realm, siege.landId));
  const men = sum(besiegers(campaign.realm, siege).map(({ troops }) => menIn(troops)));
  return (siege.stores <= 55 || siege.breach >= 50) && men >= garrison * 2.5;
}

/** Négocie la reddition : la ville ouvre ses portes sans pillage. */
export function offerTerms(campaign: Campaign, siegeId: string): { ok: true; campaign: Campaign } | { ok: false; reason: "refused" | "resources" } {
  const siege = campaign.realm.sieges.find(({ id }) => id === siegeId);
  if (!siege || !acceptsTerms(campaign, siege)) return { ok: false, reason: "refused" };
  if (!canPay(campaign, siege.attackerId, TERMS_COST)) return { ok: false, reason: "resources" };
  const war = campaign.realm.wars.find(({ id }) => id === siege.warId)!;
  const next = capture(pay(campaign, siege.attackerId, TERMS_COST), siege.landId, siege.attackerId, war, 0);
  return { ok: true, campaign: next };
}
