import { DAYS_PER_WEEK, WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { clamp } from "@/core/dynasty/attributes";
import { addCharacters, editCharacter, record, takeId, withDynasty } from "@/core/dynasty/edit";
import { dynastyRandom } from "@/core/dynasty/generation";
import { join } from "@/core/dynasty/marriage";
import { characterOf, childrenOf, isAlive, reignOf, rulerOf } from "@/core/dynasty/query";
import { changeStanding, housePrestige } from "@/core/dynasty/standing";
import { heirOf } from "@/core/dynasty/succession";
import { ageAt, isAdult } from "@/core/dynasty/time";
import { affinity } from "@/core/dynasty/traits";
import { missingFor, receive, spend } from "@/core/economy/inventory";
import { boonOf } from "@/core/empire/boons";
import { shareKnown } from "@/core/exploration/fog";
import { note } from "@/core/journal";
import { removeRoyal } from "@/core/lineage/courts";
import { willOf } from "@/core/lineage/household";
import { addMark, lifeOf } from "@/core/lineage/life";
import { takeLineageId, withLineage } from "@/core/lineage/state";
import { TERMS, addCosts, areSoundTerms, costOfTerms, honourTerms } from "@/core/lineage/terms";
import { bindTie } from "@/core/lineage/ties";
import { rulesOf } from "@/core/difficulty";
import { openContact } from "@/core/realm/diplomacy";
import { withRealm } from "@/core/realm/edit";
import { sign } from "@/core/realm/treaties";
import { bondKey, rememberBond } from "./bonds";
import { areAtWar, foreignKingdoms, kingdomOf, treatyBetween } from "@/core/realm/query";
import { remember, scoreBetween } from "@/core/realm/relations";
import type { Campaign, Character, CharacterId, HouseId, KingdomId, MarriageProposal, OfferId, ResourceAmounts, TermId } from "@/core/types";
import { changeFeud, changeStance, editHouse, greatHouses, houseOfPerson, livingMembers, recordHouse } from "./houses";
import { isCloseKin } from "./kin";

/** Dots, selon l'ampleur de l'offre. Une cour étrangère attend et apporte davantage. */
export const DOWRY: Readonly<Record<OfferId, { house: ResourceAmounts; foreign: ResourceAmounts; points: number }>> = {
  modest: { house: { gold: 100, influence: 6 }, foreign: { gold: 220, influence: 12 }, points: -6 },
  fair: { house: { gold: 260, influence: 10 }, foreign: { gold: 480, influence: 20 }, points: 7 },
  rich: { house: { gold: 560, influence: 14 }, foreign: { gold: 950, influence: 28 }, points: 19 },
};
export const OFFERS: readonly OfferId[] = ["modest", "fair", "rich"];
export const MARRIAGE_AGE = 16;
export const ANSWER_DAYS = 12;
/** Une proposition reçue attend trois semaines. */
const PATIENCE_DAYS = 3 * DAYS_PER_WEEK;
const ACCEPTS = 18;
const CLOSE_MISS = 16;

export interface Match {
  partner: Character;
  houseId: HouseId | null;
  kingdomId: KingdomId | null;
}

export const dowryOf = (offer: OfferId, isForeign: boolean): ResourceAmounts => DOWRY[offer][isForeign ? "foreign" : "house"];

/** Vrai si le trône peut arranger le mariage de cette personne. */
export function isMarriageable({ dynasty, families, day }: Pick<Campaign, "dynasty" | "families" | "day">, person: Character): boolean {
  const week = weekOf(day);
  return person.royal && isAlive(person) && !person.spouse && isAdult(person, week) && ageAt(person, week) <= 62 && characterOf(dynasty, person.id) !== undefined && !families.proposals.some(({ personId }) => personId === person.id);
}

/** Personnes libres d'une cour étrangère : la famille du trône d'abord, puis la première maison noble du pays. */
export function foreignMatches({ lineage, day }: Pick<Campaign, "lineage" | "day">, kingdomId: KingdomId): readonly Character[] {
  const court = lineage.courts[kingdomId];
  const week = weekOf(day);
  return court ? [...court.royals, ...court.nobles].filter((person) => !person.spouse && isAdult(person, week)) : [];
}
export const isRoyalMatch = ({ partner, kingdomId }: Pick<Match, "partner" | "kingdomId">): boolean => kingdomId !== null && partner.origin === "royalBirth";
/** Une cour ne laisse pas partir la seule personne qui pourrait encore porter sa couronne. */
export const isLastOfLine = ({ lineage, realm, day }: Pick<Campaign, "lineage" | "realm" | "day">, { partner, kingdomId }: Pick<Match, "partner" | "kingdomId">): boolean =>
  kingdomId !== null && partner.origin === "royalBirth" && kingdomOf(realm, kingdomId).heir === null && (lineage.courts[kingdomId]?.royals.filter((person) => isAdult(person, weekOf(day))).length ?? 0) <= 1;

/** On ne demande la main de personne à une cour dont on n'a jamais vu la capitale. */
export const isKnownCourt = (campaign: Campaign, id: KingdomId): boolean => shareKnown(campaign, kingdomOf(campaign.realm, id).capitalId) > 0;

/** Partis possibles : les célibataires des grandes maisons, puis les cours étrangères connues et en paix. */
export function matchesFor(campaign: Campaign, id: CharacterId): readonly Match[] {
  const { dynasty, families, realm, day } = campaign;
  const person = characterOf(dynasty, id);
  if (!isMarriageable(campaign, person)) return [];
  const week = weekOf(day);
  const taken = new Set(families.proposals.map(({ partner }) => partner.id));
  const local = greatHouses(families).flatMap((house) =>
    livingMembers(campaign, house).filter((other) => !other.spouse && !other.royal && isAdult(other, week) && Math.abs(ageAt(other, week) - ageAt(person, week)) <= 20 && !isCloseKin(dynasty, person, other) && !taken.has(other.id))
      .map((partner) => ({ partner, houseId: house.id, kingdomId: null })));
  const abroad = foreignKingdoms(realm).filter(({ id: other }) => isKnownCourt(campaign, other) && !areAtWar(realm, realm.playerId, other)).flatMap((kingdom) =>
    foreignMatches(campaign, kingdom.id).filter((partner) => partner.gender !== person.gender && !taken.has(partner.id) && Math.abs(ageAt(partner, week) - ageAt(person, week)) <= 20)
      .map((partner) => ({ partner, houseId: null, kingdomId: kingdom.id })));
  return [...local, ...abroad];
}

export type MatchReason = "relation" | "stance" | "prestige" | "rank" | "affinity" | "age" | "offer" | "envoys" | "noChildren" | "scandal" | "terms" | "wish" | "bargain" | "standing" | "lastOfLine" | "royalBlood" | "birth" | "refused";

/** Mariages royaux encore vivants. Chaque couronne déjà liée à la maison rend les autres plus méfiantes. */
const royalTies = ({ lineage, dynasty }: Campaign): number => lineage.marriages.filter(({ isRoyal, personId, partnerId }) => isRoyal && [personId, partnerId].every((id) => dynasty.characters[id]?.deathWeek === null)).length;

/** Ce que pèse une demande aux yeux de l'autre famille. Tout y est connu d'avance, sauf une légère humeur. */
export function matchFactors(campaign: Campaign, person: Character, { partner, houseId, kingdomId }: Match, offer: OfferId, terms: readonly TermId[] = []): readonly { id: MatchReason; points: number }[] {
  const { dynasty, families, realm, day } = campaign;
  const week = weekOf(day);
  const house = houseId ? families.houses[houseId] : undefined;
  const gap = Math.abs(ageAt(person, week) - ageAt(partner, week));
  const life = lifeOf(campaign, person);
  const rank = person.id === rulerOf(dynasty).id ? 24 : heirOf(dynasty)?.id === person.id ? 18 : person.parents.includes(rulerOf(dynasty).id) ? 9 : 2;
  return [
    { id: "relation" as const, points: kingdomId ? Math.round(scoreBetween(campaign, realm.playerId, kingdomId) * 0.55) : 0 },
    { id: "stance" as const, points: house ? Math.round(house.stance * 0.4) : 0 },
    { id: "prestige" as const, points: Math.round(Math.min(16, housePrestige(dynasty) / 12) + (reignOf(dynasty).legitimacy - 50) * 0.15 - (kingdomId ? 14 : (house?.prestige ?? 0) / 8)) },
    { id: "rank" as const, points: rank },
    { id: "affinity" as const, points: Math.round(clamp(affinity(person.traits, partner.traits), -24, 24) * 0.5) },
    { id: "age" as const, points: gap > 8 ? -(gap - 8) * 2 : 0 },
    { id: "noChildren" as const, points: partner.gender === person.gender ? -4 : 0 },
    { id: "envoys" as const, points: Math.round(boonOf(campaign, "diplomacy") * 0.4) },
    // Une affaire de contrebande encore ouverte se paie aussi dans les salons.
    { id: "scandal" as const, points: kingdomId ? -Math.min(16, campaign.covert.incidents.filter((incident) => incident.kingdomId === kingdomId && incident.outcome !== "forgiven" && incident.outcome !== "tolerated" && campaign.day - incident.day < 360).length * 8) : 0 },
    { id: "offer" as const, points: DOWRY[offer].points },
    { id: "terms" as const, points: terms.reduce((sum, id) => sum + TERMS[id].points, 0) },
    { id: "wish" as const, points: house?.wish?.id === "union" ? 8 : 0 }, { id: "bargain" as const, points: rulesOf(campaign).lineage.bargain },
    { id: "standing" as const, points: Math.round((life.standing - 50) * 0.24) },
    { id: "birth" as const, points: life.birth === "natural" ? -16 : life.birth === "legitimised" ? -7 : 0 },
    { id: "royalBlood" as const, points: kingdomId && partner.origin === "royalBirth" ? -18 - royalTies(campaign) * 16 : 0 }, { id: "lastOfLine" as const, points: isLastOfLine(campaign, { partner, kingdomId }) ? -30 : 0 },
    { id: "refused" as const, points: week - (campaign.lineage.refusals[bondKey(person.id, partner.id)] ?? -99) < 3 * WEEKS_PER_SEASON ? -12 : 0 },
  ].filter(({ points }) => points !== 0);
}
export const matchScore = (campaign: Campaign, person: Character, match: Match, offer: OfferId, terms: readonly TermId[] = []): number => matchFactors(campaign, person, match, offer, terms).reduce((sum, { points }) => sum + points, 0);
export type Odds = "likely" | "uncertain" | "unlikely";
export const matchOdds = (score: number): Odds => (score >= ACCEPTS + 5 ? "likely" : score >= ACCEPTS - CLOSE_MISS ? "uncertain" : "unlikely");

export type MatchRefusal = { reason: "notFree" } | { reason: "noMatch" } | { reason: "terms" } | { reason: "resources"; missing: ResourceAmounts };
type Done = { ok: true; campaign: Campaign } | { ok: false; refusal: MatchRefusal };

/** Envoie une demande. Rien n'est payé avant l'accord ; la réponse vient quelques jours plus tard. */
export function proposeMarriage(campaign: Campaign, personId: CharacterId, partnerId: CharacterId, offer: OfferId, terms: readonly TermId[] = []): Done {
  const person = campaign.dynasty.characters[personId];
  if (!person || !isMarriageable(campaign, person)) return { ok: false, refusal: { reason: "notFree" } };
  const match = matchesFor(campaign, personId).find(({ partner }) => partner.id === partnerId);
  if (!match) return { ok: false, refusal: { reason: "noMatch" } };
  if (!areSoundTerms(terms, match.kingdomId !== null)) return { ok: false, refusal: { reason: "terms" } };
  const missing = missingFor(campaign.stocks, addCosts(dowryOf(offer, match.kingdomId !== null), costOfTerms(terms)));
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const { families, day } = campaign;
  const proposal: MarriageProposal = { id: `match-${families.nextId}`, personId, ...match, offer, ...(terms.length > 0 && { terms }), from: "throne", payer: "throne", day, answerDay: day + (match.kingdomId ? ANSWER_DAYS * 2 : ANSWER_DAYS) };
  const next = { ...campaign, families: { ...families, nextId: families.nextId + 1, proposals: [...families.proposals, proposal] } };
  return { ok: true, campaign: note(next, "marriageProposed", { params: { name: person.name, partner: match.partner.name, from: "throne", days: proposal.answerDay - day }, link: { to: "person", id: personId } }) };
}

const without = (campaign: Campaign, id: string): Campaign => ({ ...campaign, families: { ...campaign.families, proposals: campaign.families.proposals.filter((proposal) => proposal.id !== id) } });
const housePlace = ({ realm, families }: Campaign, { houseId, kingdomId }: Pick<MarriageProposal, "houseId" | "kingdomId">) => (kingdomId ? kingdomOf(realm, kingdomId).house : houseId ? families.houses[houseId]!.name : "");

/** Vrai si les deux promis sont encore libres et si rien ne sépare leurs familles. */
function stillStands(campaign: Campaign, { personId, partner, kingdomId, houseId }: MarriageProposal): boolean {
  const { dynasty, realm } = campaign;
  const person = dynasty.characters[personId];
  if (!person || !isAlive(person) || person.spouse) return false;
  if (kingdomId) return realm.kingdoms[kingdomId]?.fallenWeek === null && !areAtWar(realm, realm.playerId, kingdomId) && foreignMatches(campaign, kingdomId).some(({ id }) => id === partner.id);
  const local = dynasty.characters[partner.id];
  return houseId !== null && local !== undefined && isAlive(local) && !local.spouse;
}

/** Célèbre l'union : la dot, les liens, les maisons et les cours s'en souviennent. Aucune alliance n'en découle d'office. */
export function wed(campaign: Campaign, proposal: Pick<MarriageProposal, "personId" | "partner" | "houseId" | "kingdomId" | "terms" | "byHeart">): Campaign {
  const { personId, houseId, kingdomId, terms = [], byHeart } = proposal;
  const isRoyal = isRoyalMatch(proposal);
  const week = weekOf(campaign.day);
  let { dynasty, families, realm } = campaign;
  const person = characterOf(dynasty, personId);
  let { partner } = proposal;
  if (kingdomId) {
    const [id, counted] = takeId(dynasty, "person");
    partner = { ...partner, id, spouse: null };
    dynasty = addCharacters(counted, partner);
  } else partner = characterOf(dynasty, partner.id);
  const isRuler = person.id === rulerOf(dynasty).id;
  const isGreat = isRuler || heirOf(dynasty)?.id === person.id;
  dynasty = join(dynasty, person.id, partner.id);
  dynasty = editCharacter(dynasty, partner.id, { opinion: clamp(partner.opinion + 16 + Math.round(affinity(rulerOf(dynasty).traits, partner.traits) / 2), -40, 80) });
  dynasty = record(changeStanding({ ...dynasty, suitors: isRuler ? [] : dynasty.suitors }, { prestige: isRoyal ? 10 : kingdomId ? 5 : byHeart ? 1 : 3, legitimacy: isGreat ? 3 : 0 }), week, "marriage", isRuler ? 3 : 2, [person.id, partner.id]);
  if (houseId) {
    families = recordHouse(editHouse(changeStance(families, houseId, 16), houseId, { prestige: families.houses[houseId]!.prestige + 6, influence: Math.min(100, families.houses[houseId]!.influence + (isGreat ? 9 : 5)) }), houseId, { week, kind: "marriage", who: partner.name, detail: person.name });
    // Les maisons rivales voient l'une d'elles s'approcher du trône.
    for (const other of greatHouses(families)) if (other.id !== houseId && (other.relations[houseId] ?? 0) < -10) families = changeFeud(changeStance(families, other.id, -5), other.id, houseId, -6);
  }
  if (kingdomId) {
    realm = remember(realm, realm.playerId, kingdomId, "wedding", (isGreat ? 18 : 11) - (isRoyal ? 0 : 5));
    // Une grande union à l'étranger prive les maisons de Nephar de leur place.
    if (isGreat) for (const other of greatHouses(families)) if (other.kind === "noble" || other.kind === "political") families = changeStance(families, other.id, -5);
  }
  let next: Campaign = { ...campaign, dynasty, families, realm };
  if (kingdomId) next = welcomeAbroad(next, { personId: person.id, partner, from: proposal.partner.id, kingdomId, isRoyal, terms, week });
  next = addMark(honourTerms(next, terms, { personId: person.id, partnerId: partner.id, houseId, kingdomId }), person.id, "wedding");
  if (byHeart) next = bindTie(rememberBond(next, person.id, partner.id, "romance", 16), { a: person.id, b: partner.id, kind: "love", since: week, reason: "romance" });
  return note(next, "marriageMade", { weight: 3, tone: "good", params: { name: person.name, partner: partner.name, house: housePlace(campaign, proposal) }, link: { to: "person", id: person.id } });
}

/** Une personne quitte sa cour pour celle de Memses : son pays s'en souvient, et une couronne liée par le sang entre dans l'histoire. */
function welcomeAbroad(campaign: Campaign, { personId, partner, from, kingdomId, isRoyal, terms, week }: { personId: CharacterId; partner: Character; from: string; kingdomId: KingdomId; isRoyal: boolean; terms: readonly TermId[]; week: number }): Campaign {
  const court = campaign.lineage.courts[kingdomId];
  const [id, counted] = takeLineageId(campaign, "marriage");
  const { name } = kingdomOf(campaign.realm, kingdomId);
  let next = withLineage(counted, {
    ...(court && { courts: { ...counted.lineage.courts, [kingdomId]: removeRoyal(court, from) } }),
    marriages: [...counted.lineage.marriages, { id, kingdomId, personId, partnerId: partner.id, isRoyal, week, terms }],
  });
  if (!isRoyal) return next;
  const { playerId } = next.realm;
  if (!treatyBetween(next.realm, playerId, kingdomId, "marriage")) next = sign(withRealm(next, openContact(next.realm, playerId, kingdomId, week)), "marriage", [playerId, kingdomId]);
  return withDynasty(next, record(next.dynasty, week, "lineage", 3, [personId, partner.id], `royalWedding|${name}`));
}

/** Règle la dot puis célèbre. Si le trésor ne suffit plus, la demande attend encore. */
function conclude(campaign: Campaign, proposal: MarriageProposal): Done {
  const { offer, kingdomId, terms = [] } = proposal;
  const dowry = proposal.payer === "throne" ? addCosts(dowryOf(offer, kingdomId !== null), costOfTerms(terms)) : dowryOf(offer, kingdomId !== null);
  if (!stillStands(campaign, proposal)) return { ok: true, campaign: without(campaign, proposal.id) };
  if (proposal.payer === "throne") {
    const missing = missingFor(campaign.stocks, dowry);
    if (missing) return { ok: false, refusal: { reason: "resources", missing } };
    return { ok: true, campaign: wed(without(spend(campaign, dowry, "fortune"), proposal.id), proposal) };
  }
  return { ok: true, campaign: wed(without(receive(campaign, dowry, "fortune"), proposal.id), proposal) };
}

/** Répond à une demande reçue ou à une contre-offre. */
export function answerMarriage(campaign: Campaign, id: string, answer: "accept" | "refuse" | "negotiate"): Done {
  const proposal = campaign.families.proposals.find((candidate) => candidate.id === id);
  if (!proposal || proposal.from !== "partner") return { ok: true, campaign };
  if (answer === "accept") return conclude(campaign, proposal);
  const { personId, partner, houseId, kingdomId, payer, offer, terms } = proposal;
  if (answer === "refuse") {
    let { families, realm } = without(campaign, id);
    if (houseId) families = changeStance(families, houseId, payer === "throne" ? -3 : -7);
    if (kingdomId) realm = remember(realm, realm.playerId, kingdomId, "refusal", payer === "throne" ? -2 : -5);
    return { ok: true, campaign: { ...campaign, families, realm } };
  }
  // Négocier : une dot plus belle quand l'autre paie, plus légère quand c'est le trône.
  const rank = OFFERS.indexOf(offer) + (payer === "partner" ? 1 : -1);
  const better = OFFERS[rank];
  if (!better) return { ok: true, campaign };
  const person = characterOf(campaign.dynasty, personId);
  const skill = rulerOf(campaign.dynasty).attributes.diplomacy;
  const margin = matchScore(campaign, person, { partner, houseId, kingdomId }, "fair", terms) - ACCEPTS + (skill - 5) * 3 + dynastyRandom(campaign.worldSeed, `haggle-${id}-${offer}`).int(-10, 10);
  if (margin >= 0) return { ok: true, campaign: { ...campaign, families: { ...campaign.families, proposals: campaign.families.proposals.map((candidate) => (candidate.id === id ? { ...candidate, offer: better } : candidate)) } } };
  const gone = without(campaign, id);
  return { ok: true, campaign: note(houseId ? { ...gone, families: changeStance(gone.families, houseId, -3) } : gone, "marriageRefused", { tone: "bad", weight: 2, params: { name: person.name, partner: partner.name, why: "haggle" }, link: { to: "person", id: personId } }) };
}

/** Chance connue d'obtenir de meilleurs termes, pour l'interface. */
export const haggleOdds = (campaign: Campaign, { personId, partner, houseId, kingdomId, terms }: MarriageProposal): number =>
  clamp(Math.round(((matchScore(campaign, characterOf(campaign.dynasty, personId), { partner, houseId, kingdomId }, "fair", terms) - ACCEPTS + (rulerOf(campaign.dynasty).attributes.diplomacy - 5) * 3 + 11) / 21) * 100), 0, 100);

/** Réponses arrivées aujourd'hui. Un refus de peu devient une contre-offre plutôt qu'une porte fermée. */
export function settleProposals(campaign: Campaign): Campaign {
  let next = campaign;
  for (const proposal of campaign.families.proposals) {
    const { id, personId, partner, from, answerDay, offer, houseId, kingdomId, terms } = proposal;
    if (!stillStands(next, proposal)) {
      next = note(without(next, id), "marriageRefused", { params: { name: next.dynasty.characters[personId]?.name ?? "", partner: partner.name, why: "gone" } });
      continue;
    }
    if (answerDay > next.day) continue;
    const person = characterOf(next.dynasty, personId);
    const link = { to: "person", id: personId } as const;
    if (from === "partner") {
      next = note(without(next, id), "marriageRefused", { params: { name: person.name, partner: partner.name, why: "late" }, link });
      continue;
    }
    const mood = dynastyRandom(next.worldSeed, `answer-${id}`).int(-5, 5);
    const score = matchScore(next, person, { partner, houseId, kingdomId }, offer, terms) + mood;
    if (score >= ACCEPTS) {
      const settled = conclude(next, proposal);
      // Une dot devenue impayable laisse la demande ouverte, comme une dette à régler.
      next = settled.ok ? settled.campaign : { ...next, families: { ...next.families, proposals: next.families.proposals.map((other) => (other.id === id ? { ...other, from: "partner" as const, answerDay: next.day + PATIENCE_DAYS } : other)) } };
      continue;
    }
    const dearer = OFFERS[OFFERS.indexOf(offer) + 1];
    if (dearer && score + DOWRY[dearer].points - DOWRY[offer].points >= ACCEPTS) {
      const counter: MarriageProposal = { ...proposal, offer: dearer, from: "partner", answerDay: next.day + PATIENCE_DAYS };
      next = { ...next, families: { ...next.families, proposals: next.families.proposals.map((other) => (other.id === id ? counter : other)) } };
      next = note(next, "marriageProposed", { weight: 2, params: { name: person.name, partner: partner.name, from: "counter", days: PATIENCE_DAYS }, link });
      continue;
    }
    next = note(without(next, id), "marriageRefused", { weight: 2, tone: "bad", params: { name: person.name, partner: partner.name, why: "score" }, link });
    next = withLineage(next, { refusals: { ...next.lineage.refusals, [bondKey(personId, partner.id)]: weekOf(next.day) } });
    if (kingdomId === null && houseId) next = { ...next, families: changeStance(next.families, houseId, -1) };
  }
  return next;
}

/** Une famille bien disposée fait parfois le premier pas. Une demande reçue à la fois, jamais sans raison. */
export function inviteProposals(campaign: Campaign): Campaign {
  const { dynasty, families, worldSeed, day } = campaign;
  const week = weekOf(day);
  if (families.proposals.some(({ from }) => from === "partner")) return campaign;
  const random = dynastyRandom(worldSeed, `offers-${week}`);
  const single = random.shuffle(Object.values(dynasty.characters).filter((person) => isMarriageable(campaign, person) && willOf(campaign, person.id) !== "delayed" && willOf(campaign, person.id) !== "free" && ageAt(person, week) <= 40 && childrenOf(dynasty, person.id).length === 0));
  for (const person of single) {
    const scored = matchesFor(campaign, person.id).map((match) => ({ match, score: matchScore(campaign, person, match, "fair") })).filter(({ score }) => score >= ACCEPTS + 6).toSorted((a, b) => b.score - a.score);
    const [best] = scored;
    if (!best || !random.chance(0.14)) continue;
    const { match } = best;
    const offer: OfferId = match.kingdomId || (families.houses[match.houseId!]?.wealth ?? 0) > 500 ? "fair" : "modest";
    const proposal: MarriageProposal = { id: `match-${families.nextId}`, personId: person.id, ...match, offer, from: "partner", payer: "partner", day, answerDay: day + PATIENCE_DAYS };
    const next = { ...campaign, families: { ...families, nextId: families.nextId + 1, proposals: [...families.proposals, proposal] } };
    return note(next, "marriageProposed", { weight: 2, params: { name: person.name, partner: match.partner.name, from: "partner", house: housePlace(campaign, proposal), days: PATIENCE_DAYS }, link: { to: "person", id: person.id } });
  }
  return campaign;
}

/** Ce que le mariage changerait, avant de s'engager. */
export function matchPromises(campaign: Campaign, person: Character, { partner, houseId, kingdomId }: Match): { heirs: boolean; claim: KingdomId | null; stance: number; rivals: readonly HouseId[]; relation: number } {
  const isGreat = person.id === rulerOf(campaign.dynasty).id || heirOf(campaign.dynasty)?.id === person.id;
  return {
    heirs: partner.gender !== person.gender, claim: kingdomId, stance: houseId ? 16 : 0, relation: kingdomId ? (isGreat ? 18 : 11) : 0,
    rivals: houseId ? greatHouses(campaign.families).filter(({ id, relations }) => id !== houseId && (relations[houseId] ?? 0) < -10).map(({ id }) => id) : [],
  };
}

export const houseOfMatch = (campaign: Campaign, { houseId, partner }: Match) => (houseId ? campaign.families.houses[houseId]! : houseOfPerson(campaign, partner.id));
