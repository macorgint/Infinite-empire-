import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { rulesOf } from "@/core/difficulty";
import { clamp } from "@/core/dynasty/attributes";
import { addCharacters, editCharacter, record, withDynasty } from "@/core/dynasty/edit";
import { createChild, dynastyRandom } from "@/core/dynasty/generation";
import { childrenOf, everyone, isAlive, reignOf, rulerOf } from "@/core/dynasty/query";
import { changeOpinion } from "@/core/dynasty/relationships";
import { changeStanding } from "@/core/dynasty/standing";
import { ageAt } from "@/core/dynasty/time";
import { affinity } from "@/core/dynasty/traits";
import { missingFor, spend } from "@/core/economy/inventory";
import { dutyOf, retinueOf } from "@/core/empire/duties";
import { bondBetween, bondKey, rememberBond } from "@/core/families/bonds";
import { changeStance, editHouse, greatHouses, houseOfPerson } from "@/core/families/houses";
import { isCloseKin } from "@/core/families/kin";
import { note } from "@/core/journal";
import type { Affair, Campaign, Character, CharacterId, HiddenChild, ParentageAnswer, ResourceAmounts } from "@/core/types";
import { addMark, changeRepute, editLife, lifeOf } from "./life";
import { takeLineageId, withLineage } from "./state";
import { bindTie, breakTie } from "./ties";

/*
 * Ce que la cour ne dit pas. Une liaison unit deux adultes ; un enfant peut en naître. Tant que personne ne sait, la
 * vérité n'est écrite que dans cette section : l'arbre de la famille montre ce que le monde croit. Quand elle éclate,
 * la réputation de ceux qui l'ont tue en souffre, et le trône choisit ce qu'il reconnaît.
 */

/** Une liaison ne concerne que des adultes, plusieurs années après leur majorité. */
export const AFFAIR_AGE = 20;
export const AFFAIR_COST: ResourceAmounts = { influence: 8 };
const FERTILE = { from: 20, to: 42 };
const CHILD_CHANCE = 0.16;
const MAX_AFFAIRS = 6;

export const openAffairs = ({ lineage }: Pick<Campaign, "lineage">): readonly Affair[] => lineage.affairs.filter(({ ended }) => ended === null);
export const affairOf = (campaign: Pick<Campaign, "lineage">, id: CharacterId): Affair | null => openAffairs(campaign).find(({ a, b }) => a === id || b === id) ?? null;
export const hiddenParentage = ({ lineage }: Pick<Campaign, "lineage">, childId: CharacterId): HiddenChild | null => lineage.hidden.find((entry) => entry.childId === childId) ?? null;
/** Enfants d'une personne que le monde ne connaît pas encore. */
export const secretChildrenOf = ({ lineage, dynasty }: Pick<Campaign, "lineage" | "dynasty">, id: CharacterId): readonly Character[] =>
  lineage.hidden.filter(({ parentId, otherId, known }) => known === null && (parentId === id || otherId === id)).flatMap(({ childId }) => dynasty.characters[childId] ?? []);

const isFree = (campaign: Campaign, person: Character, week: number) => isAlive(person) && ageAt(person, week) >= AFFAIR_AGE && ageAt(person, week) <= 60 && !affairOf(campaign, person.id) && dutyOf(campaign, person.id) !== "detained" && dutyOf(campaign, person.id) !== "expedition";

/** Adultes de la cour dont une personne pourrait se rapprocher. */
export function companionsFor(campaign: Campaign, id: CharacterId): readonly Character[] {
  const { dynasty, day } = campaign;
  const week = weekOf(day);
  const person = dynasty.characters[id];
  if (!person || !isFree(campaign, person, week)) return [];
  return retinueOf(campaign).filter((other) => other.id !== id && !other.royal && other.id !== person.spouse && isFree(campaign, other, week) && Math.abs(ageAt(other, week) - ageAt(person, week)) <= 18 && !isCloseKin(dynasty, person, other));
}

