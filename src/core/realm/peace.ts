import { record, withDynasty } from "@/core/dynasty/edit";
import { changeStanding } from "@/core/dynasty/standing";
import type { Campaign, KingdomId, Land, PeaceTerm, Realm, War } from "@/core/types";
import { releaseOccupied, transferLand } from "./conquest";
import { editArmy, editKingdom, editWar, report, withRealm } from "./edit";
import { TEMPERS } from "./governments";
import { alliesOf, clamp, holderOf, isPlayerSeat, kingdomOf, landOf, landsOf, nameOfKingdom, overlordOf, sideOf, sum, thisWeek, treatyBetween } from "./query";
import { remember } from "./relations";
import { strengthOf } from "./combat";
import { settleRoutes, sign, endTreaty, mayEnter } from "./treaties";
import { REDRESS, scoreFor } from "./wars";
import { wearinessOf } from "./weariness";

/** Poids d'une province dans une négociation, en points de guerre. */
export function landPrice(realm: Realm, land: Land, buyer: KingdomId): number {
  const isSeat = land.ownerId !== null && kingdomOf(realm, land.ownerId).capitalId === land.id;
  const isLast = land.ownerId !== null && landsOf(realm, land.ownerId).length === 1;
  const base = 14 + land.strategicValue * 0.18 + land.development * 5 + (isSeat ? 14 : 0) + (isLast ? 20 : 0);
  // Une terre déjà perdue, ou réclamée de longue date, se cède plus facilement.
  return Math.round(base * (land.occupierId === buyer || (land.occupierId !== null && land.formerOwnerId === buyer) ? 0.75 : 1.5) * (land.claims.includes(buyer) ? 0.75 : 1));
}

/** Ce que coûte une clause à celui qui l'accepte ; négatif quand elle lui profite. */
export function termPrice(realm: Realm, term: PeaceTerm, payer: KingdomId): number {
  const signed = (price: number, victim: KingdomId) => (victim === payer ? price : -price);
  switch (term.kind) {
    case "white":
      return 0;
    case "land": {
      const land = landOf(realm, term.landId);
      return land.ownerId === null ? 0 : signed(landPrice(realm, land, term.to), term.to === payer ? "" : payer);
    }
    case "reparations":
      return signed(Math.round((term.weekly * term.weeks) / 14), term.from);
    case "vassalage":
      return signed(34 + landsOf(realm, term.vassalId).length * 8, term.vassalId);
    case "independence":
      return term.vassalId === payer ? -20 : 20;
    case "breakAlliance":
      return signed(16, term.fromId);
  }
}

export interface PeaceFactor {
  id: "score" | "weariness" | "strength" | "temper" | "length" | "terms" | "otherWars" | "excess" | "redress";
  points: number;
}

export interface PeaceVerdict {
  accepts: boolean;
  /** Au-dessus de zéro, l'offre est acceptée. */
  total: number;
  factors: readonly PeaceFactor[];
}

/**
 * Ce qu'un royaume pense d'une offre de paix : la situation réelle décide, pas le hasard.
 * Le même jugement sert à l'interface et aux royaumes.
 */
export function judgePeace(campaign: Campaign, war: War, judge: KingdomId, terms: readonly PeaceTerm[]): PeaceVerdict {
  const { realm } = campaign;
  const other = judge === war.attackerId ? war.defenderId : war.attackerId;
  const score = scoreFor(realm, war, judge);
  const [own, theirs] = [strengthOf(campaign, judge), strengthOf(campaign, other)];
  const weeks = thisWeek(campaign) - war.start;
  const temper = judge === realm.playerId ? 1 : TEMPERS[kingdomOf(realm, judge).behaviour].war;
  const factors: PeaceFactor[] = [
    { id: "score", points: Math.round(-score * (score < 0 ? 1 : 0.7)) },
    { id: "weariness", points: Math.round(wearinessOf(realm, judge) * 0.45) },
    { id: "strength", points: Math.round(clamp((theirs / Math.max(1, own) - 1) * 10, -14, 16)) },
    { id: "temper", points: Math.round((1 - temper) * 12) },
    // Personne ne signe le premier jour, et personne ne veut se battre pour toujours.
    { id: "length", points: weeks < 5 ? (weeks - 5) * 4 : Math.min(18, Math.round((weeks - 5) * 0.6)) },
    { id: "otherWars", points: realm.wars.filter((candidate) => candidate.end === null && candidate.id !== war.id && sideOf(candidate, judge)).length * 10 },
    // Une petite victoire ne donne pas droit à un empire.
    { id: "excess", points: -40 * Math.max(0, terms.filter((term) => term.kind === "land" && landOf(realm, term.landId).ownerId === judge).length - landLimit(-score)) },
    // Réparer un tort connu coûte moins que céder à la force seule.
    { id: "redress", points: REDRESS.includes(war.objective) && judge === war.defenderId && terms.some(({ kind }) => kind === "reparations") && !terms.some(({ kind }) => kind === "land") ? 8 : 0 },
    { id: "terms", points: -sum(terms.map((term) => termPrice(realm, term, judge))) },
  ];
  const kept = factors.filter(({ points }) => points !== 0);
  const total = sum(kept.map(({ points }) => points));
  return { accepts: total > 0, total, factors: kept };
}

