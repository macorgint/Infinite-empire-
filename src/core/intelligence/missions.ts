import { missingFor, receive, spend } from "@/core/economy/inventory";
import { boonOf } from "@/core/empire/boons";
import { hasMet } from "@/core/exploration/fog";
import { note } from "@/core/journal";
import { suspect } from "@/core/covert/operations";
import { editKingdom, editLand, withRealm } from "@/core/realm/edit";
import { teach } from "@/core/realm/learning";
import { areAtWar, armiesOf, clamp, kingdomOf, landsOf, menIn, sum, thisWeek } from "@/core/realm/query";
import { aggrieve, remember, shiftTrust } from "@/core/realm/relations";
import { techsOf } from "@/core/realm/science";
import { TECHNOLOGIES } from "@/core/research/technologies";
import type { Agent, Campaign, CovertMissionId, KingdomId, ResourceAmounts, SpyMission, SpyReport, TechId } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { MISSIONS, SKILLS, coverageIn, editAgent, editIntelligence, isFreeAgent } from "./state";

/*
 * Une opération secrète : une cible, une durée, un prix, une chance affichée et un risque affiché.
 * Rien n'est jamais acquis, et l'issue ne dépend que de ce que le joueur a pu lire avant d'agir.
 */

export type OddsId = "base" | "skill" | "support" | "coverage" | "experience" | "loyalty" | "difficulty" | "watch" | "cover";
export interface Odds { total: number; factors: readonly { id: OddsId; points: number }[] }
const oddsOf = (parts: readonly { id: OddsId; points: number }[], least: number, most: number): Odds => {
  const factors = parts.map(({ id, points }) => ({ id, points: Math.round(points) })).filter(({ points }) => points !== 0);
  return { factors, total: Math.round(clamp(sum(factors.map(({ points }) => points)), least, most)) };
};
/** Vigilance d'un royaume : sa police, son armée, et ce qu'il soupçonne déjà. */
export function watchOf(campaign: Campaign, id: KingdomId): number {
  const { stability, government, crisisUntil } = kingdomOf(campaign.realm, id);
  return Math.round(stability / 9 + (government === "militaryKingdom" ? 7 : government === "tribalConfederation" ? -3 : 0) + (areAtWar(campaign.realm, campaign.realm.playerId, id) ? 6 : 0) + (campaign.covert.suspicion[id] ?? 0) * 0.15 - (crisisUntil !== null ? 6 : 0));
}
export function successOf(campaign: Campaign, agent: Agent, kind: CovertMissionId, targetId: KingdomId): Odds {
  const rule = MISSIONS[kind];
  const isHome = kind === "counterIntelligence";
  return oddsOf([
    { id: "base", points: 38 }, { id: "skill", points: agent.skills[rule.skill] * 4.5 }, { id: "support", points: agent.skills[rule.second] * 1.5 }, { id: "coverage", points: isHome ? 0 : coverageIn(campaign, targetId) * 0.22 },
    { id: "experience", points: Math.min(12, agent.experience * 1.5) }, { id: "loyalty", points: (agent.loyalty - 60) * 0.15 }, { id: "difficulty", points: -rule.difficulty }, { id: "watch", points: isHome ? 0 : -watchOf(campaign, targetId) },
  ], 5, 92);
}
export function exposureOf(campaign: Campaign, agent: Agent, kind: CovertMissionId, targetId: KingdomId): Odds {
  const rule = MISSIONS[kind];
  if (rule.exposure === 0) return { total: 0, factors: [] };
  return oddsOf([
    { id: "difficulty", points: rule.exposure }, { id: "watch", points: watchOf(campaign, targetId) * 0.8 }, { id: "skill", points: agent.skills.deception * -2.4 }, { id: "experience", points: -Math.min(10, agent.experience) },
    { id: "cover", points: -Math.min(12, boonOf(campaign, "cover") * 0.4) }, { id: "loyalty", points: (55 - agent.loyalty) * 0.15 },
  ], 4, 85);
}

