import { DAYS_PER_WEEK, WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { clamp } from "@/core/dynasty/attributes";
import { addCharacters, editCharacter, record, takeId } from "@/core/dynasty/edit";
import { drawAdult, dynastyRandom } from "@/core/dynasty/generation";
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
import { tongueOf } from "@/core/realm/people";
import { areAtWar, foreignKingdoms, kingdomOf } from "@/core/realm/query";
import { remember, scoreBetween } from "@/core/realm/relations";
import type { Campaign, Character, CharacterId, HouseId, KingdomId, MarriageProposal, OfferId, ResourceAmounts } from "@/core/types";
import { NameSmith } from "@/core/world/names";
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

/**
 * Parents célibataires d'un souverain étranger. Ils ne s'écrivent dans aucune sauvegarde : le même
 * royaume, la même année, présente toujours la même personne, qui entre dans la maison au mariage.
 */
export function foreignMatch(campaign: Campaign, kingdomId: KingdomId, gender: Character["gender"]): Character | null {
  const { realm, dynasty, worldSeed, day } = campaign;
  const kingdom = kingdomOf(realm, kingdomId);
  if (!kingdom.ruler) return null;
  const epoch = Math.floor(weekOf(day) / (3 * WEEKS_PER_SEASON));
  const random = dynastyRandom(worldSeed, `kin-${kingdomId}-${gender}-${epoch}-${kingdom.reigns}`);
  if (!random.chance(0.7)) return null;
  const smith = new NameSmith(random, Object.values(dynasty.characters).map(({ name }) => name));
  const named = () => {
    for (;;) {
      const name = smith.create(tongueOf(kingdom.culture));
      if (name.length <= 8) return name;
    }
  };
  const person = drawAdult(`match-${kingdomId}-${gender}-${epoch}`, random, epoch * 3 * WEEKS_PER_SEASON, { gender, age: random.int(18, 34), origin: "royalBirth", homeland: kingdomId, opinion: 0 }, named);
  return { ...person, look: { ...person.look, skin: kingdom.ruler.look.skin } };
}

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
  const wanted = person.gender === "female" ? "male" : "female";
  const abroad = foreignKingdoms(realm).filter(({ id: other }) => isKnownCourt(campaign, other) && !areAtWar(realm, realm.playerId, other)).flatMap((kingdom) => {
    const partner = foreignMatch(campaign, kingdom.id, wanted);
    return partner && !taken.has(partner.id) && Math.abs(ageAt(partner, week) - ageAt(person, week)) <= 20 ? [{ partner, houseId: null, kingdomId: kingdom.id }] : [];
  });
  return [...local, ...abroad];
}

export type MatchReason = "relation" | "stance" | "prestige" | "rank" | "affinity" | "age" | "offer" | "envoys" | "noChildren" | "scandal";

/** Ce que pèse une demande aux yeux de l'autre famille. Tout y est connu d'avance, sauf une légère humeur. */
export function matchFactors(campaign: Campaign, person: Character, { partner, houseId, kingdomId }: Match, offer: OfferId): readonly { id: MatchReason; points: number }[] {
  const { dynasty, families, realm, day } = campaign;
  const week = weekOf(day);
  const house = houseId ? families.houses[houseId] : undefined;
  const gap = Math.abs(ageAt(person, week) - ageAt(partner, week));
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
  ].filter(({ points }) => points !== 0);
}
export const matchScore = (campaign: Campaign, person: Character, match: Match, offer: OfferId): number => matchFactors(campaign, person, match, offer).reduce((sum, { points }) => sum + points, 0);
export type Odds = "likely" | "uncertain" | "unlikely";
export const matchOdds = (score: number): Odds => (score >= ACCEPTS + 5 ? "likely" : score >= ACCEPTS - CLOSE_MISS ? "uncertain" : "unlikely");

export type MatchRefusal = { reason: "notFree" } | { reason: "noMatch" } | { reason: "resources"; missing: ResourceAmounts };
type Done = { ok: true; campaign: Campaign } | { ok: false; refusal: MatchRefusal };

/** Envoie une demande. Rien n'est payé avant l'accord ; la réponse vient quelques jours plus tard. */
export function proposeMarriage(campaign: Campaign, personId: CharacterId, partnerId: CharacterId, offer: OfferId): Done {
  const person = campaign.dynasty.characters[personId];
  if (!person || !isMarriageable(campaign, person)) return { ok: false, refusal: { reason: "notFree" } };
  const match = matchesFor(campaign, personId).find(({ partner }) => partner.id === partnerId);
  if (!match) return { ok: false, refusal: { reason: "noMatch" } };
  const missing = missingFor(campaign.stocks, dowryOf(offer, match.kingdomId !== null));
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const { families, day } = campaign;
  const proposal: MarriageProposal = { id: `match-${families.nextId}`, personId, ...match, offer, from: "throne", payer: "throne", day, answerDay: day + (match.kingdomId ? ANSWER_DAYS * 2 : ANSWER_DAYS) };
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
  if (kingdomId) return realm.kingdoms[kingdomId]?.fallenWeek === null && !areAtWar(realm, realm.playerId, kingdomId);
  const local = dynasty.characters[partner.id];
  return houseId !== null && local !== undefined && isAlive(local) && !local.spouse;
}

