import { missingFor, spend } from "@/core/economy/inventory";
import { changeOpinion, loyaltyOf } from "@/core/dynasty/relationships";
import { changeStanding } from "@/core/dynasty/standing";
import { rulerOf } from "@/core/dynasty/query";
import { changeStance } from "@/core/families/houses";
import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { alliesOf, areAtWar, clamp, foreignKingdoms, kingdomOf } from "@/core/realm/query";
import { remember, scoreBetween } from "@/core/realm/relations";
import { denounceSmuggling, withdrawCase } from "@/core/council/council";
import { activeAgreements, endAgreement } from "@/core/trade/contracts";
import { CATALOGUE } from "@/core/trade/goods";
import { dependenceOf } from "@/core/trade/markets";
import { commerceSkill, creditMerchant } from "@/core/trade/merchants";
import { commercialReputation, markTrade, sanction } from "@/core/trade/reputation";
import { accusationWeight, accuse, answersInSummat, isSummatAnswer, tracesOf, viewSummatAnswer, type Accusation } from "@/core/summat/accusations";
import { enactPolicy, setStance, swayHouses } from "@/core/summat/policy";
import { isSummGood } from "@/core/summat/state";
import type { Campaign, CharacterId, CovertOperation, ForeignReaction, Incident, IncidentAnswer, IncidentOutcome, IncidentSeverity, KingdomId, ResourceAmounts, SummatOrigin } from "@/core/types";
import { randomFor } from "@/core/world/seed";

const ANSWER_DAYS = 12;
const INCIDENTS_KEPT = 16;
const RECENT_DAYS = 360;
const COVERT = { to: "view", view: "covert" } as const;

/* ---------- La découverte ---------- */

/** Gravité : la valeur, la nature de la marchandise, les affaires passées et la guerre. */
export function severityOf(campaign: Campaign, { kingdomId, good, quantity }: Pick<CovertOperation, "kingdomId" | "good" | "quantity">, extra = 0): IncidentSeverity {
  const { covert, realm, day } = campaign;
  const past = covert.incidents.filter((incident) => incident.kingdomId === kingdomId && day - incident.day < RECENT_DAYS).length;
  const points = (CATALOGUE[good].value * quantity) / 220 + (CATALOGUE[good].class === "restricted" ? 1.1 : 0) + past * 1.1 + (areAtWar(realm, realm.playerId, kingdomId) ? 1 : 0) + extra;
  return points < 1.8 ? "minor" : points < 3.6 ? "serious" : "grave";
}

/** Ce qu'un royaume gagne à réagir de telle ou telle façon. Son caractère, ses besoins et la gravité décident ; le hasard ne fait que départager. */
export function reactionWeights(campaign: Campaign, kingdomId: KingdomId, severity: IncidentSeverity): readonly { id: ForeignReaction; weight: number }[] {
  const { realm } = campaign;
  const { behaviour, government, ambition } = kingdomOf(realm, kingdomId);
  const relation = scoreBetween(campaign, realm.playerId, kingdomId);
  const need = dependenceOf(campaign, kingdomId);
  const heavy = { minor: 0, serious: 1, grave: 2 }[severity];
  const friends = alliesOf(realm, kingdomId).filter((id) => id !== realm.playerId).length;
  const gains = behaviour === "opportunistic" || government === "merchantRepublic" || ambition === "controlTrade";
  const all: Record<ForeignReaction, number> = {
    tolerate: severity === "grave" ? 0 : (gains ? 3 : 0.4) + need / 20 + Math.max(0, relation) / 25 - heavy * 2,
    explain: 3 - heavy + Math.max(0, relation) / 30 + (behaviour === "diplomatic" ? 2 : 0),
    complain: 3 + (behaviour === "cautious" ? 1.5 : 0) - heavy * 0.5,
    exploit: gains ? 2 + heavy * 1.5 : 0.3,
    suspend: heavy === 0 ? 0 : 1 + heavy + (behaviour === "isolationist" ? 2 : 0) - need / 30,
    denounce: heavy === 0 ? 0 : heavy * 1.5 + Math.max(0, -relation) / 20 + (behaviour === "aggressive" ? 2 : 0),
    // Entraîner des alliés demande une affaire grave et des amis pour l'écouter.
    coalition: heavy < 2 || friends === 0 ? 0 : 1 + friends + Math.max(0, -relation) / 18,
  };
  return (Object.entries(all) as [ForeignReaction, number][]).map(([id, weight]) => ({ id, weight: Math.max(0, weight) })).filter(({ weight }) => weight > 0);
}