export type AffairReason = "affinity" | "opinion" | "temper" | "faithful" | "standing" | "ageGap";
/** Ce qui rapproche ou retient l'autre personne. */
export function affairFactors(campaign: Campaign, person: Character, other: Character): readonly { id: AffairReason; points: number }[] {
  const week = weekOf(campaign.day);
  const isRuler = person.id === reignOf(campaign.dynasty).rulerId;
  const has = (trait: Character["traits"][number]) => other.traits.includes(trait);
  const partner = other.spouse ? campaign.dynasty.characters[other.spouse] : undefined;
  const isBound = partner !== undefined && isAlive(partner);
  return [
    { id: "affinity" as const, points: Math.round(affinity(person.traits, other.traits) * 0.8) + (person.attributes.charisma - 4) * 3 },
    { id: "opinion" as const, points: Math.round((isRuler ? other.opinion : bondBetween(campaign, person.id, other.id).value) * 0.4) },
    { id: "temper" as const, points: (has("romantic") ? 12 : 0) + (has("impulsive") ? 6 : 0) - (has("reserved") ? 8 : 0) - (has("cautious") ? 6 : 0) },
    { id: "faithful" as const, points: isBound ? -14 - (has("honourable") || has("loyal") ? 12 : 0) : has("honourable") ? -8 : 0 },
    { id: "standing" as const, points: Math.round((lifeOf(campaign, person).standing - 50) * 0.2) },
    { id: "ageGap" as const, points: -Math.max(0, Math.abs(ageAt(person, week) - ageAt(other, week)) - 8) * 2 },
  ].filter(({ points }) => points !== 0);
}
export const AFFAIR_ACCEPTS = 8;
export const affairScore = (campaign: Campaign, person: Character, other: Character): number => affairFactors(campaign, person, other).reduce((sum, { points }) => sum + points, 0);

export type AffairRefusal = { reason: "notFree" | "refusedLately" } | { reason: "resources"; missing: ResourceAmounts };

const begin = (campaign: Campaign, a: CharacterId, b: CharacterId, week: number): Campaign => {
  const [id, next] = takeLineageId(campaign, "affair");
  const started: Affair = { id, a, b, since: week, ended: null, rumour: 4, known: null };
  return bindTie(rememberBond(withLineage(next, { affairs: [...next.lineage.affairs, started] }), a, b, "romance", 18), { a, b, kind: "love", since: week, reason: "romance" });
};

/** Le souverain se rapproche de quelqu'un. L'autre peut refuser, et s'en souviendra. */
export function courtInSecret(campaign: Campaign, id: CharacterId, otherId: CharacterId): { ok: true; campaign: Campaign; accepted: boolean } | { ok: false; refusal: AffairRefusal } {
  const person = campaign.dynasty.characters[id];
  const other = companionsFor(campaign, id).find((candidate) => candidate.id === otherId);
  const week = weekOf(campaign.day);
  if (!person || !other) return { ok: false, refusal: { reason: "notFree" } };
  const key = bondKey(id, otherId);
  if (week - (campaign.lineage.refusals[key] ?? -99) < 2 * WEEKS_PER_SEASON) return { ok: false, refusal: { reason: "refusedLately" } };
  const missing = missingFor(campaign.stocks, AFFAIR_COST);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const paid = spend(campaign, AFFAIR_COST, "fortune");
  if (affairScore(campaign, person, other) >= AFFAIR_ACCEPTS) return { ok: true, accepted: true, campaign: begin(paid, id, otherId, week) };
  return { ok: true, accepted: false, campaign: rememberBond(withLineage(paid, { refusals: { ...paid.lineage.refusals, [key]: week } }), id, otherId, "slight", -5) };
}

export function endAffair(campaign: Campaign, affairId: string): Campaign {
  const affair = openAffairs(campaign).find(({ id }) => id === affairId);
  if (!affair) return campaign;
  const next = withLineage(campaign, { affairs: campaign.lineage.affairs.map((entry) => (entry === affair ? { ...entry, ended: weekOf(campaign.day), rumour: Math.max(0, entry.rumour - 15) } : entry)) });
  return rememberBond(breakTie(next, affair.a, affair.b), affair.a, affair.b, "slight", -10);
}

/* ---------- Ce qui en naît ---------- */

