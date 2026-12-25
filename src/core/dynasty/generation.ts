import type { AttributeId, Attributes, Character, CharacterId, Dynasty, Look, OriginId, PowerId, TraitId } from "@/core/types";
import { NameSmith } from "@/core/world/names";
import type { Random } from "@/core/world/random";
import { randomFor } from "@/core/world/seed";
import { ATTRIBUTES, attributesFrom, clamp } from "./attributes";
import { takeId } from "./edit";
import { everyone, reignOf } from "./query";
import { WEEKS_PER_LIFE_YEAR } from "./time";
import { TRAIT_IDS, fits, sumTraits } from "./traits";

/** Chaque tirage a sa propre suite : recharger la page ne change jamais le sort. */
export const dynastyRandom = (seed: string, topic: string): Random => randomFor(seed, `dynasty-${topic}`);

/** Terminaisons qui sonnent comme un prénom de femme ou d'homme dans la langue du jeu. */
const ENDINGS = { female: /(ara|une|iya|is|et|ai|al)$/, male: /(or|ur|oth|aan|esh|een|uum|emis)$/ } as const;

export function createName(random: Random, dynasty: Dynasty, gender: Character["gender"]): string {
  const smith = new NameSmith(random, everyone(dynasty).map(({ name }) => name));
  for (;;) {
    const name = smith.create();
    if (name.length <= 8 && ENDINGS[gender].test(name)) return name;
  }
}

export function drawTraits(random: Random, count: number, start: readonly TraitId[] = []): TraitId[] {
  const traits = [...start];
  for (const candidate of random.shuffle(TRAIT_IDS)) {
    if (traits.length >= count) break;
    if (fits(traits, candidate)) traits.push(candidate);
  }
  return traits;
}

/** Attributs d'un adulte : une moyenne, un point fort, et les penchants de son caractère. */
export function drawAttributes(random: Random, traits: readonly TraitId[], focus: AttributeId | null, strength = 0): Attributes {
  const strong = focus ?? random.pick(ATTRIBUTES);
  return attributesFrom((id) => random.int(2, 6) + (id === strong ? random.int(2, 3) + strength : 0) + sumTraits(traits, ({ leans }) => leans?.[id]));
}

const drawLook = (random: Random): Look => ({ skin: random.int(0, 4), hair: random.int(0, 5), eyes: random.int(0, 3), face: random.int(0, 3), robe: random.int(0, 5) });

export interface Outline {
  gender?: Character["gender"];
  age: number;
  origin: OriginId;
  focus?: AttributeId | null;
  strength?: number;
  traits?: readonly TraitId[];
  traitCount?: number;
  royal?: boolean;
  parents?: readonly CharacterId[];
  opinion?: number;
  homeland?: PowerId;
}

/** Dessine un adulte complet. `nameFor` choisit le prénom : chaque pays a sa langue. */
export function drawAdult(id: CharacterId, random: Random, week: number, outline: Outline, nameFor: (gender: Character["gender"]) => string): Character {
  const gender = outline.gender ?? (random.chance(0.5) ? "female" : "male");
  const traits = drawTraits(random, outline.traitCount ?? 3, outline.traits);
  const attributes = drawAttributes(random, traits, outline.focus ?? null, outline.strength);
  return {
    id, gender, traits, attributes, aptitudes: attributes,
    name: nameFor(gender),
    birthWeek: week - outline.age * WEEKS_PER_LIFE_YEAR - random.int(0, WEEKS_PER_LIFE_YEAR - 1),
    deathWeek: null,
    health: clamp(96 - Math.max(0, outline.age - 40) * 2 - random.int(0, 6), 40, 100),
    opinion: outline.opinion ?? random.int(-8, 14),
    parents: outline.parents ?? [],
    spouse: null,
    royal: outline.royal ?? false,
    adopted: false,
    study: null,
    origin: outline.origin,
    homeland: outline.homeland ?? null,
    look: drawLook(random),
  };
}

/** Crée un adulte complet. L'appelant l'ajoute à la dynastie. */
export function createAdult(dynasty: Dynasty, random: Random, week: number, outline: Outline): [Character, Dynasty] {
  const [id, next] = takeId(dynasty, "person");
  return [drawAdult(id, random, week, outline, (gender) => createName(random, dynasty, gender)), next];
}

const pickOne = <T>(random: Random, a: T, b: T): T => (random.chance(0.5) ? a : b);

/** Enfant de deux personnes : un visage, des aptitudes et des penchants qui tiennent de chacune. */
export function createChild(dynasty: Dynasty, random: Random, week: number, a: Character, b: Character, name?: string): [Character, Dynasty] {
  const [id, next] = takeId(dynasty, "person");
  const gender = random.chance(0.5) ? "female" : "male";
  const look = drawLook(random);
  return [
    {
      id, gender,
      name: name ?? createName(random, dynasty, gender),
      birthWeek: week, deathWeek: null,
      attributes: attributesFrom(() => 1),
      aptitudes: attributesFrom((attribute) => pickOne(random, a, b).aptitudes[attribute] * 0.5 + random.range(1.2, 5)),
      traits: [], health: random.int(86, 98), opinion: 30,
      parents: [a.id, b.id], spouse: null, royal: true, adopted: false, study: null, origin: "royalBirth", homeland: null,
      look: { ...look, skin: pickOne(random, a, b).look.skin, eyes: pickOne(random, a, b).look.eyes, face: pickOne(random, a, b).look.face },
    },
    next,
  ];
}

/** Âges où le caractère d'un enfant se révèle, un trait à la fois. */
export const TRAIT_AGES: readonly number[] = [5, 10, 15];

/** Une année d'enfance : les attributs montent peu à peu vers les aptitudes, et le caractère se dessine. */
export function growChild(child: Character, age: number, random: Random, parents: readonly Character[], tutored: boolean): Character {
  const learned = child.study && age >= 6 && age % 3 === 0 ? { [child.study]: child.aptitudes[child.study] + (tutored ? 0.8 : 0.5) } : {};
  // Les aptitudes gardent leurs décimales : quelques leçons comptent, même avant de se voir.
  const aptitudes = Object.fromEntries(
    ATTRIBUTES.map((id) => [id, clamp((learned as Partial<Record<AttributeId, number>>)[id] ?? child.aptitudes[id], 1, 9)]),
  ) as Record<AttributeId, number>;
  let traits = child.traits;
  if (TRAIT_AGES.includes(age)) {
    const inherited = random.shuffle(parents.flatMap((parent) => parent.traits)).find((trait) => fits(traits, trait));
    traits = inherited && random.chance(0.4) ? [...traits, inherited] : drawTraits(random, traits.length + 1, traits);
  }
  const share = Math.min(1, age / 16);
  const attributes = attributesFrom((id) => Math.max(child.attributes[id], 1 + (aptitudes[id] - 1 + (age >= 16 ? sumTraits(traits, ({ leans }) => leans?.[id]) * 0.5 : 0)) * share));
  return { ...child, aptitudes, traits, attributes };
}

/** Prénom repris d'un ancien souverain de même genre, de temps en temps. */
export function ancestralName(dynasty: Dynasty, random: Random): string | undefined {
  const living = new Set(everyone(dynasty).filter(({ deathWeek }) => deathWeek === null).map(({ name }) => name));
  const past = dynasty.reigns.filter(({ id }) => id !== reignOf(dynasty).id).map(({ rulerId }) => dynasty.characters[rulerId]!.name).filter((name) => !living.has(name));
  return past.length > 0 && random.chance(0.2) ? random.pick(past) : undefined;
}