function chooseReaction(campaign: Campaign, id: string, kingdomId: KingdomId, severity: IncidentSeverity): ForeignReaction {
  const weights = reactionWeights(campaign, kingdomId, severity);
  let roll = randomFor(campaign.worldSeed, `reaction-${id}`).next() * weights.reduce((sum, { weight }) => sum + weight, 0);
  return weights.find(({ weight }) => (roll -= weight) < 0)?.id ?? "complain";
}

const DETAINED: Readonly<Record<IncidentSeverity, number>> = { minor: 0, serious: 60, grave: 120 };
const FINE: Readonly<Record<IncidentSeverity, number>> = { minor: 0.35, serious: 0.7, grave: 1.1 };

/** La cargaison est saisie. Selon la gravité, l'agent est arrêté ; puis le royaume choisit sa réaction. */
export function openIncident(campaign: Campaign, operation: CovertOperation, origin: SummatOrigin = "state"): Campaign {
  const { kingdomId, good, quantity, agentId, siteId, spent } = operation;
  const { covert, realm, day } = campaign;
  const id = `incident-${covert.nextId}`;
  // Une cargaison de Summat ouvre une seconde question : qui l'a envoyée ?
  const accusation: Accusation | null = isSummGood(good) ? accuse(campaign, id, kingdomId, origin, tracesOf(operation)) : null;
  const severity = severityOf(campaign, operation, accusation ? accusationWeight(campaign, kingdomId, accusation.claim) : 0);
  const reaction = chooseReaction(campaign, id, kingdomId, severity);
  const kingdom = kingdomOf(realm, kingdomId).name;
  const told = reaction === "denounce" ? foreignKingdoms(realm).filter((other) => other.id !== kingdomId).map((other) => other.id) : reaction === "coalition" ? alliesOf(realm, kingdomId).filter((other) => other !== realm.playerId) : [];
  const fine = Math.max(30, Math.round((CATALOGUE[good].value * quantity * FINE[severity] * (reaction === "exploit" ? 1.5 : 1)) / 10) * 10);
  const isTolerated = reaction === "tolerate";
  const incident: Incident = { id, day, kingdomId, siteId, good, quantity, agentId, severity, reaction, fine, told, answerBy: isTolerated ? null : day + ANSWER_DAYS, answer: null, outcome: isTolerated ? "tolerated" : null, ...accusation };
  const incidents = [...covert.incidents, incident];
  const kept = incidents.length > INCIDENTS_KEPT ? incidents.filter((other, rank) => other.answerBy !== null || rank >= incidents.length - INCIDENTS_KEPT) : incidents;
  let next: Campaign = { ...campaign, covert: { ...covert, nextId: covert.nextId + 1, incidents: kept, profit: covert.profit - spent, suspicion: { ...covert.suspicion, [kingdomId]: clamp((covert.suspicion[kingdomId] ?? 0) + { minor: 14, serious: 24, grave: 34 }[severity], 0, 100) } } };
  next = creditMerchant(next, agentId, { incident: true, loss: true });
  if (isTolerated) return note(next, "tolerated", { weight: 2, tone: "plain", params: { good, quantity, kingdom }, link: COVERT });
  if (agentId && DETAINED[severity] > 0) next = { ...next, covert: { ...next.covert, detained: { ...next.covert.detained, [agentId]: day + DETAINED[severity] } } };
  next = withRealm(next, remember(next.realm, realm.playerId, kingdomId, "smuggling", { minor: -4, serious: -8, grave: -14 }[severity]));
  next = markTrade(next, "smuggling", { minor: -4, serious: -7, grave: -11 }[severity]);
  // Les contrats qui exigent une conduite irréprochable tombent aussitôt.
  for (const agreement of activeAgreements(next)) if (agreement.kingdomId === kingdomId && agreement.conditions.includes("clean")) next = endAgreement(next, agreement.id, "broken");
  next = applyReaction(next, incident);
  // Un tort grave laisse une trace entre les deux cours, et peut finir devant le Concile.
  next = denounceSmuggling(next, kingdomId, id, severity, reaction === "denounce" || reaction === "coalition" || (reaction === "complain" && severity !== "minor"));
  return note(next, "smugglersCaught", { weight: severity === "minor" ? 2 : 3, tone: "bad", params: { good, quantity, kingdom, reaction, days: ANSWER_DAYS, claim: accusation?.claim ?? "" }, link: COVERT });
}

