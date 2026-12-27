import { changeStanding } from "@/core/dynasty/standing";
import { withDynasty } from "@/core/dynasty/edit";
import { missingOf, pay } from "@/core/realm/accounts";
import { decide } from "@/core/realm/decisions";
import { editKingdom, report, setCooldown, takeRealmId, withRealm } from "@/core/realm/edit";
import { TEMPERS } from "@/core/realm/governments";
import { alliesOf, areAtWar, clamp, foreignKingdoms, kingdomOf, realmRandom, standingKingdoms, thisWeek } from "@/core/realm/query";
import { aggrieve, grievancesAgainst, remember, scoreBetween, settleGrievances, shiftTrust } from "@/core/realm/relations";
import { sanction } from "@/core/trade/reputation";
import type { Campaign, Council, CouncilCase, CouncilCause, CouncilMeasure, CouncilReply, CouncilSanction, CouncilStance, GrievanceCause, IncidentSeverity, KingdomId, ResourceAmounts, Summit, SummitTopic } from "@/core/types";
import { influenceIn, readVote, tally } from "./votes";

/** Semaines de débat avant le vote, et durée d'une mesure adoptée. */
export const DEBATE_WEEKS = 4;
export const SANCTION_WEEKS = 27;
const CASES_KEPT = 14;
const SUMMIT_REST = 27;
const SUMMIT_WEEKS = 2;

export const COMPLAINT_COST: ResourceAmounts = { influence: 12 };
export const LOBBY_COST: ResourceAmounts = { influence: 6, gold: 40 };
export const SUMMIT_COST: ResourceAmounts = { influence: 25, gold: 240, food: 200 };

export type CouncilRefusal =
  | { reason: "noCause" | "caseOpen" | "caseClosed" | "answered" | "involved" | "lobbied" | "summitSoon" | "atWarHost" | "fallen" }
  | { reason: "resources"; missing: ResourceAmounts };
export type CouncilResult = { ok: true; campaign: Campaign } | { ok: false; refusal: CouncilRefusal };

const withCouncil = (campaign: Campaign, patch: Partial<Council>): Campaign => withRealm(campaign, { ...campaign.realm, council: { ...campaign.realm.council, ...patch } });
const editCase = (campaign: Campaign, id: string, patch: Partial<CouncilCase>): Campaign => withCouncil(campaign, { cases: campaign.realm.council.cases.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)) });
export const openCases = ({ realm }: Pick<Campaign, "realm">): readonly CouncilCase[] => realm.council.cases.filter(({ outcome }) => outcome === null);
export const activeSanctions = ({ realm }: Pick<Campaign, "realm">, id?: KingdomId): readonly CouncilSanction[] => realm.council.sanctions.filter(({ until, targetId }) => until > realm.week && (id === undefined || targetId === id));

const CAUSE_OF: Readonly<Record<GrievanceCause, CouncilCause>> = { war: "aggression", conquest: "conquest", brokenTreaty: "brokenTreaty", smuggling: "smuggling", threat: "threat", desertion: "brokenTreaty", embargo: "threat", espionage: "threat" };
/** Motif le plus lourd qu'un royaume peut porter devant l'assemblée. */
export function causeFor(campaign: Campaign, accuser: KingdomId, accused: KingdomId): CouncilCause | null {
  const worst = [...grievancesAgainst(campaign.realm, accuser, accused)].sort((a, b) => b.weight - a.weight)[0];
  return worst ? CAUSE_OF[worst.cause] : null;
}
const isOpen = (campaign: Campaign, accuser: KingdomId, accused: KingdomId) => openCases(campaign).some((entry) => entry.accuserId === accuser && entry.accusedId === accused);

export function checkComplaint(campaign: Campaign, accuser: KingdomId, accused: KingdomId): CouncilRefusal | null {
  const { realm } = campaign;
  if (accuser === accused || kingdomOf(realm, accused).fallenWeek !== null) return { reason: "fallen" };
  if (isOpen(campaign, accuser, accused)) return { reason: "caseOpen" };
  if (!causeFor(campaign, accuser, accused)) return { reason: "noCause" };
  const missing = missingOf(campaign, accuser, COMPLAINT_COST);
  return missing && { reason: "resources", missing };
}

