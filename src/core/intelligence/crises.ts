import { missingFor, spend } from "@/core/economy/inventory";
import { note } from "@/core/journal";
import { suspect } from "@/core/covert/operations";
import { rulerOf } from "@/core/dynasty/query";
import { withRealm } from "@/core/realm/edit";
import { clamp, kingdomOf } from "@/core/realm/query";
import { editRelation, relationOf, remember, scoreBetween, shiftTrust } from "@/core/realm/relations";
import { sanction } from "@/core/trade/reputation";
import type { Campaign, KingdomId, ResourceAmounts, SpyCrisis } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { MISSIONS, editAgent, editIntelligence } from "./state";

/** Une opération découverte ouvre une crise : l'autre cour demande des comptes, et le silence en est aussi un. */
export type CrisisAnswer = "admit" | "deny" | "negotiate" | "abandon";
export const CRISIS_ANSWERS: readonly CrisisAnswer[] = ["admit", "deny", "negotiate", "abandon"];
export interface CrisisView { cost: ResourceAmounts; chance: number; missing: ResourceAmounts | null; captive: boolean }

export function viewAnswer(campaign: Campaign, { kingdomId, kind, agentId }: SpyCrisis, answer: CrisisAnswer): CrisisView {
  const agent = campaign.intelligence.agents.find(({ id }) => id === agentId);
  const captive = agent?.heldBy === kingdomId;
  const { outrage } = MISSIONS[kind];
  const relation = scoreBetween(campaign, campaign.realm.playerId, kingdomId);
  const cost: ResourceAmounts = answer === "admit" ? { gold: Math.round((80 + outrage * 9) / 10) * 10 } : answer === "negotiate" ? { influence: 12, gold: 40 } : {};
  const chance = answer === "deny" ? clamp(46 + (agent?.skills.deception ?? 0) * 4 - (campaign.covert.suspicion[kingdomId] ?? 0) * 0.35 - (captive ? 22 : 0), 5, 85)
    : answer === "negotiate" ? clamp(42 + relation * 0.4 + rulerOf(campaign.dynasty).attributes.diplomacy * 4 - outrage * 0.6, 8, 92) : 100;
  return { cost, chance: Math.round(chance), captive, missing: missingFor(campaign.stocks, cost) };
}

const forgive = (campaign: Campaign, id: KingdomId): Campaign => {
  const { playerId } = campaign.realm;
  const { grievances } = relationOf(campaign.realm, playerId, id);
  return withRealm(campaign, editRelation(campaign.realm, playerId, id, { grievances: grievances.filter(({ cause, by }) => cause !== "espionage" || by !== playerId) }));
};
const free = (campaign: Campaign, agentId: string): Campaign => {
  const agent = campaign.intelligence.agents.find(({ id }) => id === agentId);
  return agent?.heldBy ? note(editAgent(campaign, agentId, { heldBy: null, postId: null }), "agentFreed", { weight: 1, tone: "good", params: { name: agent.name }, link: { to: "view", view: "spies" } }) : campaign;
};
const lose = (campaign: Campaign, agentId: string): Campaign => {
  const agent = campaign.intelligence.agents.find(({ id }) => id === agentId);
  if (!agent?.heldBy) return campaign;
  return note(editIntelligence(campaign, { agents: campaign.intelligence.agents.filter((other) => other !== agent) }), "agentLost", { weight: 2, tone: "bad", params: { name: agent.name, kingdom: kingdomOf(campaign.realm, agent.heldBy).name }, link: { to: "view", view: "spies" } });
};

export type CrisisResult = { ok: true; campaign: Campaign; won: boolean } | { ok: false; refusal: { reason: "gone" } | { reason: "resources"; missing: ResourceAmounts } };
export function answerCrisis(campaign: Campaign, crisisId: string, answer: CrisisAnswer): CrisisResult {
  const crisis = campaign.intelligence.crises.find(({ id }) => id === crisisId);
  if (!crisis) return { ok: false, refusal: { reason: "gone" } };
  const { cost, chance, missing } = viewAnswer(campaign, crisis, answer);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const { kingdomId, agentId, kind } = crisis;
  const { playerId } = campaign.realm;
  const won = randomFor(campaign.worldSeed, `${crisisId}-${answer}`).next() * 100 < chance;
  let next = close(spend(campaign, cost, "realm"), crisisId);
  const mark = (amount: number) => (next = withRealm(next, remember(next.realm, playerId, kingdomId, "espionage", amount)));
  if (answer === "admit") {
    // Dire la vérité coûte cher et répare presque tout.
    mark(6);
    next = free(forgive(withRealm(next, shiftTrust(next.realm, playerId, kingdomId, 4)), kingdomId), agentId);
  } else if (answer === "deny") {
    if (won) next = suspect(next, kingdomId, -10);
    else {
      mark(-10);
      next = sanction(withRealm(next, shiftTrust(next.realm, playerId, kingdomId, -8)), kingdomId, "tariff", 90);
    }
    if (won) mark(5);
    // Un agent que l'on renie n'a plus de maître.
    next = lose(next, agentId);
  } else if (answer === "negotiate") {
    if (won) { mark(5); next = free(next, agentId); }
    else { mark(-4); next = lose(next, agentId); }
  } else {
    mark(3);
    next = lose(next, agentId);
  }
  return { ok: true, won, campaign: note(next, "crisisClosed", { weight: 1, tone: won ? "good" : "bad", params: { kingdom: kingdomOf(campaign.realm, kingdomId).name, answer, kind, won: won ? "yes" : "no" }, link: { to: "kingdom", id: kingdomId } }) };
}
const close = (campaign: Campaign, id: string): Campaign => editIntelligence(campaign, { crises: campaign.intelligence.crises.filter((other) => other.id !== id) });

/** Une demande sans réponse devient une sanction. */
export function expireCrises(campaign: Campaign): Campaign {
  let next = campaign;
  for (const { id, kingdomId, agentId, kind, until } of campaign.intelligence.crises) {
    if (until > campaign.day) continue;
    const { playerId, kingdoms } = next.realm;
    next = close(next, id);
    if (kingdoms[kingdomId]?.fallenWeek !== null) { next = free(next, agentId); continue; }
    next = sanction(withRealm(next, remember(next.realm, playerId, kingdomId, "espionage", -8)), kingdomId, MISSIONS[kind].outrage >= 14 ? "suspension" : "tariff", 90);
    next = note(lose(next, agentId), "crisisClosed", { weight: 2, tone: "bad", params: { kingdom: kingdomOf(next.realm, kingdomId).name, answer: "silence", kind, won: "no" }, link: { to: "kingdom", id: kingdomId } });
  }
  return next;
}