/** Ce que le royaume fait sans attendre de réponse. */
function applyReaction(campaign: Campaign, { kingdomId, reaction, severity, told }: Incident): Campaign {
  const { realm } = campaign;
  const kingdom = kingdomOf(realm, kingdomId).name;
  let next = sanction(campaign, kingdomId, "inspections", 120);
  if (reaction === "suspend") {
    next = sanction(next, kingdomId, "suspension", severity === "grave" ? 120 : 70);
    next = note(next, "sanctioned", { weight: 2, tone: "bad", params: { kingdom, kind: "suspension" }, link: { to: "kingdom", id: kingdomId } });
  }
  if (reaction === "denounce" || reaction === "coalition") {
    for (const other of told) next = withRealm(next, remember(next.realm, realm.playerId, other, "smuggling", reaction === "denounce" ? -3 : -6));
    next = { ...next, dynasty: changeStanding(next.dynasty, { reputation: severity === "grave" ? -4 : -2 }) };
    next = note(next, "denounced", { weight: 3, tone: "bad", params: { kingdom, count: told.length }, link: COVERT });
  }
  return next;
}

/* ---------- La réponse du trône ---------- */

export const ANSWERS: readonly IncidentAnswer[] = ["admit", "deny", "compensate", "recall", "abandon", "negotiate", "blame", "accept"];
export interface AnswerView {
  id: IncidentAnswer;
  /** Chance que l'affaire se calme ; 100 quand rien n'est laissé au hasard. */
  chance: number;
  cost: ResourceAmounts;
  refusal: "noAgent" | "notPlausible" | "resources" | null;
  factors: readonly { id: "relation" | "ruler" | "proof" | "reputation" | "past" | "agent" | "severity" | "need" | "control"; points: number }[];
}

const pastWith = ({ covert, day }: Campaign, { kingdomId, id }: Incident): number => covert.incidents.filter((other) => other.kingdomId === kingdomId && other.id !== id && day - other.day < RECENT_DAYS).length;

/** Réponses ouvertes dans cette affaire : une affaire de Summat en offre d'autres. */
export const answersFor = ({ good }: Pick<Incident, "good">): readonly IncidentAnswer[] => [...ANSWERS, ...answersInSummat(good)];