/** Porte une affaire devant le Concile. Le vote vient après quelques semaines de débat. */
export function fileComplaint(campaign: Campaign, accuser: KingdomId, accused: KingdomId, measure: CouncilMeasure, incidentId: string | null = null): CouncilResult {
  const refusal = checkComplaint(campaign, accuser, accused);
  if (refusal) return { ok: false, refusal };
  const week = thisWeek(campaign);
  const cause = causeFor(campaign, accuser, accused)!;
  const paid = pay(campaign, accuser, COMPLAINT_COST);
  const [id, counted] = takeRealmId(paid.realm, "case");
  const entry: CouncilCase = { id, week, closes: week + DEBATE_WEEKS, accuserId: accuser, accusedId: accused, cause, measure, pressure: {}, stance: null, reply: null, incidentId, votes: {}, outcome: null };
  const cases = [...counted.council.cases, entry];
  const kept = cases.length > CASES_KEPT ? cases.filter(({ outcome }, rank) => outcome === null || rank >= cases.length - CASES_KEPT) : cases;
  const { playerId } = campaign.realm;
  const isOurs = accused === playerId || accuser === playerId;
  const realm = report({ ...counted, council: { ...counted.council, cases: kept } }, week, "councilCase", "diplomacy", { weight: accused === playerId ? 3 : isOurs ? 2 : 1, tone: accused === playerId ? "bad" : "plain", kingdoms: [accuser, accused], detail: `${cause}|${measure}` });
  return { ok: true, campaign: decide(withRealm(paid, realm), accuser, "complaint", "grievance", accused, cause) };
}

/* ---------- Débattre ---------- */

const caseOf = ({ realm }: Campaign, id: string) => realm.council.cases.find((entry) => entry.id === id);

/** Annonce la voix du joueur. Elle peut changer jusqu'au vote. */
export function takeStance(campaign: Campaign, caseId: string, stance: CouncilStance): CouncilResult {
  const entry = caseOf(campaign, caseId);
  const { playerId } = campaign.realm;
  if (!entry || entry.outcome !== null) return { ok: false, refusal: { reason: "caseClosed" } };
  if (entry.accuserId === playerId || entry.accusedId === playerId) return { ok: false, refusal: { reason: "involved" } };
  return { ok: true, campaign: editCase(campaign, caseId, { stance }) };
}

/** Gagne une cour à sa cause : des mots, des présents, et une parole qui pèse selon l'amitié. */
export function lobby(campaign: Campaign, caseId: string, target: KingdomId, side: "for" | "against"): CouncilResult {
  const entry = caseOf(campaign, caseId);
  const { playerId } = campaign.realm;
  if (!entry || entry.outcome !== null) return { ok: false, refusal: { reason: "caseClosed" } };
  if (target === entry.accuserId || target === entry.accusedId || target === playerId) return { ok: false, refusal: { reason: "involved" } };
  const key = `lobby:${caseId}:${target}`;
  if (campaign.realm.cooldowns[key] !== undefined) return { ok: false, refusal: { reason: "lobbied" } };
  const missing = missingOf(campaign, playerId, LOBBY_COST);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const paid = pay(campaign, playerId, LOBBY_COST);
  const swing = lobbySwing(campaign, target) * (side === "for" ? 1 : -1);
  const next = editCase(paid, caseId, { pressure: { ...entry.pressure, [target]: (entry.pressure[target] ?? 0) + swing } });
  return { ok: true, campaign: withRealm(next, setCooldown(next.realm, key, thisWeek(next))) };
}
export const lobbySwing = (campaign: Campaign, target: KingdomId): number => clamp(Math.round(10 + scoreBetween(campaign, campaign.realm.playerId, target) * 0.16), 3, 24);

export interface ReplyRule {
  cost: ResourceAmounts;
  /** Ce que la réponse change dans l'esprit de toutes les cours : négatif, elles se détournent de la plainte. */
  swing: number;
}
/** Nier convainc moins quand les faits sont connus ; payer éteint presque l'affaire. */
export const REPLIES: Readonly<Record<CouncilReply, ReplyRule>> = {
  apologise: { cost: { influence: 8 }, swing: -10 }, compensate: { cost: { gold: 260 }, swing: -26 }, deny: { cost: {}, swing: -5 }, counter: { cost: { influence: 18 }, swing: -8 },
};
export const REPLY_IDS = Object.keys(REPLIES) as CouncilReply[];