/** Un enfant naît d'une liaison. Le monde le croit de la mère et, si elle est mariée, de son époux. */
function secretBirth(campaign: Campaign, affair: Affair, week: number): Campaign {
  const { dynasty, worldSeed } = campaign;
  const [a, b] = [dynasty.characters[affair.a]!, dynasty.characters[affair.b]!];
  const mother = a.gender === "female" ? a : b;
  const father = mother === a ? b : a;
  const random = dynastyRandom(worldSeed, `secret-birth-${affair.id}-${week}`);
  const [drawn, counted] = createChild(dynasty, random, week, mother, father);
  const husband = mother.spouse ? dynasty.characters[mother.spouse] : undefined;
  const isCovered = husband !== undefined && isAlive(husband) && husband.gender === "male";
  // Une mère de sang royal ne peut pas cacher son enfant : seul le père reste inconnu.
  const isRoyalMother = mother.id === a.id;
  const child: Character = {
    ...drawn, parents: isCovered ? [mother.id, husband.id] : [mother.id], royal: isRoyalMother && isCovered, opinion: 10, origin: isRoyalMother ? "royalBirth" : mother.origin,
  };
  let next = withDynasty(campaign, addCharacters(counted, child));
  const house = houseOfPerson(next, mother.id);
  if (house && house.kind !== "royal") next = { ...next, families: editHouse(next.families, house.id, { members: [...next.families.houses[house.id]!.members, child.id] }) };
  next = withLineage(next, { hidden: [...next.lineage.hidden, { childId: child.id, parentId: a.id, otherId: b.id, born: week, rumour: isRoyalMother && !isCovered ? 45 : 10, known: null, answer: null }] });
  next = editLife(next, child.id, { birth: isCovered ? "lawful" : "natural" });
  if (isRoyalMother && !isCovered) {
    // Une naissance sans père connu se voit : la cour parle, sans savoir le nom.
    next = changeRepute(next, a.id, -10);
    next = withDynasty(next, record(changeStanding(next.dynasty, { reputation: -2 }), week, "lineage", 2, [child.id, a.id], "natural"));
  } else if (isCovered && isRoyalMother) next = withDynasty(next, record(next.dynasty, week, "birth", 2, [child.id, mother.id, husband.id]));
  const isOwn = a.id === rulerOf(next.dynasty).id;
  return isOwn ? note(next, "lineage", { weight: 2, params: { event: "secretBirth", name: child.name, other: b.name }, link: { to: "person", id: child.id } }) : next;
}

/** Le secret d'une liaison éclate. */
export function exposeAffair(campaign: Campaign, affairId: string, week: number, byChoice = false): Campaign {
  const affair = campaign.lineage.affairs.find(({ id }) => id === affairId);
  if (!affair || affair.known !== null) return campaign;
  const [a, b] = [campaign.dynasty.characters[affair.a]!, campaign.dynasty.characters[affair.b]!];
  const isRuler = a.id === reignOf(campaign.dynasty).rulerId;
  const spouse = a.spouse && campaign.dynasty.characters[a.spouse] && isAlive(campaign.dynasty.characters[a.spouse]!) ? campaign.dynasty.characters[a.spouse]! : null;
  const share = byChoice ? 0.6 : 1;
  let next = withLineage(campaign, { affairs: campaign.lineage.affairs.map((entry) => (entry.id === affairId ? { ...entry, known: week, rumour: 100 } : entry)) });
  next = addMark(changeRepute(changeRepute(next, a.id, Math.round(-(spouse ? 22 : 9) * share)), b.id, Math.round(-12 * share)), a.id, "scandal");
  if (spouse) next = isRuler ? withDynasty(next, changeOpinion(next.dynasty, spouse.id, -34)) : rememberBond(next, a.id, spouse.id, "secret", -40);
  const betrayed = b.spouse && next.dynasty.characters[b.spouse];
  if (betrayed && isAlive(betrayed)) next = isRuler ? withDynasty(next, changeOpinion(next.dynasty, betrayed.id, -40)) : rememberBond(next, b.id, betrayed.id, "secret", -40);
  const inLaws = spouse && houseOfPerson(next, spouse.id);
  if (inLaws && inLaws.kind !== "royal") next = { ...next, families: changeStance(next.families, inLaws.id, isRuler ? -14 : -7) };
  const dynasty = isRuler ? changeStanding(next.dynasty, { reputation: Math.round(-7 * share), legitimacy: spouse ? -4 : -1 }) : changeStanding(next.dynasty, { reputation: -2 });
  return withDynasty(next, record(dynasty, week, "lineage", isRuler ? 3 : 2, [a.id, b.id], "affairKnown"));
}

