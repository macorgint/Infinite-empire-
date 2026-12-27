import { weekOf } from "@/core/calendar";
import { clamp } from "@/core/dynasty/attributes";
import { editCharacter, record, withDynasty } from "@/core/dynasty/edit";
import { dynastyRandom } from "@/core/dynasty/generation";
import { everyone, isAlive, reignOf, roleOf, rulerOf } from "@/core/dynasty/query";
import { changeOpinion } from "@/core/dynasty/relationships";
import { changeStanding } from "@/core/dynasty/standing";
import { ADULT_AGE, WEEKS_PER_LIFE_YEAR, ageAt, isAdult } from "@/core/dynasty/time";
import { missingFor, spend } from "@/core/economy/inventory";
import { dutyOf } from "@/core/empire/duties";
import { bondBetween } from "@/core/families/bonds";
import { houseOfPerson } from "@/core/families/houses";
import { note } from "@/core/journal";
import { openWars } from "@/core/realm/query";
import type { AttributeId, BloodClaim, Campaign, Character, CharacterId, GoalId, Life, LifeMarkId, ResourceAmounts, TitleId, TraitId } from "@/core/types";
import { NameSmith } from "@/core/world/names";

/*
 * Ce que le jeu sait d'une vie. Une personne que l'histoire n'a pas encore regardée de près n'enregistre rien : sa
 * famille, son but et son sang se déduisent de ce qu'elle est, toujours de la même façon. Une ancienne partie n'a
 * donc rien à inventer.
 */

export const GOALS: Readonly<Record<GoalId, { attribute: AttributeId; traits: readonly TraitId[] }>> = {
  wearCrown: { attribute: "charisma", traits: ["ambitious", "proud", "manipulative"] },
  leadArmies: { attribute: "military", traits: ["courageous", "authoritarian", "ruthless"] },
  seekKnowledge: { attribute: "scholarship", traits: ["scholarly", "curious", "intelligent", "innovative"] },
  seeWorld: { attribute: "diplomacy", traits: ["curious", "impulsive", "sociable"] },
  raiseHouse: { attribute: "administration", traits: ["loyal", "traditionalist", "proud"] },
  buildFortune: { attribute: "administration", traits: ["pragmatic", "extravagant"] },
  findLove: { attribute: "charisma", traits: ["romantic", "compassionate", "generous"] },
  keepPeace: { attribute: "diplomacy", traits: ["diplomatic", "calm", "just", "patient"] },
  leaveName: { attribute: "charisma", traits: ["ambitious", "charismatic", "jealous"] },
  holdOffice: { attribute: "administration", traits: ["authoritarian", "cautious", "honourable"] },
};
const GOAL_IDS = Object.keys(GOALS) as GoalId[];

type Scene = Pick<Campaign, "dynasty" | "families" | "worldSeed" | "day">;

const isEligible = (person: Character, goal: GoalId) => goal !== "wearCrown" || person.royal;
/** But qui ressemble le plus à une personne ; le tirage ne fait que départager. */
export function goalFor(seed: string, person: Character, round = 0, past: GoalId | null = null): GoalId {
  const random = dynastyRandom(seed, `goal-${person.id}-${round}`);
  return GOAL_IDS.filter((id) => id !== past && isEligible(person, id)).map((id) => ({ id, score: person.attributes[GOALS[id].attribute] * 0.6 + person.traits.filter((trait) => GOALS[id].traits.includes(trait)).length * 3 + random.next() * 3 }))
    .toSorted((a, b) => b.score - a.score || a.id.localeCompare(b.id))[0]!.id;
}

/** Sang étranger : enregistré, ou reçu d'un parent né dans une famille royale étrangère. */
export function bloodOf(dynasty: Campaign["dynasty"], person: Character, depth = 0): BloodClaim | null {
  if (person.life?.blood) return person.life.blood;
  if (person.homeland && person.origin === "royalBirth") return { kingdomId: person.homeland, degree: 1, renounced: false };
  if (depth >= 2) return null;
  for (const id of person.parents) {
    const parent = dynasty.characters[id];
    const blood = parent && bloodOf(dynasty, parent, depth + 1);
    if (blood && blood.degree < 3) return { ...blood, degree: (blood.degree + 1) as BloodClaim["degree"] };
  }
  return null;
}

const familyNames = new WeakMap<Character, string>();
function familyOf(scene: Scene, person: Character): string {
  const house = houseOfPerson(scene, person.id);
  if (house) return house.name;
  if (person.royal) return scene.dynasty.house;
  const parent = person.parents.map((id) => scene.dynasty.characters[id]).find((one) => one?.life);
  if (parent) return parent.life!.family;
  const known = familyNames.get(person);
  if (known) return known;
  const name = new NameSmith(dynastyRandom(scene.worldSeed, `family-${person.parents[0] ?? person.id}`), []).create("nepharian");
  familyNames.set(person, name);
  return name;
}