export type MissionRefusal = { reason: "gone" | "busy" | "held" | "unmet" | "noSecret" | "noLanes" | "home" } | { reason: "coverage"; needed: number; have: number } | { reason: "resources"; missing: ResourceAmounts };
/** Technique que l'on pourrait voler : la plus avancée que nos savants sauraient comprendre. */
export function secretOf(campaign: Campaign, id: KingdomId): TechId | null {
  const [ours, theirs] = [techsOf(campaign, campaign.realm.playerId), techsOf(campaign, id)];
  return TECHNOLOGIES.filter(({ id: tech, requires, mystery }) => theirs.includes(tech) && !ours.includes(tech) && !mystery && requires.every((other) => ours.includes(other))).toSorted((a, b) => b.tier - a.tier || a.id.localeCompare(b.id))[0]?.id ?? null;
}
const lanesOf = ({ realm }: Campaign, id: KingdomId) => realm.lanes.filter(({ from, to }) => from === id || to === id);

export function checkMission(campaign: Campaign, agentId: string, kind: CovertMissionId, targetId: KingdomId): MissionRefusal | null {
  const { realm, intelligence } = campaign;
  const agent = intelligence.agents.find(({ id }) => id === agentId);
  if (!agent) return { reason: "gone" };
  if (agent.heldBy) return { reason: "held" };
  if (!isFreeAgent(campaign, agent)) return { reason: "busy" };
  if ((kind === "counterIntelligence") !== (targetId === realm.playerId)) return { reason: "home" };
  if (targetId !== realm.playerId) {
    if (!hasMet(campaign, targetId) || kingdomOf(realm, targetId).fallenWeek !== null) return { reason: "unmet" };
    const have = coverageIn(campaign, targetId);
    if (have < MISSIONS[kind].coverage) return { reason: "coverage", needed: MISSIONS[kind].coverage, have };
    if (kind === "stealTechnology" && !secretOf(campaign, targetId)) return { reason: "noSecret" };
    if (kind === "disruptCommerce" && lanesOf(campaign, targetId).length === 0) return { reason: "noLanes" };
  }
  const missing = missingFor(campaign.stocks, MISSIONS[kind].cost);
  return missing && { reason: "resources", missing };
}
export function startMission(campaign: Campaign, agentId: string, kind: CovertMissionId, targetId: KingdomId): { ok: true; campaign: Campaign } | { ok: false; refusal: MissionRefusal } {
  const refusal = checkMission(campaign, agentId, kind, targetId);
  if (refusal) return { ok: false, refusal };
  const { nextId, missions } = campaign.intelligence;
  const mission: SpyMission = { id: `mission-${nextId}`, kind, agentId, targetId, start: campaign.day, end: campaign.day + MISSIONS[kind].days };
  const paid = spend(campaign, MISSIONS[kind].cost, "realm");
  // L'agent s'installe là où il travaille.
  return { ok: true, campaign: editAgent(editIntelligence(paid, { nextId: nextId + 1, missions: [...missions, mission] }), agentId, { postId: kind === "counterIntelligence" ? null : targetId }) };
}
export function abortMission(campaign: Campaign, missionId: string): Campaign {
  return editIntelligence(campaign, { missions: campaign.intelligence.missions.filter(({ id }) => id !== missionId) });
}

/* ---------- L'issue ---------- */

type Gains = SpyReport["gains"];
const REPORTS_KEPT = 24;
const CRISIS_DAYS = 30;
const VIOLENT: ReadonlySet<CovertMissionId> = new Set(["sabotageWorks", "disruptCommerce", "supportOpposition", "stealTechnology"]);

export function finishMissions(campaign: Campaign): Campaign {
  const due = campaign.intelligence.missions.filter(({ end }) => end <= campaign.day);
  return due.reduce((next, mission) => conclude(next, mission), campaign);
}