/** Provinces qu'un avantage de guerre permet d'exiger. */
export const landLimit = (score: number): number => (score < 20 ? 1 : score < 55 ? 2 : score < 80 ? 3 : 4);

/** Clauses qu'un belligérant peut mettre sur la table. */
export function possibleTerms(campaign: Campaign, war: War, by: KingdomId): readonly PeaceTerm[] {
  const { realm } = campaign;
  const other = by === war.attackerId ? war.defenderId : war.attackerId;
  const near = (land: Land, to: KingdomId) => land.occupierId === to || land.claims.includes(to) || land.links.some(({ id }) => landOf(realm, id).ownerId === to);
  const take = landsOf(realm, other).filter((land) => !isPlayerSeat(campaign, land.id) && near(land, by)).map((land): PeaceTerm => ({ kind: "land", landId: land.id, to: by }));
  const give = landsOf(realm, by).filter((land) => !isPlayerSeat(campaign, land.id) && near(land, other)).map((land): PeaceTerm => ({ kind: "land", landId: land.id, to: other }));
  const demand: PeaceTerm[] = [
    { kind: "reparations", from: other, weekly: 12, weeks: 27 },
    ...(overlordOf(realm, other) === null && overlordOf(realm, by) === null ? [{ kind: "vassalage" as const, overlordId: by, vassalId: other }] : []),
    ...alliesOf(realm, other).filter((id) => id !== by).map((withId): PeaceTerm => ({ kind: "breakAlliance", withId, fromId: other })),
    ...(overlordOf(realm, by) === other ? [{ kind: "independence" as const, vassalId: by }] : []),
  ];
  const offer: PeaceTerm[] = [{ kind: "reparations", from: by, weekly: 12, weeks: 27 }, ...(overlordOf(realm, by) === null && overlordOf(realm, other) === null ? [{ kind: "vassalage" as const, overlordId: other, vassalId: by }] : [])];
  // Libérer une terre, c'est la rendre à celui qui l'a perdue.
  const freed = war.landId && war.objective === "liberation" && by === war.attackerId ? landOf(realm, war.landId) : null;
  const free: PeaceTerm[] = freed?.formerOwnerId && freed.ownerId === other ? [{ kind: "land", landId: freed.id, to: freed.formerOwnerId }] : [];
  return [...free, ...take, ...demand, ...give, ...offer];
}