const REPUTE: Readonly<Partial<Record<TraitId, number>>> = { honourable: 8, just: 7, generous: 6, compassionate: 5, courageous: 6, charismatic: 5, sociable: 4, calm: 2, loyal: 4, cruel: -12, ruthless: -7, manipulative: -8, jealous: -4, impulsive: -3, proud: -2, extravagant: -2 };
/** Ce que l'on dirait de quelqu'un sans rien savoir de ses actes. */
export const plainStanding = (person: Character): number => clamp(Math.round(48 + (person.attributes.charisma - 4) * 2 + person.traits.reduce((sum, trait) => sum + (REPUTE[trait] ?? 0), 0)), 5, 95);

/** La vie d'une personne, enregistrée ou déduite. */
export function lifeOf(scene: Scene, person: Character): Life {
  if (person.life) return person.life.blood ? person.life : { ...person.life, blood: bloodOf(scene.dynasty, person) };
  const week = weekOf(scene.day);
  const grown = person.birthWeek + ADULT_AGE * WEEKS_PER_LIFE_YEAR;
  return {
    family: familyOf(scene, person), standing: plainStanding(person), renown: 0, goal: isAdult(person, week) ? { id: goalFor(scene.worldSeed, person), since: grown, met: null } : null, title: null,
    birth: person.parents.length === 1 && person.royal === false && person.origin === "royalBirth" ? "natural" : "lawful", blood: bloodOf(scene.dynasty, person), marks: [],
  };
}

export const editLife = (campaign: Campaign, id: CharacterId, patch: Partial<Life>): Campaign => {
  const person = campaign.dynasty.characters[id];
  return person ? withDynasty(campaign, editCharacter(campaign.dynasty, id, { life: { ...lifeOf(campaign, person), ...patch } })) : campaign;
};
export function changeRepute(campaign: Campaign, id: CharacterId, points: number, renown = 0): Campaign {
  const person = campaign.dynasty.characters[id];
  if (!person || (points === 0 && renown === 0)) return campaign;
  const { standing, renown: before } = lifeOf(campaign, person);
  return editLife(campaign, id, { standing: clamp(Math.round(standing + points), 0, 100), renown: Math.max(0, Math.round((before + renown) * 10) / 10) });
}
const MARKS_KEPT = 8;
export function addMark(campaign: Campaign, id: CharacterId, mark: LifeMarkId): Campaign {
  const person = campaign.dynasty.characters[id];
  return person ? editLife(campaign, id, { marks: [...lifeOf(campaign, person).marks, { id: mark, week: weekOf(campaign.day) }].slice(-MARKS_KEPT) }) : campaign;
}

/* ---------- Buts ---------- */

/** Un but est atteint quand la partie elle-même le montre. */
export function isGoalMet(campaign: Campaign, person: Character, goal: GoalId): boolean {
  const { dynasty, exploration, realm } = campaign;
  const duty = dutyOf(campaign, person.id);
  const house = houseOfPerson(campaign, person.id);
  switch (goal) {
    case "wearCrown": return duty === "ruler";
    case "leadArmies": return duty === "commander" || roleOf(dynasty, person.id) === "commander";
    case "seekKnowledge": return duty === "research" || roleOf(dynasty, person.id) === "scholar" || person.attributes.scholarship >= 9;
    case "seeWorld": return duty === "expedition" || duty === "merchant" || exploration.records.some(({ by }) => by === person.id);
    case "raiseHouse": return house !== null && house.kind !== "royal" ? house.prestige >= 60 : dynasty.reigns.at(-1)!.prestige >= 120;
    case "buildFortune": return roleOf(dynasty, person.id) === "treasurer" || (house !== null && house.kind !== "royal" && house.wealth >= 900);
    case "findLove": return person.spouse !== null && dynasty.characters[person.spouse] !== undefined && isAlive(dynasty.characters[person.spouse]!) && bondBetween(campaign, person.id, person.spouse).value >= 26;
    case "keepPeace": return duty !== null && openWars(realm, realm.playerId).length === 0;
    case "leaveName": return lifeOf(campaign, person).renown >= 40;
    case "holdOffice": return duty === "office" || duty === "governor" || duty === "regent";
  }
}
/** Années avant qu'un but manqué ne tourne en regret. */
const GOAL_YEARS = 8;

/** Une fois par saison : les buts atteints font grandir, les buts manqués laissent de l'amertume, puis une autre envie. */
export function pursueGoals(campaign: Campaign, week: number): Campaign {
  let next = campaign;
  const { rulerId } = reignOf(campaign.dynasty);
  for (const person of everyone(campaign.dynasty)) {
    if (!isAlive(person) || !isAdult(person, week) || person.id === rulerId || !(person.royal || houseOfPerson(campaign, person.id) || roleOf(campaign.dynasty, person.id))) continue;
    const { goal } = lifeOf(next, person);
    // Une vie commencée avant l'âge adulte, ou dans une autre cour, n'a pas encore de but.
    if (!goal) {
      next = editLife(next, person.id, { goal: { id: goalFor(next.worldSeed, person, week), since: week, met: null } });
      continue;
    }
    if (goal.met !== null) continue;
    if (isGoalMet(next, person, goal.id)) {
      next = changeRepute(editLife(next, person.id, { goal: { ...goal, met: week } }), person.id, 4, 8);
      next = withDynasty(next, changeOpinion(next.dynasty, person.id, 10));
      if (person.royal) next = note(next, "lineage", { weight: 1, tone: "good", params: { event: "goalMet", name: person.name, goal: goal.id }, link: { to: "person", id: person.id } });
    } else if (week - goal.since > GOAL_YEARS * WEEKS_PER_LIFE_YEAR && ageAt(person, week) < 58) {
      const chosen = goalFor(next.worldSeed, person, week, goal.id);
      next = editLife(next, person.id, { goal: { id: chosen, since: week, met: null } });
      next = withDynasty(next, changeOpinion(next.dynasty, person.id, goal.id === "wearCrown" || goal.id === "holdOffice" ? -10 : -5));
      if (person.royal) next = note(next, "lineage", { weight: 1, tone: "bad", params: { event: "goalLost", name: person.name, goal: goal.id, next: chosen }, link: { to: "person", id: person.id } });
    }
  }
  return next;
}