/** Réponse de l'accusé devant l'assemblée, une seule fois. */
export function replyTo(campaign: Campaign, caseId: string, reply: CouncilReply): CouncilResult {
  const entry = caseOf(campaign, caseId);
  if (!entry || entry.outcome !== null) return { ok: false, refusal: { reason: "caseClosed" } };
  const { accusedId, accuserId } = entry;
  if (entry.reply !== null) return { ok: false, refusal: { reason: "answered" } };
  if (reply === "counter" && !causeFor(campaign, accusedId, accuserId)) return { ok: false, refusal: { reason: "noCause" } };
  const { cost, swing } = REPLIES[reply];
  const missing = missingOf(campaign, accusedId, cost);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  let next = pay(campaign, accusedId, cost);
  // Une dénégation sonne faux quand le royaume a déjà la réputation de tromper.
  const honesty = reply === "deny" ? Math.round((50 - grievancesAgainst(next.realm, accuserId, accusedId).length * 25) * 0.1) : 0;
  const pressure = Object.fromEntries(standingKingdoms(next.realm).filter(({ id }) => id !== accuserId && id !== accusedId).map(({ id }) => [id, (entry.pressure[id] ?? 0) + swing - honesty]));
  next = editCase(next, caseId, { reply, pressure });
  if (reply === "apologise") next = withRealm(next, remember(next.realm, accusedId, accuserId, "settlement", 6));
  if (reply === "compensate") {
    next = pay(next, accuserId, { gold: -(cost.gold ?? 0) });
    next = withRealm(next, shiftTrust(remember(settleGrievances(next.realm, accuserId, accusedId), accusedId, accuserId, "settlement", 14), accusedId, accuserId, 6));
    // Le tort est réparé : la plainte tombe si l'accusateur n'a pas d'autre raison de la tenir.
    if (accusedId === next.realm.playerId && scoreBetween(next, accuserId, accusedId) > -30) next = close(next, { ...entry, reply }, "withdrawn");
  }
  if (reply === "counter") { const result = fileComplaint(next, accusedId, accuserId, "condemn"); if (result.ok) next = result.campaign; }
  return { ok: true, campaign: next };
}

/* ---------- Trancher ---------- */

function close(campaign: Campaign, entry: CouncilCase, outcome: NonNullable<CouncilCase["outcome"]>, votes: CouncilCase["votes"] = {}): Campaign {
  const week = thisWeek(campaign);
  const { playerId } = campaign.realm;
  const { accuserId, accusedId, measure } = entry;
  let next = editCase(campaign, entry.id, { outcome, votes, closes: week });
  const isOurs = [accuserId, accusedId].includes(playerId);
  next = withRealm(next, report(next.realm, week, "councilVerdict", "diplomacy", { weight: accusedId === playerId ? 3 : isOurs ? 2 : 1, tone: accusedId === playerId ? (outcome === "adopted" ? "bad" : "good") : "plain", kingdoms: [accuserId, accusedId], detail: `${outcome}|${measure}` }));
  // Chaque voix se sait : on se souvient de qui a parlé pour soi.
  for (const [id, vote] of Object.entries(votes)) {
    if (id === accuserId || id === accusedId || vote.stance === "abstain") continue;
    const sign = vote.stance === "for" ? 1 : -1;
    next = withRealm(next, remember(remember(next.realm, id, accuserId, "council", 3 * sign), id, accusedId, "council", -4 * sign));
  }
  if (outcome !== "adopted") return next;
  next = withRealm(next, settleGrievances(next.realm, accuserId, accusedId));
  for (const { id } of standingKingdoms(next.realm)) if (id !== accusedId) next = withRealm(next, shiftTrust(next.realm, id, accusedId, -2));
  if (accusedId === playerId) next = withDynasty(next, changeStanding(next.dynasty, { reputation: -4, prestige: -4 }));
  else next = withRealm(next, editKingdom(next.realm, accusedId, { stability: clamp(kingdomOf(next.realm, accusedId).stability - 4, 0, 100) }));
  if (measure === "condemn") return next;
  const members = Object.entries(votes).filter(([, { stance }]) => stance === "for").map(([id]) => id);
  const [id, counted] = takeRealmId(next.realm, "measure");
  next = withRealm(next, { ...counted, council: { ...counted.council, sanctions: [...counted.council.sanctions, { id, caseId: entry.id, targetId: accusedId, measure, since: week, until: week + SANCTION_WEEKS, members }] } });
  // Contre Memphis, la mesure passe par les douanes que les marchands connaissent déjà.
  if (accusedId === playerId) for (const member of members) next = sanction(next, member, measure === "tradeRestrictions" ? "embargo" : "tariff", SANCTION_WEEKS * 10, accuserId);
  return next;
}