/** Un belligérant principal signe pour tout son camp. */
export function makePeace(campaign: Campaign, warId: string, terms: readonly PeaceTerm[]): Campaign {
  const war = campaign.realm.wars.find(({ id }) => id === warId);
  if (!war || war.end !== null) return campaign;
  const week = thisWeek(campaign);
  const { playerId } = campaign.realm;
  const burden = sum(terms.map((term) => termPrice(campaign.realm, term, war.defenderId)));
  const victor = burden > 0 ? "attacker" as const : burden < 0 ? "defender" as const : null;
  let next = campaign;
  // Les provinces changent de mains avant la fin de la guerre : l'occupation devient possession.
  for (const term of terms) {
    if (term.kind !== "land") continue;
    const land = landOf(next.realm, term.landId);
    if (land.ownerId !== null && land.ownerId !== term.to) next = transferLand(next, term.landId, term.to, land.claims.includes(term.to) ? "claimed" : land.occupierId === term.to ? "conquered" : "ceded");
  }
  let realm = editWar(next.realm, warId, { end: week, outcome: terms, victor });
  realm = releaseOccupied(realm);
  for (const id of [...war.attackers, ...war.defenders]) if (kingdomOf(realm, id).fallenWeek === null) realm = editKingdom(realm, id, { lastPeace: week });
  next = withRealm(next, realm);
  for (const attacker of war.attackers) {
    for (const defender of war.defenders) {
      if (kingdomOf(next.realm, attacker).fallenWeek !== null || kingdomOf(next.realm, defender).fallenWeek !== null) continue;
      next = sign(next, "truce", [attacker, defender]);
      next = withRealm(next, remember(next.realm, attacker, defender, "settlement", victor === null ? 12 : 5));
    }
  }
  for (const term of terms) next = applyTerm(next, term, week);
  next = withRealm(next, sendHome(next.realm));
  const { attackerId, defenderId } = war;
  const isOurs = attackerId === playerId || defenderId === playerId;
  next = withRealm(next, report(next.realm, week, "peace", "diplomacy", { weight: isOurs ? 3 : 2, tone: isOurs ? "good" : "plain", kingdoms: [attackerId, defenderId], detail: warId }));
  if (isOurs) {
    const side = attackerId === playerId ? "attacker" : "defender";
    const result = victor === null ? "white" : victor === side ? "won" : "lost";
    const dynasty = changeStanding(next.dynasty, result === "won" ? { prestige: 10, legitimacy: 4 } : result === "lost" ? { prestige: -6, legitimacy: -5 } : { reputation: 1 });
    next = withDynasty(next, record(dynasty, week, "peace", 3, [], `${nameOfKingdom(next.realm, attackerId === playerId ? defenderId : attackerId)}|${result}`));
  }
  return settleRoutes(next);
}

function applyTerm(campaign: Campaign, term: PeaceTerm, week: number): Campaign {
  const { realm } = campaign;
  const isStanding = (id: KingdomId) => kingdomOf(realm, id).fallenWeek === null;
  switch (term.kind) {
    case "reparations": {
      const war = realm.wars.findLast(({ end, outcome }) => end === week && outcome?.includes(term))!;
      const to = war.attackerId === term.from ? war.defenderId : war.attackerId;
      return isStanding(term.from) && isStanding(to) ? sign(campaign, "reparations", [term.from, to], { weekly: term.weekly, weeks: term.weeks }) : campaign;
    }
    case "vassalage":
      return isStanding(term.vassalId) && isStanding(term.overlordId) ? sign(campaign, "vassalage", [term.overlordId, term.vassalId]) : campaign;
    case "independence": {
      const overlord = overlordOf(realm, term.vassalId);
      const treaty = overlord && treatyBetween(realm, overlord, term.vassalId, "vassalage");
      return treaty ? withRealm(campaign, report(endTreaty(realm, treaty, week, "expired"), week, "vassalFreed", "politics", { weight: 2, kingdoms: [term.vassalId, overlord] })) : campaign;
    }
    case "breakAlliance": {
      const treaty = treatyBetween(realm, term.fromId, term.withId, "alliance");
      return treaty ? withRealm(campaign, endTreaty(realm, treaty, week, "expired")) : campaign;
    }
    default:
      return campaign;
  }
}

/** Après la paix, les armées qui n'ont plus le droit d'être là rentrent chez elles. */
export function sendHome(realm: Realm): Realm {
  let next = realm;
  for (const army of Object.values(realm.armies)) {
    if (mayEnter(realm, army.kingdomId, army.landId)) continue;
    const kingdom = kingdomOf(realm, army.kingdomId);
    const near = landOf(realm, army.landId).links.map(({ id }) => landOf(realm, id)).find((land) => holderOf(land) === army.kingdomId);
    next = editArmy(next, army.id, { landId: near?.id ?? kingdom.capitalId, route: [], progress: 0, order: null });
  }
  return next;
}

/** Fin des guerres sans adversaire : un royaume disparu, ou devenu vassal d'un autre camp. */
export function closeEmptyWars(campaign: Campaign): Campaign {
  let next = campaign;
  for (const war of campaign.realm.wars) {
    if (war.end !== null) continue;
    const isAlive = (id: KingdomId) => kingdomOf(next.realm, id).fallenWeek === null;
    if (isAlive(war.attackerId) && isAlive(war.defenderId)) continue;
    next = withRealm(next, releaseOccupied(editWar(next.realm, war.id, { end: thisWeek(next), outcome: [], victor: isAlive(war.attackerId) ? "attacker" : "defender" })));
  }
  return next === campaign ? campaign : withRealm(next, sendHome(next.realm));
}