/** Le vrai parent d'un enfant est connu. Le trône devra dire ce qu'il en fait. */
export function exposeChild(campaign: Campaign, childId: CharacterId, week: number, byChoice = false): Campaign {
  const entry = hiddenParentage(campaign, childId);
  if (!entry || entry.known !== null) return campaign;
  const { parentId, otherId } = entry;
  const parent = campaign.dynasty.characters[parentId]!;
  const isRuler = parentId === reignOf(campaign.dynasty).rulerId;
  const share = byChoice ? 0.55 : 1;
  let next = withLineage(campaign, { hidden: campaign.lineage.hidden.map((other) => (other === entry ? { ...other, known: week, rumour: 100 } : other)) });
  const affair = next.lineage.affairs.find(({ a, b, known }) => a === parentId && b === otherId && known === null);
  if (affair) next = withLineage(next, { affairs: next.lineage.affairs.map((other) => (other === affair ? { ...other, known: week, rumour: 100 } : other)) });
  next = addMark(changeRepute(changeRepute(next, parentId, Math.round(-24 * share)), otherId, Math.round(-12 * share)), parentId, "scandal");
  const spouse = parent.spouse ? next.dynasty.characters[parent.spouse] : undefined;
  if (spouse && isAlive(spouse) && spouse.id !== otherId) next = isRuler ? withDynasty(next, changeOpinion(next.dynasty, spouse.id, -38)) : rememberBond(next, parentId, spouse.id, "secret", -44);
  // Un enfant que l'on croyait de deux époux perd, aux yeux du monde, le père qu'il avait.
  next = editLife(next, childId, { birth: "natural" });
  if (next.dynasty.heirId === childId) next = withDynasty(next, { ...next.dynasty, heirId: null });
  const dynasty = changeStanding(next.dynasty, isRuler ? { reputation: Math.round(-9 * share), legitimacy: Math.round(-5 * share) } : { reputation: -3, legitimacy: -1 });
  next = withDynasty(next, record(dynasty, week, "lineage", isRuler ? 3 : 2, [childId, parentId, otherId], "childKnown"));
  const matter = { id: `matter-${next.families.nextId}`, kind: "secretChild" as const, week, until: week + WEEKS_PER_SEASON, cast: { child: childId, parent: parentId, other: otherId }, houses: [houseOfPerson(next, otherId)?.id ?? ""].filter((id) => id && id !== "house-royal"), kingdomId: null };
  return note({ ...next, families: { ...next.families, nextId: next.families.nextId + 1, matters: [...next.families.matters, matter] } }, "lineage", { weight: 3, tone: "bad", params: { event: "childKnown", name: next.dynasty.characters[childId]!.name, parent: parent.name }, link: { to: "view", view: "families" } });
}