/** Célèbre l'union : la dot, les liens, les maisons et les cours s'en souviennent. Aucune alliance n'en découle d'office. */
export function wed(campaign: Campaign, proposal: Pick<MarriageProposal, "personId" | "partner" | "houseId" | "kingdomId">): Campaign {
  const { personId, houseId, kingdomId } = proposal;
  const week = weekOf(campaign.day);
  let { dynasty, families, realm } = campaign;
  const person = characterOf(dynasty, personId);
  let { partner } = proposal;
  if (kingdomId) {
    const [id, counted] = takeId(dynasty, "person");
    partner = { ...partner, id };
    dynasty = addCharacters(counted, partner);
  } else partner = characterOf(dynasty, partner.id);
  const isRuler = person.id === rulerOf(dynasty).id;
  const isGreat = isRuler || heirOf(dynasty)?.id === person.id;
  dynasty = join(dynasty, person.id, partner.id);
  dynasty = editCharacter(dynasty, partner.id, { opinion: clamp(partner.opinion + 16 + Math.round(affinity(rulerOf(dynasty).traits, partner.traits) / 2), -40, 80) });
  dynasty = record(changeStanding({ ...dynasty, suitors: isRuler ? [] : dynasty.suitors }, { prestige: kingdomId ? 8 : 3, legitimacy: isGreat ? 3 : 0 }), week, "marriage", isRuler ? 3 : 2, [person.id, partner.id]);
  if (houseId) {
    families = recordHouse(editHouse(changeStance(families, houseId, 16), houseId, { prestige: families.houses[houseId]!.prestige + 6, influence: Math.min(100, families.houses[houseId]!.influence + (isGreat ? 9 : 5)) }), houseId, { week, kind: "marriage", who: partner.name, detail: person.name });
    // Les maisons rivales voient l'une d'elles s'approcher du trône.
    for (const other of greatHouses(families)) if (other.id !== houseId && (other.relations[houseId] ?? 0) < -10) families = changeFeud(changeStance(families, other.id, -5), other.id, houseId, -6);
  }
  if (kingdomId) {
    realm = remember(realm, realm.playerId, kingdomId, "wedding", isGreat ? 18 : 11);
    // Une grande union à l'étranger prive les maisons de Nephar de leur place.
    if (isGreat) for (const other of greatHouses(families)) if (other.kind === "noble" || other.kind === "political") families = changeStance(families, other.id, -5);
  }
  const next: Campaign = { ...campaign, dynasty, families, realm };
  return note(next, "marriageMade", { weight: 3, tone: "good", params: { name: person.name, partner: partner.name, house: housePlace(campaign, proposal) }, link: { to: "person", id: person.id } });
}

/** Règle la dot puis célèbre. Si le trésor ne suffit plus, la demande attend encore. */
function conclude(campaign: Campaign, proposal: MarriageProposal): Done {
  const dowry = dowryOf(proposal.offer, proposal.kingdomId !== null);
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
  const { personId, partner, houseId, kingdomId, payer, offer } = proposal;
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
  const margin = matchScore(campaign, person, { partner, houseId, kingdomId }, "fair") - ACCEPTS + (skill - 5) * 3 + dynastyRandom(campaign.worldSeed, `haggle-${id}-${offer}`).int(-10, 10);
  if (margin >= 0) return { ok: true, campaign: { ...campaign, families: { ...campaign.families, proposals: campaign.families.proposals.map((candidate) => (candidate.id === id ? { ...candidate, offer: better } : candidate)) } } };
  const gone = without(campaign, id);
  return { ok: true, campaign: note(houseId ? { ...gone, families: changeStance(gone.families, houseId, -3) } : gone, "marriageRefused", { tone: "bad", weight: 2, params: { name: person.name, partner: partner.name, why: "haggle" }, link: { to: "person", id: personId } }) };
}

/** Chance connue d'obtenir de meilleurs termes, pour l'interface. */
export const haggleOdds = (campaign: Campaign, { personId, partner, houseId, kingdomId }: MarriageProposal): number =>
  clamp(Math.round(((matchScore(campaign, characterOf(campaign.dynasty, personId), { partner, houseId, kingdomId }, "fair") - ACCEPTS + (rulerOf(campaign.dynasty).attributes.diplomacy - 5) * 3 + 11) / 21) * 100), 0, 100);

/** Réponses arrivées aujourd'hui. Un refus de peu devient une contre-offre plutôt qu'une porte fermée. */
export function settleProposals(campaign: Campaign): Campaign {
  let next = campaign;
  for (const proposal of campaign.families.proposals) {
    const { id, personId, partner, from, answerDay, offer, houseId, kingdomId } = proposal;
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
    const score = matchScore(next, person, { partner, houseId, kingdomId }, offer) + mood;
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
  const single = random.shuffle(Object.values(dynasty.characters).filter((person) => isMarriageable(campaign, person) && ageAt(person, week) <= 40 && childrenOf(dynasty, person.id).length === 0));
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