/** Ce qu'une cour étrangère pense devoir porter devant l'assemblée. */
export function considerComplaint(campaign: Campaign, id: KingdomId): Campaign {
  const { realm } = campaign;
  const week = thisWeek(campaign);
  const last = realm.cooldowns[`complaint:${id}`];
  if (last !== undefined && week - last < 27) return campaign;
  const offender = standingKingdoms(realm).map((other) => ({ id: other.id, weight: grievancesAgainst(realm, id, other.id).filter((grievance) => week - grievance.week <= 9).reduce((most, grievance) => Math.max(most, grievance.weight), 0) }))
    .filter((entry) => entry.id !== id && entry.weight >= 10 && !alliesOf(realm, id).includes(entry.id)).sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id))[0];
  if (!offender || checkComplaint(campaign, id, offender.id) !== null) return campaign;
  const measure: CouncilMeasure = offender.weight >= 22 ? (TEMPERS[kingdomOf(realm, id).behaviour].war > 1.1 ? "tradeRestrictions" : "sanctions") : offender.weight >= 15 ? "sanctions" : "condemn";
  const draft = { id: "draft", week, closes: week, accuserId: id, accusedId: offender.id, cause: causeFor(campaign, id, offender.id)!, measure, pressure: {}, stance: null, reply: null, incidentId: null, votes: {}, outcome: null } satisfies CouncilCase;
  // Une plainte perdue d'avance humilie celui qui la porte : autant demander moins, ou se taire.
  const wins = (wanted: CouncilMeasure) => { const { for: yes, against } = tally(campaign, { ...draft, measure: wanted }); return yes > against * 0.8; };
  const chosen = wins(measure) ? measure : wins("condemn") ? "condemn" as const : null;
  if (!chosen) return campaign;
  const result = fileComplaint(campaign, id, offender.id, chosen);
  return result.ok ? withRealm(result.campaign, setCooldown(result.campaign.realm, `complaint:${id}`, week)) : campaign;
}

/** Une affaire de contrebande assez grave arrive d'elle-même devant l'assemblée. */
export function denounceSmuggling(campaign: Campaign, kingdomId: KingdomId, incidentId: string, severity: IncidentSeverity, isPublic: boolean): Campaign {
  const { playerId } = campaign.realm;
  const next = withRealm(campaign, aggrieve(campaign.realm, playerId, kingdomId, "smuggling", { minor: 5, serious: 11, grave: 20 }[severity], thisWeek(campaign)));
  if (!isPublic || isOpen(next, kingdomId, playerId)) return next;
  const result = fileComplaint(next, kingdomId, playerId, severity === "grave" ? "sanctions" : "condemn", incidentId);
  return result.ok ? result.campaign : next;
}
/** L'accusateur retire sa plainte quand l'affaire s'est réglée sans l'assemblée. */
export function withdrawCase(campaign: Campaign, incidentId: string): Campaign {
  const entry = openCases(campaign).find((other) => other.incidentId === incidentId);
  if (!entry) return campaign;
  const next = close(campaign, entry, "withdrawn");
  return withRealm(next, settleGrievances(next.realm, entry.accuserId, entry.accusedId));
}

/* ---------- Sommets ---------- */

export function checkSummit(campaign: Campaign, host: KingdomId): CouncilRefusal | null {
  const { realm } = campaign;
  const { summit, lastSummit } = realm.council;
  if (summit || (lastSummit !== null && thisWeek(campaign) - lastSummit < SUMMIT_REST)) return { reason: "summitSoon" };
  if (realm.wars.some((war) => war.end === null && (war.attackerId === host || war.defenderId === host))) return { reason: "atWarHost" };
  const missing = missingOf(campaign, host, SUMMIT_COST);
  return missing && { reason: "resources", missing };
}
/** Souverains qui feraient le voyage. */
export const summitGuests = (campaign: Campaign, host: KingdomId): readonly KingdomId[] =>
  standingKingdoms(campaign.realm).filter(({ id }) => id !== host && !areAtWar(campaign.realm, id, host) && scoreBetween(campaign, id, host) > -18).map(({ id }) => id);