function conclude(campaign: Campaign, mission: SpyMission): Campaign {
  const { kind, targetId, agentId, id } = mission;
  const agent = campaign.intelligence.agents.find((other) => other.id === agentId);
  let next = abortMission(campaign, id);
  const { playerId } = campaign.realm;
  if (!agent || kingdomOf(campaign.realm, targetId).fallenWeek !== null) return next;
  const random = randomFor(campaign.worldSeed, `mission-${id}`);
  const success = random.next() * 100 < successOf(campaign, agent, kind, targetId).total;
  // Un échec laisse plus de traces qu'une réussite.
  const exposure = exposureOf(campaign, agent, kind, targetId).total;
  const discovered = random.next() * 100 < (success ? exposure * 0.7 : Math.min(90, exposure * 1.3));
  let gains: Gains = {};
  if (success) ({ campaign: next, gains } = reward(next, kind, targetId, agent, random.next()));
  const skills = success && random.chance(0.35) ? { ...agent.skills, [MISSIONS[kind].skill]: Math.min(10, agent.skills[MISSIONS[kind].skill] + 1) } : agent.skills;
  next = editAgent(next, agentId, { experience: agent.experience + (success ? 2 : 1), skills, loyalty: clamp(agent.loyalty + (success ? 2 : -1), 0, 100) });
  const isCaptured = discovered && targetId !== playerId && random.chance(0.5);
  const { nextId, reports } = next.intelligence;
  const report: SpyReport = { id: `report-${nextId}`, day: campaign.day, kind, agent: agent.name, targetId, success, discovered, gains };
  next = editIntelligence(next, { nextId: nextId + 1, reports: [...reports, report].slice(-REPORTS_KEPT) });
  next = note(next, "spyReport", { weight: 2, tone: success ? "good" : "bad", params: { name: agent.name, kind, kingdom: kingdomOf(campaign.realm, targetId).name, result: success ? "success" : "failure" }, link: { to: "view", view: "spies" } });
  return discovered && targetId !== playerId ? openCrisis(next, targetId, kind, agentId, isCaptured) : next;
}

