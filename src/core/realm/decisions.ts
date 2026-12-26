import type { Campaign, Decision, DecisionKind, DecisionReason, KingdomId, Realm } from "@/core/types";
import { editKingdom, withRealm } from "./edit";
import { thisWeek } from "./query";

/** Décisions dont une cour garde la trace. */
const DECISIONS_KEPT = 10;

/** Inscrit une décision et son motif. Le joueur ne décide pas ici : ses ordres lui appartiennent. */
export function decide(campaign: Campaign, id: KingdomId, kind: DecisionKind, reason: DecisionReason, targetId: KingdomId | null = null, detail: string | null = null): Campaign {
  return withRealm(campaign, decideIn(campaign.realm, thisWeek(campaign), id, kind, reason, targetId, detail));
}
export function decideIn(realm: Realm, week: number, id: KingdomId, kind: DecisionKind, reason: DecisionReason, targetId: KingdomId | null = null, detail: string | null = null): Realm {
  if (id === realm.playerId || !realm.kingdoms[id]) return realm;
  const entry: Decision = { week, kind, reason, targetId, detail };
  return editKingdom(realm, id, { decisions: [...realm.kingdoms[id]!.decisions, entry].slice(-DECISIONS_KEPT) });
}

/** Motif principal d'un refus, dans les mots d'une décision. */
export const reasonOfFactor = (factor: string): DecisionReason =>
  (({ relation: "relation", trust: "distrust", temper: "temper", strength: "strength", danger: "threat", grievance: "grievance", feud: "grievance", council: "policy", commitments: "obligation", rivals: "obligation", need: "need", price: "need", pride: "temper", claims: "claim", distance: "interest", exchange: "interest" }) as Record<string, DecisionReason>)[factor] ?? "relation";
