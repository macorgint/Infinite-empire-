import type { Campaign, Character, Dynasty, OriginId, Reign } from "@/core/types";
import { attributesFrom } from "./attributes";
import { refreshCandidates } from "./court";
import { addCharacters, editCharacter, record } from "./edit";
import { createAdult, dynastyRandom } from "./generation";
import { EMPTY_DEEDS } from "./succession";
import { WEEKS_PER_LIFE_YEAR } from "./time";

export const HOUSE_NAME = "Akhemar";

/** Première souveraine de Nephar, la même dans tous les mondes. Sa famille et sa cour, elles, changent avec la graine. */
const FOUNDER = {
  name: "Kherune", gender: "female", age: 34, health: 96,
  traits: ["ambitious", "just", "innovative"],
  attributes: { administration: 6, diplomacy: 5, military: 3, scholarship: 6, charisma: 5 },
  look: { skin: 2, hair: 1, eyes: 1, face: 0, robe: 0 },
} as const;

/** Fonde la maison. `week` n'est pas zéro quand une ancienne partie reçoit sa dynastie. */
export function createDynasty(seed: string, week: number, { population, level }: Pick<Campaign["capital"], "population" | "level">, works = 0): Dynasty {
  const random = dynastyRandom(seed, "founding");
  const reign: Reign = {
    id: "reign-1", rulerId: "founder", accession: "founding", startWeek: 0, endWeek: null, end: null,
    legitimacy: 58, prestige: 0, reputation: 55, experience: 0, level: 1, points: 1, abilities: [],
    ambition: { id: "raiseTheCity", target: 20, done: false }, deeds: { ...EMPTY_DEEDS, building: works },
    opening: { population, capitalLevel: level }, closing: null, epithet: null,
  };
  const founder: Character = {
    id: "founder", name: FOUNDER.name, gender: FOUNDER.gender,
    birthWeek: week - FOUNDER.age * WEEKS_PER_LIFE_YEAR - 4, deathWeek: null,
    attributes: attributesFrom((id) => FOUNDER.attributes[id]), aptitudes: attributesFrom((id) => FOUNDER.attributes[id]),
    traits: FOUNDER.traits, health: FOUNDER.health, opinion: 0, parents: [], spouse: null, royal: true, adopted: false, study: null,
    origin: "wellSurveyor", homeland: null, look: FOUNDER.look,
  };
  let dynasty: Dynasty = {
    house: HOUSE_NAME, nextId: 1, characters: { founder }, reigns: [reign], law: "eldestChild", heirId: null,
    court: { vizier: null, priest: null, treasurer: null, architect: null, commander: null, scholar: null },
    candidates: [], suitors: [], regentId: null, decision: null, succession: null, decisionLog: [], followUps: [], memories: [], chronicle: [], completed: [],
    guide: { seen: [], hidden: false },
  };
  const join = (person: Character, counted: Dynasty) => (dynasty = addCharacters(counted, person));

  // Une mère encore vivante, et un frère ou une sœur : la famille d'une fondatrice sans héritier.
  const [mother, afterMother] = createAdult(dynasty, random, week, { gender: "female", age: random.int(54, 57), origin: "oldQuarter", opinion: 45 });
  join(mother, afterMother);
  dynasty = editCharacter(dynasty, "founder", { parents: [mother.id] });
  const [sibling, afterSibling] = createAdult(dynasty, random, week, { age: random.int(23, 30), origin: "palaceKin", royal: true, parents: [mother.id], opinion: random.int(5, 30) });
  join(sibling, afterSibling);

  // La cour commence petite : deux charges sont tenues, quatre attendent.
  const seat = (role: "vizier" | "priest", origin: OriginId) => {
    const [person, counted] = createAdult(dynasty, random, week, { age: random.int(38, 50), origin, focus: role === "vizier" ? "administration" : "charisma", opinion: random.int(10, 28) });
    join(person, counted);
    dynasty = { ...dynasty, court: { ...dynasty.court, [role]: person.id } };
  };
  seat("vizier", "scribeHall");
  seat("priest", "templeSchool");
  dynasty = refreshCandidates(dynasty, seed, week);
  dynasty = record(dynasty, 0, "accession", 3, ["founder"], "founding");
  return dynasty;
}