/** La réputation revient lentement vers ce que la personne est ; un titre ou une charge la porte. */
export function driftRepute(campaign: Campaign): Campaign {
  let next = campaign;
  for (const person of everyone(campaign.dynasty)) {
    if (!isAlive(person) || !person.life) continue;
    const { standing, renown, title } = person.life;
    const target = plainStanding(person) + (title ? 8 : 0) + (dutyOf(campaign, person.id) ? 4 : 0);
    const step = Math.max(-2, Math.min(2, target - standing));
    if (step !== 0 || title) next = editLife(next, person.id, { standing: standing + step, renown: Math.round((renown + (title ? 0.8 : 0)) * 10) / 10 });
  }
  return next;
}

/* ---------- Titres ---------- */

export const TITLES: Readonly<Record<TitleId, { attribute: AttributeId; cost: ResourceAmounts; renown: number }>> = {
  crownHeir: { attribute: "charisma", cost: { influence: 20, gold: 150 }, renown: 12 },
  wardenOfProvinces: { attribute: "administration", cost: { influence: 16, gold: 120 }, renown: 8 },
  masterOfHosts: { attribute: "military", cost: { influence: 16, gold: 120 }, renown: 8 },
  keeperOfArchives: { attribute: "scholarship", cost: { influence: 12, gold: 100 }, renown: 7 },
  voiceAbroad: { attribute: "diplomacy", cost: { influence: 14, gold: 100 }, renown: 7 },
  stewardOfMemses: { attribute: "administration", cost: { influence: 14, gold: 140 }, renown: 7 },
};
export const TITLE_IDS = Object.keys(TITLES) as TitleId[];
export const holderOfTitle = ({ dynasty }: Pick<Campaign, "dynasty">, title: TitleId): Character | null => everyone(dynasty).find((person) => isAlive(person) && person.life?.title?.id === title) ?? null;

export type TitleRefusal = { reason: "notAdult" | "sameTitle" | "notHeir" | "notRoyal" } | { reason: "resources"; missing: ResourceAmounts };
export function checkTitle(campaign: Campaign, id: CharacterId, title: TitleId): TitleRefusal | null {
  const { dynasty, stocks, day } = campaign;
  const person = dynasty.characters[id];
  const week = weekOf(day);
  if (!person || !isAlive(person) || id === rulerOf(dynasty).id || (!person.royal && !(person.spouse && dynasty.characters[person.spouse]?.royal) && !houseOfPerson(campaign, id))) return { reason: "notRoyal" };
  if (title === "crownHeir" ? !person.royal : !isAdult(person, week)) return { reason: title === "crownHeir" ? "notHeir" : "notAdult" };
  if (person.life?.title?.id === title) return { reason: "sameTitle" };
  const missing = missingFor(stocks, TITLES[title].cost);
  return missing && { reason: "resources", missing };
}

/** Accorde un titre. L'ancien porteur le perd, et s'en souvient. */
export function grantTitle(campaign: Campaign, id: CharacterId, title: TitleId): { ok: true; campaign: Campaign } | { ok: false; refusal: TitleRefusal } {
  const refusal = checkTitle(campaign, id, title);
  if (refusal) return { ok: false, refusal };
  const week = weekOf(campaign.day);
  const { cost, renown, attribute } = TITLES[title];
  const past = holderOfTitle(campaign, title);
  let next = spend(campaign, cost, "fortune");
  if (past) next = withDynasty(editLife(next, past.id, { title: null }), changeOpinion(editLife(next, past.id, { title: null }).dynasty, past.id, -18));
  next = changeRepute(editLife(next, id, { title: { id: title, since: week } }), id, 5, renown);
  // Un titre confié à qui n'a pas le talent qu'il demande se remarque.
  const isFit = next.dynasty.characters[id]!.attributes[attribute] >= 5;
  let dynasty = changeStanding(changeOpinion(next.dynasty, id, 16), { prestige: 1, legitimacy: isFit ? 1 : -2 });
  dynasty = record(dynasty, week, "lineage", 2, [id], `title|${title}`);
  return { ok: true, campaign: withDynasty(next, dynasty) };
}