/** Ce que chaque réponse coûte et ce qu'elle a de chances de réussir. Nier ou négocier n'est jamais sûr. */
export function viewAnswer(campaign: Campaign, incident: Incident, id: IncidentAnswer): AnswerView {
  const { dynasty, realm } = campaign;
  const { kingdomId, severity, fine, agentId } = incident;
  const heavy = { minor: 0, serious: 1, grave: 2 }[severity];
  const agent = agentId ? dynasty.characters[agentId] : undefined;
  const relation = scoreBetween(campaign, realm.playerId, kingdomId);
  const envoy = rulerOf(dynasty).attributes.diplomacy;
  const past = pastWith(campaign, incident);
  const summat = isSummatAnswer(id) ? viewSummatAnswer(campaign, incident, id, { diplomacy: envoy, past }) : null;
  // Des preuves solides rendent tout démenti plus difficile.
  const proof = incident.evidence === undefined ? 0 : Math.round((50 - incident.evidence) * 0.4);
  const cost: ResourceAmounts = summat ? summat.cost : id === "admit" ? { gold: Math.round(fine * 0.5) } : id === "compensate" ? { gold: fine } : id === "negotiate" ? { gold: Math.round(fine * 0.3), influence: 6 + heavy * 4 } : {};
  const factors = ((): AnswerView["factors"] => {
    if (summat) return summat.factors;
    switch (id) {
      case "deny": return [{ id: "proof", points: 42 - heavy * 14 + proof }, { id: "ruler", points: (envoy - 5) * 3 }, { id: "reputation", points: (commercialReputation(campaign) - 50) * 0.4 }, { id: "past", points: -past * 18 }, { id: "agent", points: agent && loyaltyOf(dynasty, agent) >= 60 ? 6 : -6 }];
      case "negotiate": return [{ id: "severity", points: 58 - heavy * 14 }, { id: "relation", points: relation * 0.35 }, { id: "ruler", points: (envoy - 5) * 4 }, { id: "need", points: dependenceOf(campaign, kingdomId) * 0.25 }, { id: "past", points: -past * 10 }];
      case "blame": return [{ id: "proof", points: (agent ? 40 : 62) + (incident.claim === "state" ? Math.min(0, proof) : 0) }, { id: "severity", points: -heavy * 10 }, { id: "agent", points: agent ? (commerceSkill(campaign, agent) - 5) * -2 : 0 }, { id: "past", points: -past * 16 }];
      case "admit": return [{ id: "severity", points: 82 - heavy * 14 }, { id: "relation", points: relation * 0.2 }, { id: "past", points: -past * 8 }];
      default: return [];
    }
  })().map((factor) => ({ ...factor, points: Math.round(factor.points) })).filter(({ points }) => points !== 0);
  const chance = factors.length === 0 ? 100 : clamp(factors.reduce((sum, { points }) => sum + points, 0), 5, 92);
  const refusal = (id === "recall" && !agent) ? "noAgent" : id === "blame" && past >= 2 ? "notPlausible" : missingFor(campaign.stocks, cost) ? "resources" : null;
  return { id, chance, cost, refusal, factors };
}

export type AnswerRefusal = { reason: "affairClosed" } | { reason: "noAgent" } | { reason: "notPlausible" } | { reason: "resources"; missing: ResourceAmounts };

/** Répond à un royaume. L'issue dépend de la réponse et de la chance annoncée ; elle ne se tire qu'une fois. */
export function answerIncident(campaign: Campaign, incidentId: string, answer: IncidentAnswer): { ok: true; campaign: Campaign } | { ok: false; refusal: AnswerRefusal } {
  const incident = campaign.covert.incidents.find(({ id }) => id === incidentId);
  if (!incident || incident.answerBy === null) return { ok: false, refusal: { reason: "affairClosed" } };
  const { refusal, cost, chance } = viewAnswer(campaign, incident, answer);
  if (refusal === "resources") return { ok: false, refusal: { reason: "resources", missing: missingFor(campaign.stocks, cost)! } };
  if (refusal) return { ok: false, refusal: { reason: refusal } };
  const isWon = randomFor(campaign.worldSeed, `answer-${incidentId}-${answer}`).next() * 100 < chance;
  return { ok: true, campaign: conclude(spend(campaign, cost, "realm"), incident, answer, isWon) };
}

