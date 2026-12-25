import type { KingdomId } from "./geopolitics";

/*
 * Le Concile des Trônes : l'assemblée où tous les royaumes portent plainte, votent et se réunissent.
 */

export type CouncilCause = "aggression" | "smuggling" | "brokenTreaty" | "conquest" | "threat";
export type CouncilMeasure = "condemn" | "sanctions" | "tradeRestrictions";
export type CouncilStance = "for" | "against" | "abstain";
export type VoteReason = "accuser" | "accused" | "ally" | "relation" | "distrust" | "grievance" | "commerce" | "fear" | "principle" | "persuaded" | "undecided";

export interface CouncilVote {
  stance: CouncilStance;
  /** Poids politique du royaume dans l'assemblée. */
  weight: number;
  reason: VoteReason;
}

/** Réponse de l'accusé, une seule fois par affaire. */
export type CouncilReply = "apologise" | "compensate" | "deny" | "counter";

export interface CouncilCase {
  id: string;
  week: number;
  /** Semaine du vote. */
  closes: number;
  accuserId: KingdomId;
  accusedId: KingdomId;
  cause: CouncilCause;
  measure: CouncilMeasure;
  /** Voix gagnées ou perdues auprès de chaque royaume pendant les débats. */
  pressure: Readonly<Record<KingdomId, number>>;
  /** Position annoncée par le joueur. */
  stance: CouncilStance | null;
  reply: CouncilReply | null;
  /** Affaire de contrebande liée. */
  incidentId: string | null;
  votes: Readonly<Record<KingdomId, CouncilVote>>;
  outcome: "adopted" | "rejected" | "withdrawn" | null;
}

export interface CouncilSanction {
  id: string;
  caseId: string;
  targetId: KingdomId;
  measure: CouncilMeasure;
  since: number;
  until: number;
  /** Royaumes qui l'appliquent. */
  members: readonly KingdomId[];
}

export type SummitTopic = "peace" | "commerce" | "science";
export interface Summit {
  id: string;
  hostId: KingdomId;
  topic: SummitTopic;
  week: number;
  /** Semaine où les souverains se séparent. */
  until: number;
  guests: readonly KingdomId[];
}

export interface Council {
  cases: readonly CouncilCase[];
  sanctions: readonly CouncilSanction[];
  summit: Summit | null;
  lastSummit: number | null;
}
