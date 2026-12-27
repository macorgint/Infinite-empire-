import { weekOf } from "@/core/calendar";
import { missingFor, receive, spend } from "@/core/economy/inventory";
import type { AttributeId, Campaign, Character, CharacterId, Dynasty, OriginId, ResourceAmounts } from "@/core/types";
import { clamp } from "./attributes";
import { addCharacters, editCharacter, record, withDynasty } from "./edit";
import { ancestralName, createAdult, createChild, dynastyRandom } from "./generation";
import { characterOf, childrenOf, everyone, isAlive, kinshipOf, roleOf, rulerOf } from "./query";
import { ageAt, isAdult } from "./time";
import { EXPERIENCE, gainExperience } from "./progression";
import { changeStanding, type StandingChange } from "./standing";
import { affinity } from "./traits";

export const INVITATION_COST: ResourceAmounts = { influence: 12 };
export const SUITOR_COUNT = 3;
const MAX_CHILDREN = 4;
const MAX_LIVING_ROYALS = 20;
/** Semaines entre deux naissances d'un même couple. */
const BIRTH_GAP = 14;
const FERTILE = { from: 18, to: 43 };

/** Ce qu'une union apporte, selon la famille du conjoint. Prévu pour accueillir plus tard les cours étrangères. */
export const DOWRIES: Readonly<Partial<Record<OriginId, { gain: ResourceAmounts; standing: StandingChange; focus: AttributeId }>>> = {
  caravanHouse: { gain: { gold: 260 }, standing: {}, focus: "diplomacy" },
  templeSchool: { gain: {}, standing: { legitimacy: 10 }, focus: "charisma" },
  oldQuarter: { gain: { food: 200 }, standing: { reputation: 9 }, focus: "administration" },
  lakePeople: { gain: { water: 150, influence: 10 }, standing: { prestige: 4 }, focus: "diplomacy" },
  masonGuild: { gain: { stone: 260 }, standing: { prestige: 3 }, focus: "scholarship" },
  frontierPost: { gain: { influence: 10 }, standing: { prestige: 6 }, focus: "military" },
};
const HOUSES = Object.keys(DOWRIES) as OriginId[];

export type MarriageRefusal = { reason: "married" } | { reason: "young" } | { reason: "waiting" } | { reason: "resources"; missing: ResourceAmounts };

export function checkInvitation({ dynasty, stocks, day }: Campaign): MarriageRefusal | null {
  const ruler = rulerOf(dynasty);
  if (ruler.spouse) return { reason: "married" };
  if (ageAt(ruler, weekOf(day)) < FERTILE.from) return { reason: "young" };
  if (dynasty.suitors.length > 0) return { reason: "waiting" };
  const missing = missingFor(stocks, INVITATION_COST);
  return missing && { reason: "resources", missing };
}

/** Trois prétendants de trois maisons différentes, sans rien demander en échange. */
export function welcomeSuitors(dynasty: Dynasty, seed: string, week: number): Dynasty {
  const random = dynastyRandom(seed, `suitors-${week}-${dynasty.reigns.length}`);
  const ruler = rulerOf(dynasty);
  const age = ageAt(ruler, week);
  const other = ruler.gender === "female" ? "male" : "female";
  let next: Dynasty = { ...dynasty, suitors: [] };
  random.shuffle(HOUSES).slice(0, SUITOR_COUNT).forEach((origin, index) => {
    const [suitor, counted] = createAdult(next, random, week, {
      // Le troisième prétendant peut être de tout genre : l'alliance compte autant que la lignée.
      gender: index < 2 ? other : undefined,
      age: clamp(age + random.int(-9, 3), 19, 60), origin, focus: DOWRIES[origin]!.focus, opinion: random.int(0, 25),
    });
    next = { ...addCharacters(counted, suitor), suitors: [...counted.suitors, suitor.id] };
  });
  return next;
}

export function inviteSuitors(campaign: Campaign): { ok: true; campaign: Campaign } | { ok: false; refusal: MarriageRefusal } {
  const refusal = checkInvitation(campaign);
  if (refusal) return { ok: false, refusal };
  const paid = spend(campaign, INVITATION_COST, "fortune");
  return { ok: true, campaign: withDynasty(paid, welcomeSuitors(paid.dynasty, campaign.worldSeed, weekOf(campaign.day))) };
}

export const declineSuitors = (campaign: Campaign): Campaign =>
  campaign.dynasty.suitors.length === 0 ? campaign : withDynasty(campaign, { ...campaign.dynasty, suitors: [] });

export function join(dynasty: Dynasty, a: CharacterId, b: CharacterId): Dynasty {
  return editCharacter(editCharacter(dynasty, a, { spouse: b }), b, { spouse: a });
}