function conclude(campaign: Campaign, incident: Incident, answer: IncidentAnswer | "silence", isWon: boolean): Campaign {
  const { kingdomId, agentId, severity } = incident;
  const { playerId } = campaign.realm;
  const heavy = { minor: 0, serious: 1, grave: 2 }[severity];
  let next = campaign;
  const bond = (amount: number) => { next = withRealm(next, remember(next.realm, playerId, kingdomId, "smuggling", amount)); };
  const honour = (amount: number) => { next = markTrade(next, amount > 0 ? "honesty" : "smuggling", amount); };
  let outcome: IncidentOutcome;
  switch (answer) {
    case "admit": bond(isWon ? 5 : 1); honour(isWon ? 4 : 2); outcome = isWon ? "settled" : "punished"; break;
    case "compensate": bond(6 + heavy); honour(3); next = ease(release(next, agentId), kingdomId); outcome = "settled"; break;
    case "negotiate": outcome = isWon ? "forgiven" : "punished"; bond(isWon ? 7 : -2); if (isWon) next = ease(release(next, agentId), kingdomId); break;
    case "deny": outcome = isWon ? "forgiven" : "scandal"; bond(isWon ? 4 : -8 - heavy * 2); honour(isWon ? 2 : -6); break;
    case "blame": outcome = isWon ? "settled" : "scandal"; bond(isWon ? 4 : -6); honour(isWon ? 1 : -4); next = displease(next, agentId, -30); break;
    case "recall": outcome = "settled"; bond(3); honour(1); next = displease(retire(next, agentId), agentId, -10); break;
    case "abandon": outcome = "settled"; bond(2); next = { ...next, covert: { ...next.covert, offers: next.covert.offers.filter((offer) => offer.kingdomId !== kingdomId) } }; break;
    case "accept": outcome = "punished"; break;
    // Coopérer : les deux polices travaillent ensemble, et les réseaux privés en font les frais.
    case "cooperate": outcome = isWon ? "settled" : "punished"; bond(isWon ? 7 : 1); honour(isWon ? 3 : 0); if (next.industry.networks === "tolerate") next = setStance(next, "watch"); if (isWon) next = ease(calm(next, kingdomId, 25), kingdomId); break;
    case "punish": outcome = isWon ? "settled" : "punished"; bond(isWon ? 5 : 0); next = swayHouses(setStance(next, "crackdown"), { merchant: -7 }); break;
    case "restrict": outcome = "settled"; bond(6); next = enactPolicy(next, "strict"); break;
    // Défendre sa souveraineté : la maison en sort grandie, la frontière plus froide.
    case "defend": outcome = isWon ? "forgiven" : "punished"; bond(isWon ? -1 : -7); next = { ...next, dynasty: changeStanding(next.dynasty, { prestige: 3, legitimacy: 1 }) }; break;
    case "persist": outcome = isWon ? "forgiven" : "scandal"; bond(isWon ? 0 : -9 - heavy * 2); if (!isWon) { honour(-6); next = calm(next, kingdomId, -20); } break;
    case "silence": outcome = "punished"; bond(-4 - heavy * 2); honour(-3); break;
  }
  if (outcome === "punished" || outcome === "scandal") next = punish(next, incident, outcome === "scandal");
  // Une affaire réglée entre les deux cours n'a plus à être jugée par les autres.
  if (outcome === "settled" || outcome === "forgiven") next = withdrawCase(next, incident.id);
  const closed: Incident = { ...incident, answer, outcome, answerBy: null };
  next = { ...next, covert: { ...next.covert, incidents: next.covert.incidents.map((other) => (other.id === incident.id ? closed : other)) } };
  return note(next, "affairClosed", { weight: 2, tone: outcome === "punished" || outcome === "scandal" ? "bad" : "good", params: { kingdom: kingdomOf(next.realm, kingdomId).name, outcome, answer }, link: COVERT });
}

