import { clamp, kingdomOf } from "@/core/realm/query";
import { scoreBetween } from "@/core/realm/relations";
import type { Campaign, CovertOperation, GoodId, Incident, IncidentAnswer, KingdomId, ResourceAmounts, SummatOrigin } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { controlOf } from "./policy";
import { lawOf } from "./laws";
import { isSummGood } from "./state";

/*
 * Une cargaison de Summat saisie ne dit pas qui l'a envoyée. Le royaume lésé juge sur des preuves :
 * avec de bonnes preuves il accuse le vrai coupable, sans elles il accuse selon son humeur.
 */

export interface Accusation { origin: SummatOrigin; claim: SummatOrigin; evidence: number }
const PROVEN = 55;

/** Qui l'on accuse. `origin` est la vérité, que le royaume lésé ne connaît pas toujours. */
export function accuse(campaign: Campaign, id: string, kingdomId: KingdomId, origin: SummatOrigin, traces: number): Accusation {
  const { realm, covert, worldSeed } = campaign;
  const random = randomFor(worldSeed, `summat-evidence-${id}`);
  const evidence = Math.round(clamp(18 + traces * 0.45 + (covert.suspicion[kingdomId] ?? 0) * 0.3 + random.int(-12, 22) + (origin === "licensed" || origin === "official" ? 22 : 0), 5, 96));
  const relation = scoreBetween(campaign, realm.playerId, kingdomId);
  const claim: SummatOrigin = evidence >= PROVEN ? origin : relation < -25 || kingdomOf(realm, kingdomId).behaviour === "aggressive" ? "state" : evidence >= 35 ? "merchants" : "network";
  return { origin, claim, evidence };
}
/** Une accusation contre l'État pèse plus lourd qu'une affaire de contrebandiers ; une loi stricte aussi. */
export const accusationWeight = (campaign: Campaign, kingdomId: KingdomId, claim: SummatOrigin): number => ({ state: 1.1, official: 0.7, licensed: 0.4, merchants: 0, network: -0.7 })[claim] + (lawOf(campaign, kingdomId) === "prohibited" ? 0.7 : 0);

/* ---------- Réponses propres au Summat ---------- */

export const SUMMAT_ANSWERS = ["cooperate", "punish", "restrict", "defend", "persist"] as const satisfies readonly IncidentAnswer[];
export type SummatAnswer = (typeof SUMMAT_ANSWERS)[number];
export const isSummatAnswer = (id: IncidentAnswer | "silence"): id is SummatAnswer => (SUMMAT_ANSWERS as readonly string[]).includes(id);
export const answersInSummat = (good: GoodId): readonly SummatAnswer[] => (isSummGood(good) ? SUMMAT_ANSWERS : []);

type Factor = { id: "relation" | "ruler" | "proof" | "reputation" | "past" | "agent" | "severity" | "need" | "control"; points: number };
export function viewSummatAnswer(campaign: Campaign, incident: Incident, id: SummatAnswer, { diplomacy, past }: { diplomacy: number; past: number }): { cost: ResourceAmounts; factors: readonly Factor[] } {
  const heavy = { minor: 0, serious: 1, grave: 2 }[incident.severity];
  const evidence = incident.evidence ?? 50;
  const relation = scoreBetween(campaign, campaign.realm.playerId, incident.kingdomId);
  switch (id) {
    case "cooperate": return { cost: { influence: 5 + heavy * 3 }, factors: [{ id: "control", points: 62 + controlOf(campaign) * 0.4 }, { id: "relation", points: relation * 0.2 }, { id: "severity", points: -heavy * 8 }, { id: "proof", points: incident.origin === "state" ? -evidence * 0.35 : 6 }] };
    case "punish": return { cost: { gold: 40 + heavy * 40 }, factors: [{ id: "severity", points: 78 - heavy * 8 }, { id: "proof", points: incident.claim === "state" ? -28 : 8 }, { id: "past", points: -past * 7 }] };
    case "restrict": return { cost: {}, factors: [] };
    case "defend": return { cost: { influence: 4 }, factors: [{ id: "ruler", points: 26 + (diplomacy - 5) * 4 }, { id: "relation", points: relation * 0.25 }, { id: "severity", points: -heavy * 10 }, { id: "proof", points: -evidence * 0.15 }] };
    case "persist": return { cost: { gold: 30 + heavy * 20 }, factors: [{ id: "proof", points: 74 - evidence * 0.7 }, { id: "ruler", points: (diplomacy - 5) * 2 }, { id: "past", points: -past * 14 }] };
  }
}
/** Traces laissées par un convoi de l'État : le risque annoncé au départ. */
export const tracesOf = ({ risk }: Pick<CovertOperation, "risk">): number => risk;