/** Ce que le trône dit d'un enfant né hors mariage, une fois la vérité connue. */
export function answerParentage(campaign: Campaign, childId: CharacterId, answer: ParentageAnswer): Campaign {
  const entry = hiddenParentage(campaign, childId);
  const child = campaign.dynasty.characters[childId];
  if (!entry || !child || entry.answer === "legitimised") return campaign;
  const week = weekOf(campaign.day);
  const { parentId, otherId } = entry;
  let next = withLineage(campaign, { hidden: campaign.lineage.hidden.map((other) => (other === entry ? { ...other, answer } : other)) });
  if (answer === "silenced") return next;
  if (answer === "denied") {
    // Un enfant né dans un mariage garde son nom ; les autres restent sans père déclaré.
    next = withDynasty(next, changeOpinion(next.dynasty, childId, -34));
    if (child.parents.length === 2) next = editLife(next, childId, { birth: "lawful" });
    return withDynasty(next, record(next.dynasty, week, "lineage", 2, [childId, parentId], "childDenied"));
  }
  const isLegitimised = answer === "legitimised";
  const dynasty = editCharacter(next.dynasty, childId, { parents: [parentId, otherId], royal: isLegitimised, origin: "royalBirth", opinion: clamp(child.opinion + (isLegitimised ? 45 : 25), -100, 100) });
  next = editLife(withDynasty(next, dynasty), childId, { birth: isLegitimised ? "legitimised" : "natural", family: isLegitimised ? dynasty.house : lifeOf(next, child).family });
  if (isLegitimised) {
    // Un enfant de plus dans l'ordre de succession inquiète ceux qui y étaient déjà.
    for (const other of childrenOf(next.dynasty, parentId)) if (other.id !== childId && isAlive(other)) next = rememberBond(next, other.id, childId, "succession", -14);
    let { families } = next;
    for (const house of greatHouses(families)) families = { ...changeStance(families, house.id, house.kind === "religious" ? -9 : house.kind === "noble" ? -6 : 0) };
    for (const house of greatHouses(families)) if (house.members.includes(childId)) families = editHouse(families, house.id, { members: house.members.filter((id) => id !== childId) });
    next = { ...next, families };
  }
  return withDynasty(next, record(next.dynasty, week, "lineage", isLegitimised ? 3 : 2, [childId, parentId, otherId], isLegitimised ? "legitimised" : "acknowledged"));
}

export const LEGITIMISE_COST: ResourceAmounts = { influence: 30, gold: 200 };
/** Légitimer depuis la fiche d'une personne coûte autant que devant la cour, et clôt l'affaire si elle attendait. */
export function legitimise(campaign: Campaign, childId: CharacterId): { ok: true; campaign: Campaign } | { ok: false; refusal: { reason: "resources"; missing: ResourceAmounts } } {
  const missing = missingFor(campaign.stocks, LEGITIMISE_COST);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const paid = answerParentage(spend(campaign, LEGITIMISE_COST, "fortune"), childId, "legitimised");
  const families = { ...paid.families, matters: paid.families.matters.filter(({ kind, cast }) => kind !== "secretChild" || cast.child !== childId) };
  return { ok: true, campaign: withDynasty({ ...paid, families }, changeStanding(paid.dynasty, { legitimacy: -3 })) };
}

/** Achète le silence : le bruit retombe, mais rien n'est effacé. */
export const hush = (campaign: Campaign, ids: { affairId?: string; childId?: CharacterId }, points: number): Campaign => withLineage(campaign, {
  affairs: campaign.lineage.affairs.map((entry) => (entry.id === ids.affairId ? { ...entry, rumour: clamp(entry.rumour + points, 0, 99) } : entry)),
  hidden: campaign.lineage.hidden.map((entry) => (entry.childId === ids.childId ? { ...entry, rumour: clamp(entry.rumour + points, 0, 99) } : entry)),
});

/* ---------- Une saison de secrets ---------- */

/** Un proche mal marié, ou trop seul, se rapproche parfois de quelqu'un. */
function temptations(campaign: Campaign, week: number): Campaign {
  if (openAffairs(campaign).length >= MAX_AFFAIRS) return campaign;
  let next = campaign;
  const { rulerId } = reignOf(campaign.dynasty);
  for (const person of everyone(campaign.dynasty)) {
    if (!person.royal || person.id === rulerId || !isFree(next, person, week) || ageAt(person, week) > 48) continue;
    const partner = person.spouse ? next.dynasty.characters[person.spouse] : undefined;
    const isBound = partner !== undefined && isAlive(partner);
    const has = (trait: Character["traits"][number]) => person.traits.includes(trait);
    const pull = (isBound ? (bondBetween(next, person.id, partner.id).value < 0 ? 0.08 : 0.018) : 0.04) * (has("romantic") ? 1.8 : 1) * (has("impulsive") ? 1.6 : 1) * (has("honourable") || has("loyal") ? 0.3 : 1) * (has("reserved") ? 0.5 : 1);
    const random = dynastyRandom(next.worldSeed, `temptation-${person.id}-${week}`);
    if (!random.chance(pull)) continue;
    const [best] = companionsFor(next, person.id).map((other) => ({ other, score: affairScore(next, person, other) })).toSorted((x, y) => y.score - x.score || x.other.id.localeCompare(y.other.id));
    if (best && best.score >= AFFAIR_ACCEPTS) next = begin(next, person.id, best.other.id, week);
  }
  return next;
}