export function callSummit(campaign: Campaign, host: KingdomId, topic: SummitTopic): CouncilResult {
  const refusal = checkSummit(campaign, host);
  if (refusal) return { ok: false, refusal };
  const week = thisWeek(campaign);
  const paid = pay(campaign, host, SUMMIT_COST);
  const [id, counted] = takeRealmId(paid.realm, "summit");
  const summit: Summit = { id, hostId: host, topic, week, until: week + SUMMIT_WEEKS, guests: summitGuests(campaign, host) };
  return { ok: true, campaign: withRealm(paid, report({ ...counted, council: { ...counted.council, summit, lastSummit: week } }, week, "summit", "diplomacy", { weight: host === paid.realm.playerId ? 2 : 1, tone: "good", kingdoms: [host], detail: topic })) };
}

/** Un sommet s'achève : les souverains qui se sont parlé se méfient un peu moins. */
function closeSummit(campaign: Campaign, { hostId, topic, guests }: Summit): Campaign {
  let { realm } = campaign;
  const present = [hostId, ...guests].filter((id) => kingdomOf(realm, id).fallenWeek === null);
  for (const [rank, a] of present.entries()) for (const b of present.slice(rank + 1)) {
    const isHost = a === hostId;
    realm = remember(realm, a, b, topic === "commerce" ? "commerce" : "council", isHost ? 7 : 3);
    realm = shiftTrust(realm, a, b, topic === "peace" ? 5 : 2);
  }
  if (topic === "science") for (const id of present) { const { study } = kingdomOf(realm, id); if (study) realm = editKingdom(realm, id, { study: { ...study, points: study.points + 40 } }); }
  let next = withRealm(campaign, { ...realm, council: { ...realm.council, summit: null } });
  if (topic === "science" && present.includes(realm.playerId)) next = { ...next, research: { ...next.research, insight: next.research.insight + 25 } };
  if (hostId === realm.playerId) next = withDynasty(next, changeStanding(next.dynasty, { prestige: 6, reputation: 2 }));
  return next;
}

/* ---------- Une semaine d'assemblée ---------- */

/** Influence dont dispose un royaume lésé par des sanctions : elles coûtent chaque semaine à celui qu'elles visent. */
const SANCTION_COST = 14;

export function advanceCouncil(campaign: Campaign): Campaign {
  const week = thisWeek(campaign);
  let next = campaign;
  for (const entry of openCases(next)) {
    const isMoot = [entry.accuserId, entry.accusedId].some((id) => kingdomOf(next.realm, id).fallenWeek !== null);
    if (isMoot) next = close(next, entry, "withdrawn");
    else if (week >= entry.closes) { const count = tally(next, entry); next = close(next, entry, count.isAdopted ? "adopted" : "rejected", count.votes); }
    // Un accusé étranger se défend selon son caractère.
    else if (entry.reply === null && entry.accusedId !== next.realm.playerId && week > entry.week) {
      const { behaviour, stocks } = kingdomOf(next.realm, entry.accusedId);
      const result = replyTo(next, entry.id, behaviour === "aggressive" || behaviour === "isolationist" ? "deny" : stocks.gold > 500 && behaviour === "diplomatic" ? "compensate" : stocks.influence >= 8 ? "apologise" : "deny");
      if (result.ok) next = result.campaign;
    }
  }
  const { council } = next.realm;
  if (council.sanctions.some(({ until }) => until <= week)) next = withCouncil(next, { sanctions: council.sanctions.filter(({ until }) => until > week) });
  for (const { targetId } of activeSanctions(next)) if (targetId !== next.realm.playerId) { const { stocks } = kingdomOf(next.realm, targetId); next = withRealm(next, editKingdom(next.realm, targetId, { stocks: { ...stocks, gold: Math.max(0, stocks.gold - SANCTION_COST) } })); }
  if (council.summit && week >= council.summit.until) next = closeSummit(next, council.summit);
  // Une cour diplomatique et riche réunit parfois les autres.
  if (!next.realm.council.summit && week % 9 === 0 && week > 27) {
    const random = realmRandom(campaign.worldSeed, `summit-${week}`);
    const host = foreignKingdoms(next.realm).filter(({ behaviour, stocks }) => behaviour === "diplomatic" && stocks.gold > 600).sort((a, b) => influenceIn(next, b.id) - influenceIn(next, a.id))[0];
    if (host && random.chance(0.35)) { const result = callSummit(next, host.id, host.ambition === "controlTrade" ? "commerce" : "peace"); if (result.ok) next = decide(result.campaign, host.id, "treaty", "policy", null, "summit"); }
  }
  return next;
}

export { influenceIn, readVote, tally };