/** Sanctions d'une affaire mal finie. Jamais une guerre : une contrebande ne vaut pas une armée. */
function punish(campaign: Campaign, { kingdomId, severity, reaction, told }: Incident, isScandal: boolean): Campaign {
  const { realm } = campaign;
  const kingdom = kingdomOf(realm, kingdomId).name;
  const link = { to: "kingdom", id: kingdomId } as const;
  let next = campaign;
  if (severity === "minor") next = sanction(next, kingdomId, "inspections", isScandal ? 150 : 90);
  else {
    const isHard = severity === "grave" || isScandal;
    next = sanction(next, kingdomId, isHard && reaction !== "exploit" ? "embargo" : "tariff", severity === "grave" ? 180 : 110);
    next = note(next, isHard && reaction !== "exploit" ? "embargoed" : "sanctioned", { weight: 2, tone: "bad", params: { kingdom, by: "theirs", kind: "tariff" }, link });
  }
  if (isScandal) next = { ...next, dynasty: changeStanding(next.dynasty, { reputation: -3, prestige: -2 }) };
  // Les alliés prévenus suivent le royaume lésé, sauf ceux que Memphis tient par le commerce.
  if (reaction === "coalition") {
    const followers = told.filter((id) => kingdomOf(realm, id).fallenWeek === null && scoreBetween(next, realm.playerId, id) < 25 && dependenceOf(next, id) < 40);
    for (const id of followers) next = sanction(next, id, "embargo", 100, kingdomId);
    if (followers.length > 0) next = note(next, "embargoed", { weight: 3, tone: "bad", params: { kingdom, by: "allies", count: followers.length }, link });
  }
  return next;
}
/** La méfiance retombe d'autant de points, ou monte si le nombre est négatif. */
const calm = (campaign: Campaign, kingdomId: KingdomId, points: number): Campaign => ({ ...campaign, covert: { ...campaign.covert, suspicion: { ...campaign.covert.suspicion, [kingdomId]: clamp((campaign.covert.suspicion[kingdomId] ?? 0) - points, 0, 100) } } });
const release = (campaign: Campaign, agentId: CharacterId | null): Campaign => {
  if (!agentId || campaign.covert.detained[agentId] === undefined) return campaign;
  const detained = Object.fromEntries(Object.entries(campaign.covert.detained).filter(([id]) => id !== agentId));
  return { ...campaign, covert: { ...campaign.covert, detained } };
};
/** Une affaire réglée à l'amiable rouvre les routes. */
const ease = (campaign: Campaign, kingdomId: KingdomId): Campaign => ({ ...campaign, trade: { ...campaign.trade, sanctions: campaign.trade.sanctions.filter((other) => other.kingdomId !== kingdomId || (other.kind !== "suspension" && other.kind !== "tariff")) } });
/** Un marchand rappelé quitte ses routes. */
const retire = (campaign: Campaign, agentId: CharacterId | null): Campaign => release({ ...campaign, trade: { ...campaign.trade, routes: campaign.trade.routes.map((route) => (agentId && route.merchantId === agentId ? { ...route, merchantId: null } : route)) } }, agentId);
function displease(campaign: Campaign, agentId: CharacterId | null, opinion: number): Campaign {
  if (!agentId) return campaign;
  const house = Object.values(campaign.families.houses).find(({ members }) => members.includes(agentId));
  const families = house ? changeStance(campaign.families, house.id, Math.round(opinion / 3)) : campaign.families;
  return { ...campaign, families, dynasty: changeOpinion(campaign.dynasty, agentId, opinion) };
}

/* ---------- Le temps ---------- */

/** Un silence vaut réponse, et un marchand retenu finit par rentrer. */
export function advanceIncidents(campaign: Campaign): Campaign {
  const { covert, day } = campaign;
  let next = campaign;
  for (const incident of covert.incidents) if (incident.answerBy !== null && incident.answerBy <= day) next = conclude(next, incident, "silence", false);
  if (Object.values(covert.detained).some((until) => until <= day)) next = { ...next, covert: { ...next.covert, detained: Object.fromEntries(Object.entries(next.covert.detained).filter(([, until]) => until > day)) } };
  return next;
}
export const openIncidents = ({ covert }: Pick<Campaign, "covert">): readonly Incident[] => covert.incidents.filter(({ answerBy }) => answerBy !== null);

/** La méfiance retombe d'un point par semaine. */
export function calmSuspicion(campaign: Campaign): Campaign {
  const { covert } = campaign;
  if (Object.keys(covert.suspicion).length === 0) return campaign;
  return { ...campaign, covert: { ...covert, suspicion: Object.fromEntries(Object.entries(covert.suspicion).map(([id, value]) => [id, Math.max(0, value - 1)] as const).filter(([, value]) => value > 0)) } };
}
