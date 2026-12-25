import { TEMPERS } from "@/core/realm/governments";
import { strengthOf } from "@/core/realm/combat";
import { alliesOf, areAtWar, kingdomOf, landsOf, standingKingdoms, sum, treatyBetween } from "@/core/realm/query";
import { grievancesAgainst, scoreBetween, trustBetween } from "@/core/realm/relations";
import type { Campaign, CouncilCase, CouncilVote, KingdomId, VoteReason } from "@/core/types";

/** Poids d'une voix : les terres, les villes, la force et l'art de parler. */
export function influenceIn(campaign: Campaign, id: KingdomId): number {
  const { realm, capital } = campaign;
  const lands = landsOf(realm, id);
  const isOurs = id === realm.playerId;
  const envoys = realm.embassies.filter(({ from }) => from === id).length;
  const diplomacy = isOurs ? 5 : (kingdomOf(realm, id).ruler?.attributes.diplomacy ?? 5);
  return Math.max(1, Math.round((2 + lands.length * 0.9 + sum(lands.map(({ development }) => development)) * 0.25 + strengthOf(campaign, id) / 220 + envoys * 0.3 + diplomacy * 0.2 + (isOurs ? capital.level * 0.8 : 0)) * 10) / 10);
}

export interface VotePart { reason: VoteReason; points: number }
export interface VoteReading extends CouncilVote {
  /** Au-dessus de zéro, le royaume penche pour la plainte. */
  total: number;
  parts: readonly VotePart[];
}

/** Au-dessous de cet écart, un royaume préfère se taire. */
const CONVICTION = 9;
const PRINCIPLE: Readonly<Record<CouncilCase["cause"], number>> = { aggression: 12, conquest: 12, brokenTreaty: 10, smuggling: 6, threat: 6 };

/** Pourquoi un royaume voterait pour ou contre : ses amitiés, ses intérêts, ses craintes. Rien n'est tiré au sort. */
export function readVote(campaign: Campaign, entry: CouncilCase, voter: KingdomId): VoteReading {
  const { realm } = campaign;
  const { accuserId, accusedId, cause, measure } = entry;
  const weight = influenceIn(campaign, voter);
  const say = (stance: CouncilVote["stance"], reason: VoteReason, total: number): VoteReading => ({ stance, weight, reason, total, parts: [{ reason, points: total }] });
  if (voter === accuserId) return say("for", "accuser", 100);
  if (voter === accusedId) return say("against", "accused", -100);
  const parts: VotePart[] = [];
  const add = (reason: VoteReason, points: number) => { if (Math.round(points) !== 0) parts.push({ reason, points: Math.round(points) }); };
  const allies = alliesOf(realm, voter);
  add("ally", (allies.includes(accuserId) || treatyBetween(realm, voter, accuserId, "vassalage") ? 30 : 0) - (allies.includes(accusedId) || treatyBetween(realm, voter, accusedId, "vassalage") ? 34 : 0));
  add("relation", (scoreBetween(campaign, voter, accuserId) - scoreBetween(campaign, voter, accusedId)) * 0.35);
  add("distrust", (50 - trustBetween(realm, voter, accusedId)) * 0.3);
  add("grievance", Math.min(18, sum(grievancesAgainst(realm, voter, accusedId).map((grievance) => grievance.weight)) * 0.4) + (areAtWar(realm, voter, accusedId) ? 25 : 0));
  // Sanctionner un partenaire coûte à celui qui sanctionne.
  const deals = Number(treatyBetween(realm, voter, accusedId, "trade") !== undefined) + realm.lanes.filter(({ from, to }) => [from, to].includes(voter) && [from, to].includes(accusedId)).length + (accusedId === realm.playerId && (campaign.trade.flows[voter] ?? 0) > 60 ? 1 : 0);
  add("commerce", -deals * (measure === "condemn" ? 3 : 9));
  const ratio = strengthOf(campaign, accusedId) / Math.max(1, strengthOf(campaign, voter));
  add("fear", ratio > 2.2 && measure !== "condemn" ? -6 : ratio > 1.4 && cause !== "smuggling" ? 5 : 0);
  add("principle", PRINCIPLE[cause] * (voter === realm.playerId ? 1 : TEMPERS[kingdomOf(realm, voter).behaviour].trust) * (measure === "condemn" ? 1.2 : measure === "sanctions" ? 0.8 : 0.5) - 4);
  add("persuaded", entry.pressure[voter] ?? 0);
  const total = sum(parts.map(({ points }) => points));
  const stance = total >= CONVICTION ? "for" as const : total <= -CONVICTION ? "against" as const : "abstain" as const;
  const main = [...parts].sort((a, b) => (stance === "against" ? a.points - b.points : b.points - a.points))[0];
  return { stance, weight, total, parts: parts.sort((a, b) => Math.abs(b.points) - Math.abs(a.points)), reason: stance === "abstain" || !main ? "undecided" : main.reason };
}

export interface Tally {
  votes: Readonly<Record<KingdomId, CouncilVote>>;
  for: number;
  against: number;
  abstain: number;
  isAdopted: boolean;
}
/** Compte des voix. Il faut plus de poids pour que contre, et un quart de l'assemblée au moins. */
export function tally(campaign: Campaign, entry: CouncilCase): Tally {
  const { realm } = campaign;
  const votes = Object.fromEntries(standingKingdoms(realm).map(({ id }) => {
    if (id === realm.playerId && id !== entry.accuserId && id !== entry.accusedId) return [id, { stance: entry.stance ?? "abstain", weight: influenceIn(campaign, id), reason: "undecided" } satisfies CouncilVote] as const;
    const { stance, weight, reason } = readVote(campaign, entry, id);
    return [id, { stance, weight, reason }] as const;
  }));
  const weigh = (stance: CouncilVote["stance"]) => Math.round(sum(Object.values(votes).filter((vote) => vote.stance === stance).map(({ weight }) => weight)) * 10) / 10;
  const [yes, no, silent] = [weigh("for"), weigh("against"), weigh("abstain")];
  return { votes, for: yes, against: no, abstain: silent, isAdopted: yes > no && yes >= (yes + no + silent) * 0.25 };
}
