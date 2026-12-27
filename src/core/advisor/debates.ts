import { armyCosts, borderLands, checkAnnex, isPlayerSeat, landsOf, menOf, nearKingdoms, openWars, scoreBetween } from "@/core/realm";
import { isForbidden, lawOf, summatPlants } from "@/core/summat";
import type { AdvisorId, Campaign, WeekPlan } from "@/core/types";
import type { CounselPath } from "./sources";

/*
 * Désaccords. Deux conseillers lisent les mêmes chiffres et n'en tirent pas la même leçon : le joueur entend les
 * deux raisons et tranche. Un débat n'existe que tant que les deux camps ont un argument vrai.
 */
export type DebateId = "armyBudget" | "expansion" | "peace" | "networks" | "learning";
export interface Debate {
  id: DebateId;
  params: Readonly<Record<string, string | number>>;
  sides: readonly [DebateSide, DebateSide];
}
export interface DebateSide { advisor: AdvisorId; path: CounselPath }

export function listDebates(campaign: Campaign, plan: WeekPlan): readonly Debate[] {
  const { realm, industry, covert, research } = campaign;
  const { playerId } = realm;
  const debates: Debate[] = [];
  const { gold } = plan.flows;
  const pay = Math.round(armyCosts(campaign, playerId).pay);
  const wars = openWars(realm, playerId);
  const rival = nearKingdoms(realm, playerId).filter((id) => scoreBetween(campaign, playerId, id) <= -15).toSorted((a, b) => scoreBetween(campaign, playerId, a) - scoreBetween(campaign, playerId, b))[0];
  // La solde pèse, et un voisin hostile regarde.
  if (rival && pay >= 20 && (gold.net < 15 || pay > gold.income * 0.3)) {
    debates.push({ id: "armyBudget", params: { pay, share: Math.round((pay / Math.max(1, gold.income)) * 100), kingdomId: rival }, sides: [{ advisor: "economic", path: { to: "economy" } }, { advisor: "military", path: { to: "target", target: { kind: "view", view: "military" } } }] });
  }
  const lands = landsOf(realm, playerId);
  const uneasy = lands.filter((land) => !isPlayerSeat(campaign, land.id) && (land.stability < 55 || land.integration < 40)).toSorted((a, b) => a.stability - b.stability || a.id.localeCompare(b.id))[0];
  const free = uneasy && borderLands(realm, playerId).find((land) => land.ownerId === null && checkAnnex(campaign, playerId, land.id) === null);
  if (uneasy && free) debates.push({ id: "expansion", params: { landId: free.id, otherId: uneasy.id, stability: Math.round(uneasy.stability) }, sides: [{ advisor: "military", path: { to: "target", target: { kind: "land", id: free.id } } }, { advisor: "royal", path: { to: "target", target: { kind: "land", id: uneasy.id } } }] });
  const war = wars.find(({ attackerId, defenderId, battleScore }) => (attackerId === playerId && battleScore >= 15) || (defenderId === playerId && battleScore <= -15));
  if (war) {
    const foe = war.attackerId === playerId ? war.defenderId : war.attackerId;
    debates.push({ id: "peace", params: { kingdomId: foe, men: menOf(realm, playerId) }, sides: [{ advisor: "military", path: { to: "target", target: { kind: "view", view: "war" } } }, { advisor: "diplomatic", path: { to: "target", target: { kind: "view", view: "war" } } }] });
  }
  const leaked = Math.round(industry.history.slice(-9).reduce((sum, week) => sum + week.leaked, 0) * 10) / 10;
  const strict = leaked >= 1 && summatPlants(campaign).length > 0 ? Object.keys(covert.suspicion).filter((id) => realm.kingdoms[id] && isForbidden(lawOf(campaign, id))).toSorted((a, b) => covert.suspicion[b]! - covert.suspicion[a]!)[0] : undefined;
  if (strict && industry.networks !== "crackdown") debates.push({ id: "networks", params: { leaked, kingdomId: strict }, sides: [{ advisor: "economic", path: { to: "summat" } }, { advisor: "diplomatic", path: { to: "summat" } }] });
  if (research.current && realm.factions.priesthood.satisfaction < 45) debates.push({ id: "learning", params: { satisfaction: Math.round(realm.factions.priesthood.satisfaction), tech: research.current }, sides: [{ advisor: "scientific", path: { to: "technology" } }, { advisor: "royal", path: { to: "target", target: { kind: "view", view: "government" } } }] });
  return debates;
}
