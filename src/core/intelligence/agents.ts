import { DAYS_PER_WEEK } from "@/core/calendar";
import { missingFor, spend } from "@/core/economy/inventory";
import { hasMet } from "@/core/exploration/fog";
import { note } from "@/core/journal";
import { areAtWar, clamp, foreignKingdoms, kingdomOf } from "@/core/realm/query";
import { embassyFrom } from "@/core/realm/relations";
import type { Agent, Campaign, KingdomId, ResourceAmounts, SpySkillId } from "@/core/types";
import { NameSmith } from "@/core/world/names";
import { randomFor } from "@/core/world/seed";
import { SKILLS, editAgent, editIntelligence, isFreeAgent } from "./state";

export const RECRUIT_COST: ResourceAmounts = { gold: 180, influence: 8 };
/** Monnaie qu'un agent coûte chaque semaine. */
export const AGENT_PAY = 5;
const CANDIDATE_DAYS = 90;
const CANDIDATES = 3;
/** Une grande capitale peut entretenir plus d'agents. */
export const agentRoom = ({ capital }: Pick<Campaign, "capital">): number => Math.min(6, 2 + capital.level);

function drawCandidate(campaign: Campaign, id: number): Agent {
  const random = randomFor(campaign.worldSeed, `agent-${id}`);
  const strong = random.pick(SKILLS);
  const skills = Object.fromEntries(SKILLS.map((skill) => [skill, clamp(random.int(1, 5) + (skill === strong ? 3 : 0), 1, 10)])) as Record<SpySkillId, number>;
  return { id: `agent-${id}`, name: new NameSmith(random, []).create("nepharian"), gender: random.chance(0.5) ? "male" : "female", skills, loyalty: random.int(45, 88), experience: 0, recruited: campaign.day, postId: null, heldBy: null };
}
/** Trois personnes se présentent chaque trimestre. */
export function refreshCandidates(campaign: Campaign): Campaign {
  const { candidatesUntil, nextId } = campaign.intelligence;
  if (candidatesUntil > campaign.day) return campaign;
  return editIntelligence(campaign, { nextId: nextId + CANDIDATES, candidatesUntil: campaign.day + CANDIDATE_DAYS, candidates: Array.from({ length: CANDIDATES }, (_, rank) => drawCandidate(campaign, nextId + rank)) });
}

export type AgentRefusal = { reason: "noRoom" | "gone" | "busy" | "held" | "unmet" | "atHome" } | { reason: "resources"; missing: ResourceAmounts };
type Result = { ok: true; campaign: Campaign } | { ok: false; refusal: AgentRefusal };
const no = (refusal: AgentRefusal): Result => ({ ok: false, refusal });

export function recruitAgent(campaign: Campaign, id: string): Result {
  const { candidates, agents } = campaign.intelligence;
  const person = candidates.find((other) => other.id === id);
  if (!person) return no({ reason: "gone" });
  if (agents.length >= agentRoom(campaign)) return no({ reason: "noRoom" });
  const missing = missingFor(campaign.stocks, RECRUIT_COST);
  if (missing) return no({ reason: "resources", missing });
  const next = editIntelligence(spend(campaign, RECRUIT_COST, "realm"), { agents: [...agents, { ...person, recruited: campaign.day }], candidates: candidates.filter((other) => other !== person) });
  return { ok: true, campaign: note(next, "agentRecruited", { weight: 1, tone: "good", params: { name: person.name }, link: { to: "view", view: "spies" } }) };
}
/** Installe un agent à l'étranger, ou le rappelle à Memphis. */
export function postAgent(campaign: Campaign, id: string, postId: KingdomId | null): Result {
  const agent = campaign.intelligence.agents.find((other) => other.id === id);
  if (!agent) return no({ reason: "gone" });
  if (agent.heldBy) return no({ reason: "held" });
  if (!isFreeAgent(campaign, agent)) return no({ reason: "busy" });
  if (postId === agent.postId) return no({ reason: "atHome" });
  if (postId !== null && (!hasMet(campaign, postId) || kingdomOf(campaign.realm, postId).fallenWeek !== null)) return no({ reason: "unmet" });
  return { ok: true, campaign: editAgent(campaign, id, { postId }) };
}
export function dismissAgent(campaign: Campaign, id: string): Result {
  const agent = campaign.intelligence.agents.find((other) => other.id === id);
  if (!agent) return no({ reason: "gone" });
  if (!isFreeAgent(campaign, agent)) return no({ reason: agent.heldBy ? "held" : "busy" });
  return { ok: true, campaign: editIntelligence(campaign, { agents: campaign.intelligence.agents.filter((other) => other !== agent) }) };
}

/** Informateurs qu'un pays peut offrir à terme : l'agent sur place et l'ambassade. */
export function coverageGoal(campaign: Campaign, id: KingdomId): number {
  const { realm, intelligence } = campaign;
  const post = embassyFrom(realm, realm.playerId, id);
  const own = intelligence.agents.filter(({ postId, heldBy }) => postId === id && heldBy === null);
  const best = Math.max(0, ...own.map(({ skills, experience }) => 26 + skills.infiltration * 4 + skills.intelligence * 2 + experience));
  return clamp(best + (own.length - 1 > 0 ? 8 : 0) + (post ? (post.kind === "embassy" ? 16 : 9) : 0) - (areAtWar(realm, realm.playerId, id) ? 10 : 0), 0, 95);
}
export function growCoverage(campaign: Campaign): Campaign {
  const { coverage } = campaign.intelligence;
  const next: Record<KingdomId, number> = {};
  for (const { id } of foreignKingdoms(campaign.realm)) {
    const now = coverage[id] ?? 0;
    const goal = coverageGoal(campaign, id);
    const value = Math.round((now + clamp(goal - now, -1.5, 2.5)) * 10) / 10;
    if (value > 0) next[id] = value;
  }
  return editIntelligence(campaign, { coverage: next });
}

/** La solde, et ce qu'elle fait de la loyauté : un agent mal payé finit par vendre ce qu'il sait. */
export function payAgents(campaign: Campaign): Campaign {
  const { agents } = campaign.intelligence;
  if (agents.length === 0) return campaign;
  const due = agents.length * AGENT_PAY;
  const isPaid = campaign.stocks.gold >= due;
  const paid = spend(campaign, { gold: Math.min(due, campaign.stocks.gold) }, "realm");
  return editIntelligence(paid, { agents: agents.map((agent) => ({ ...agent, loyalty: Math.round(clamp(agent.loyalty + (agent.heldBy ? -1 : isPaid ? 0.4 : -3), 0, 100) * 10) / 10 })) });
}
export const weeksServed = (campaign: Pick<Campaign, "day">, agent: Agent): number => Math.floor((campaign.day - agent.recruited) / DAYS_PER_WEEK);