/** Célèbre l'union choisie. Un prétendant déjà parti ou un souverain déjà marié ne change rien. */
export function marry(campaign: Campaign, suitorId: CharacterId): Campaign {
  const { dynasty } = campaign;
  const ruler = rulerOf(dynasty);
  if (ruler.spouse || !dynasty.suitors.includes(suitorId)) return campaign;
  const week = weekOf(campaign.day);
  const suitor = characterOf(dynasty, suitorId);
  const { gain, standing } = DOWRIES[suitor.origin]!;
  let next = join({ ...dynasty, suitors: [] }, ruler.id, suitorId);
  next = editCharacter(next, suitorId, { opinion: clamp(suitor.opinion + 20 + affinity(ruler.traits, suitor.traits), -20, 80) });
  next = record(changeStanding(next, standing), week, "marriage", 3, [ruler.id, suitorId]);
  return withDynasty(receive(campaign, gain, "fortune"), next);
}

/** Vrai si ce couple peut avoir un enfant cette semaine. */
export function canHaveChild(dynasty: Dynasty, person: Character, week: number): boolean {
  if (!person.spouse || !isAlive(person)) return false;
  const partner = characterOf(dynasty, person.spouse);
  const mother = person.gender === "female" ? person : partner;
  const father = person.gender === "female" ? partner : person;
  if (!isAlive(partner) || mother.gender !== "female" || father.gender !== "male") return false;
  const age = ageAt(mother, week);
  if (age < FERTILE.from || age > FERTILE.to || !isAdult(father, week) || ageAt(father, week) > 62) return false;
  const children = childrenOf(dynasty, person.id);
  if (children.length >= MAX_CHILDREN || week - (children.at(-1)?.birthWeek ?? -Infinity) < BIRTH_GAP) return false;
  return everyone(dynasty).filter((relative) => relative.royal && isAlive(relative)).length < MAX_LIVING_ROYALS;
}

/** Chance hebdomadaire de base ; le foyer, les âges et le lien du couple la multiplient. */
export const birthChance = (isReigning: boolean, firstborn: boolean): number => (isReigning ? (firstborn ? 0.075 : 0.035) : 0.016);

/** Naissances de la semaine, dans le couple régnant et chez ses proches. */
export function welcomeChildren(dynasty: Dynasty, seed: string, week: number, share: (person: Character) => number = () => 1): Dynasty {
  let next = dynasty;
  const ruler = rulerOf(dynasty);
  for (const parent of everyone(dynasty)) {
    if (!parent.royal || !canHaveChild(next, parent, week)) continue;
    const partner = characterOf(next, parent.spouse!);
    // Quand les deux parents sont de sang royal, un seul des deux est tiré au sort.
    if (partner.royal && partner.id < parent.id) continue;
    const isReigning = parent.id === ruler.id;
    const random = dynastyRandom(seed, `birth-${week}-${parent.id}`);
    const firstborn = childrenOf(next, parent.id).length === 0;
    if (!random.chance(birthChance(isReigning, firstborn) * share(parent))) continue;
    const [child, counted] = createChild(next, random, week, parent, partner, ancestralName(next, random));
    next = record(addCharacters(counted, child), week, "birth", isReigning ? 3 : 2, [child.id, parent.id, partner.id]);
    if (isReigning) next = changeStanding(gainExperience(next, EXPERIENCE.birth, week), { legitimacy: firstborn ? 5 : 1, prestige: 2 });
  }
  return next;
}

/** Les proches du souverain fondent parfois leur propre foyer. `kept` cite ceux dont le trône décide : l'héritier et les personnes déjà promises. */
export function marryRelatives(dynasty: Dynasty, seed: string, week: number, kept: readonly CharacterId[]): Dynasty {
  let next = dynasty;
  for (const person of everyone(dynasty)) {
    const age = ageAt(person, week);
    if (!person.royal || !isAlive(person) || person.spouse || person.id === rulerOf(dynasty).id || kept.includes(person.id) || age < 24 || age > 38) continue;
    if (kinshipOf(dynasty, person) === "kin" || roleOf(dynasty, person.id) === "priest") continue;
    const random = dynastyRandom(seed, `relative-${week}-${person.id}`);
    if (!random.chance(0.09)) continue;
    next = weddingOf(next, seed, week, person);
  }
  return next;
}

/** Marie un membre de la famille à une personne d'une maison de Nephar. */
export function weddingOf(dynasty: Dynasty, seed: string, week: number, person: Character): Dynasty {
  const random = dynastyRandom(seed, `wedding-${week}-${person.id}`);
  const origin = random.pick(HOUSES);
  const [partner, counted] = createAdult(dynasty, random, week, {
    gender: person.gender === "female" ? "male" : "female", age: clamp(ageAt(person, week) + random.int(-4, 3), 19, 45), origin, focus: DOWRIES[origin]!.focus,
  });
  return record(join(addCharacters(counted, partner), person.id, partner.id), week, "marriage", 2, [person.id, partner.id]);
}
