import type { Agent, Campaign, CovertMissionId, Intelligence, KingdomId, ResourceAmounts, SpySkillId } from "@/core/types";

export const NO_INTELLIGENCE: Intelligence = { nextId: 1, agents: [], candidates: [], candidatesUntil: 0, missions: [], reports: [], crises: [], plots: [], coverage: {} };
export const editIntelligence = (campaign: Campaign, patch: Partial<Intelligence>): Campaign => ({ ...campaign, intelligence: { ...campaign.intelligence, ...patch } });
export const editAgent = (campaign: Campaign, id: string, patch: Partial<Agent>): Campaign => editIntelligence(campaign, { agents: campaign.intelligence.agents.map((agent) => (agent.id === id ? { ...agent, ...patch } : agent)) });

export const SKILLS: readonly SpySkillId[] = ["infiltration", "intelligence", "deception", "sabotage"];

export interface MissionRule {
  /** Jours sur place. */
  days: number;
  cost: ResourceAmounts;
  /** Le talent qui compte, et celui qui aide. */
  skill: SpySkillId;
  second: SpySkillId;
  difficulty: number;
  /** Informateurs qu'il faut déjà avoir dans le pays. */
  coverage: number;
  /** Risque d'être découvert, avant l'adresse de l'agent. */
  exposure: number;
  /** Ce que coûte la découverte. */
  outrage: number;
}
export const MISSIONS: Readonly<Record<CovertMissionId, MissionRule>> = {
  militaryIntel: { days: 30, cost: { gold: 60 }, skill: "intelligence", second: "infiltration", difficulty: 4, coverage: 0, exposure: 22, outrage: 8 },
  investigateFactions: { days: 30, cost: { gold: 60 }, skill: "intelligence", second: "deception", difficulty: 6, coverage: 0, exposure: 18, outrage: 6 },
  interceptRoutes: { days: 30, cost: { gold: 70 }, skill: "infiltration", second: "intelligence", difficulty: 9, coverage: 5, exposure: 26, outrage: 9 },
  covertDiplomacy: { days: 40, cost: { gold: 120, influence: 10 }, skill: "deception", second: "intelligence", difficulty: 10, coverage: 10, exposure: 20, outrage: 8 },
  disruptCommerce: { days: 40, cost: { gold: 110 }, skill: "sabotage", second: "deception", difficulty: 14, coverage: 10, exposure: 34, outrage: 14 },
  stealTechnology: { days: 60, cost: { gold: 180, influence: 10 }, skill: "infiltration", second: "deception", difficulty: 26, coverage: 18, exposure: 38, outrage: 16 },
  sabotageWorks: { days: 50, cost: { gold: 140 }, skill: "sabotage", second: "infiltration", difficulty: 20, coverage: 15, exposure: 42, outrage: 20 },
  supportOpposition: { days: 60, cost: { gold: 220, influence: 12 }, skill: "deception", second: "sabotage", difficulty: 22, coverage: 22, exposure: 36, outrage: 20 },
  counterIntelligence: { days: 60, cost: { gold: 50 }, skill: "intelligence", second: "deception", difficulty: 0, coverage: 0, exposure: 0, outrage: 0 },
};
export const MISSION_IDS = Object.keys(MISSIONS) as CovertMissionId[];

export const agentsOf = ({ intelligence }: Pick<Campaign, "intelligence">): readonly Agent[] => intelligence.agents;
export const missionOf = ({ intelligence }: Pick<Campaign, "intelligence">, agentId: string) => intelligence.missions.find((mission) => mission.agentId === agentId);
export const isFreeAgent = (campaign: Pick<Campaign, "intelligence">, agent: Agent): boolean => agent.heldBy === null && !missionOf(campaign, agent.id);
export const coverageIn = ({ intelligence }: Pick<Campaign, "intelligence">, id: KingdomId): number => Math.round(intelligence.coverage[id] ?? 0);

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
export function isSoundIntelligence(value: Intelligence | undefined, { realm }: Pick<Campaign, "realm">): boolean {
  if (!value || !isNumber(value.nextId) || !isNumber(value.candidatesUntil) || ![value.agents, value.candidates, value.missions, value.reports, value.crises, value.plots].every(Array.isArray) || typeof value.coverage !== "object" || value.coverage === null) return false;
  const known = (id: KingdomId | null) => id === null || id in realm.kingdoms;
  const isAgent = ({ id, name, skills, loyalty, experience, postId, heldBy }: Agent) => typeof id === "string" && typeof name === "string" && SKILLS.every((skill) => isNumber(skills?.[skill])) && isNumber(loyalty) && isNumber(experience) && known(postId) && known(heldBy);
  return (
    [...value.agents, ...value.candidates].every(isAgent) &&
    value.missions.every(({ kind, agentId, targetId, start, end }) => kind in MISSIONS && value.agents.some(({ id }) => id === agentId) && known(targetId) && isNumber(start) && isNumber(end)) &&
    value.reports.every(({ kind, targetId, day }) => kind in MISSIONS && known(targetId) && isNumber(day)) && value.crises.every(({ kingdomId, until, kind }) => known(kingdomId) && kind in MISSIONS && isNumber(until)) &&
    value.plots.every(({ by, landId, end }) => known(by) && landId in realm.lands && isNumber(end)) && Object.entries(value.coverage).every(([id, amount]) => known(id) && isNumber(amount))
  );
}