/** Les bruits montent, des enfants naissent, et la vérité finit parfois par sortir. */
export function whisper(campaign: Campaign, week: number): Campaign {
  const { gossip } = rulesOf(campaign).lineage;
  let next = temptations(campaign, week);
  const { rulerId } = reignOf(next.dynasty);
  for (const { id, a, b, known, ended } of next.lineage.affairs) {
    const [one, two] = [next.dynasty.characters[a], next.dynasty.characters[b]];
    if (!one || !two) continue;
    const isOver = ended !== null || !isAlive(one) || !isAlive(two);
    if (isOver && ended === null) next = withLineage(next, { affairs: next.lineage.affairs.map((entry) => (entry.id === id ? { ...entry, ended: week } : entry)) });
    if (!isOver) {
      const mother = one.gender === "female" ? one : two;
      const age = ageAt(mother, week);
      const isFertile = one.gender !== two.gender && age >= FERTILE.from && age <= FERTILE.to && week - (childrenOf(next.dynasty, mother.id).at(-1)?.birthWeek ?? -99) >= 14 && childrenOf(next.dynasty, mother.id).length < 4;
      if (isFertile && dynastyRandom(next.worldSeed, `secret-child-${id}-${week}`).chance(CHILD_CHANCE)) next = secretBirth(next, next.lineage.affairs.find((entry) => entry.id === id)!, week);
    }
    if (known !== null) continue;
    const loud = (a === rulerId ? 5 : 0) + (one.spouse ? 4 : 0) + (two.spouse ? 3 : 0) + (one.traits.includes("impulsive") ? 3 : 0) - (one.traits.includes("cautious") || one.traits.includes("reserved") ? 3 : 0);
    const step = isOver ? -6 : (7 + loud + dynastyRandom(next.worldSeed, `gossip-${id}-${week}`).int(-3, 4)) * gossip;
    const rumour = clamp((next.lineage.affairs.find((entry) => entry.id === id)?.rumour ?? 0) + step, 0, 100);
    next = withLineage(next, { affairs: next.lineage.affairs.map((entry) => (entry.id === id ? { ...entry, rumour } : entry)) });
    if (rumour >= 100) next = exposeAffair(next, id, week);
  }
  for (const { childId, parentId, known, born } of next.lineage.hidden) {
    const [child, parent] = [next.dynasty.characters[childId], next.dynasty.characters[parentId]];
    if (known !== null || !child || !parent || born === week) continue;
    // Un enfant ressemble à ses parents : en grandissant, il se trahit.
    const step = (3 + Math.min(5, ageAt(child, week) * 0.5) + (parentId === rulerId ? 2 : 0) + dynastyRandom(next.worldSeed, `likeness-${childId}-${week}`).int(-2, 3)) * gossip;
    const rumour = clamp(next.lineage.hidden.find((entry) => entry.childId === childId)!.rumour + step, 0, 100);
    next = withLineage(next, { hidden: next.lineage.hidden.map((entry) => (entry.childId === childId ? { ...entry, rumour } : entry)) });
    if (rumour >= 100) next = exposeChild(next, childId, week);
  }
  return prune(next, week);
}

/** Les vieilles histoires sans enfant s'oublient ; les parentés restent. */
const prune = (campaign: Campaign, week: number): Campaign => {
  const affairs = campaign.lineage.affairs.filter(({ a, b, ended }) => campaign.dynasty.characters[a] && campaign.dynasty.characters[b] && (ended === null || week - ended < 12 * WEEKS_PER_SEASON));
  const refusals = Object.fromEntries(Object.entries(campaign.lineage.refusals).filter(([, since]) => week - since < 6 * WEEKS_PER_SEASON));
  return affairs.length === campaign.lineage.affairs.length && Object.keys(refusals).length === Object.keys(campaign.lineage.refusals).length ? campaign : withLineage(campaign, { affairs, refusals });
};