/** Ce qu'une réussite rapporte. Chaque gain est un nombre ou un nom : le texte se compose à l'écran. */
function reward(campaign: Campaign, kind: CovertMissionId, id: KingdomId, agent: Agent, roll: number): { campaign: Campaign; gains: Gains } {
  const { realm } = campaign;
  const week = thisWeek(campaign);
  const kingdom = kingdomOf(realm, id);
  const learn = (next: Campaign, points: number): Campaign => editIntelligence(next, { coverage: { ...next.intelligence.coverage, [id]: clamp((next.intelligence.coverage[id] ?? 0) + points, 0, 100) } });
  const known = (next: Campaign, weeks: number): Campaign => withRealm(next, editKingdom(next.realm, id, { knownUntil: Math.max(kingdom.knownUntil, week + weeks) }));
  switch (kind) {
    case "militaryIntel": {
      const armies = armiesOf(realm, id);
      return { campaign: learn(known(campaign, 27), 6), gains: { armies: armies.length, men: sum(armies.map(({ troops }) => menIn(troops))), garrison: Math.round(sum(landsOf(realm, id).map(({ garrison }) => garrison))) } };
    }
    case "investigateFactions": {
      const exposed = campaign.intelligence.plots.map((plot) => (plot.by === id ? { ...plot, known: true } : plot));
      const weakest = landsOf(realm, id).toSorted((a, b) => a.stability - b.stability)[0];
      return { campaign: learn(editIntelligence(known(campaign, 18), { plots: exposed }), 8), gains: { stability: Math.round(kingdom.stability), ambition: kingdom.ambition, priority: kingdom.priority, land: weakest?.name ?? "" } };
    }
    case "stealTechnology": {
      const tech = secretOf(campaign, id);
      return tech ? { campaign: teach(campaign, realm.playerId, tech), gains: { tech } } : { campaign, gains: {} };
    }
    case "sabotageWorks": {
      const land = landsOf(realm, id).toSorted((a, b) => b.development + b.infrastructure / 30 - (a.development + a.infrastructure / 30) || a.id.localeCompare(b.id))[0];
      if (!land) return { campaign, gains: {} };
      const damage = 14 + agent.skills.sabotage * 2;
      return { campaign: withRealm(campaign, editLand(realm, land.id, { damage: clamp(land.damage + damage, 0, 80), infrastructure: Math.max(0, land.infrastructure - 10), work: null })), gains: { land: land.name, damage } };
    }
    case "disruptCommerce": {
      const lanes = lanesOf(campaign, id).toSorted((a, b) => b.weekly - a.weekly || a.id.localeCompare(b.id));
      const gold = Math.round(Math.min(kingdom.stocks.gold * 0.25, 320));
      const edited = editKingdom({ ...realm, lanes: realm.lanes.filter((lane) => lane !== lanes[0]) }, id, { stocks: { ...kingdom.stocks, gold: kingdom.stocks.gold - gold } });
      return { campaign: withRealm(campaign, edited), gains: { lanes: lanes.length > 0 ? 1 : 0, gold } };
    }
    case "interceptRoutes": {
      const lanes = lanesOf(campaign, id);
      const gold = 40 + Math.round(sum(lanes.map(({ weekly }) => weekly)) * 2 + roll * 40);
      return { campaign: learn(receive(campaign, { gold }, "fortune"), 5), gains: { lanes: lanes.length, gold } };
    }
    case "supportOpposition": {
      const land = landsOf(realm, id).filter((other) => other.id !== kingdom.capitalId).toSorted((a, b) => a.stability - b.stability || a.id.localeCompare(b.id))[0];
      const shaken = editKingdom(land ? editLand(realm, land.id, { stability: Math.max(0, land.stability - 20) }) : realm, id, { stability: Math.max(0, kingdom.stability - 14) });
      return { campaign: withRealm(campaign, shaken), gains: { land: land?.name ?? "", stability: 14 } };
    }
    case "covertDiplomacy":
      return { campaign: withRealm(campaign, shiftTrust(remember(realm, realm.playerId, id, "envoy", 9), realm.playerId, id, 4)), gains: { relation: 9 } };
    case "counterIntelligence": {
      const hidden = campaign.intelligence.plots.filter((plot) => !plot.known);
      return { campaign: editIntelligence(campaign, { plots: campaign.intelligence.plots.map((plot) => ({ ...plot, known: true })) }), gains: { plots: hidden.length } };
    }
  }
}

function openCrisis(campaign: Campaign, kingdomId: KingdomId, kind: CovertMissionId, agentId: string, isCaptured: boolean): Campaign {
  const { playerId } = campaign.realm;
  const { outrage } = MISSIONS[kind];
  const { nextId, crises } = campaign.intelligence;
  let realm = remember(campaign.realm, playerId, kingdomId, "espionage", -outrage);
  if (VIOLENT.has(kind)) realm = aggrieve(realm, playerId, kingdomId, "espionage", Math.round(outrage * 0.7), thisWeek(campaign));
  let next = suspect(withRealm(campaign, realm), kingdomId, 12 + outrage);
  next = editIntelligence(next, { nextId: nextId + 1, crises: [...crises, { id: `crisis-${nextId}`, kingdomId, kind, agentId, day: campaign.day, until: campaign.day + CRISIS_DAYS }] });
  if (isCaptured) next = editAgent(next, agentId, { heldBy: kingdomId });
  return note(next, "spyCrisis", { weight: 3, tone: "bad", params: { kingdom: kingdomOf(realm, kingdomId).name, kind, captured: isCaptured ? "yes" : "no", days: CRISIS_DAYS }, link: { to: "view", view: "spies" } });
}
export const bestSkill = ({ skills }: Agent) => SKILLS.reduce((best, id) => (skills[id] > skills[best] ? id : best));
