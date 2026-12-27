import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { createAdult, dynastyRandom, drawTraits } from "@/core/dynasty/generation";
import { addCharacters, editCharacter } from "@/core/dynasty/edit";
import { everyone, isAlive, isRelative, rulerOf } from "@/core/dynasty/query";
import { housePrestige } from "@/core/dynasty/standing";
import { WEEKS_PER_LIFE_YEAR, isAdult } from "@/core/dynasty/time";
import type { AttributeId, Boons, Campaign, Character, CharacterId, Dynasty, Families, House, HouseId, HouseKind, HouseRecord, OriginId } from "@/core/types";
import { NameSmith } from "@/core/world/names";

export const ROYAL_HOUSE: HouseId = "house-royal";
const KINDS: readonly { kind: Exclude<HouseKind, "royal">; origin: OriginId; focus: AttributeId; wealth: number }[] = [
  { kind: "noble", origin: "oldQuarter", focus: "administration", wealth: 420 },
  { kind: "political", origin: "scribeHall", focus: "diplomacy", wealth: 300 },
  { kind: "merchant", origin: "caravanHouse", focus: "diplomacy", wealth: 640 },
  { kind: "military", origin: "frontierPost", focus: "military", wealth: 260 },
  { kind: "religious", origin: "templeSchool", focus: "charisma", wealth: 280 },
  { kind: "provincial", origin: "lakePeople", focus: "administration", wealth: 340 },
  { kind: "scholarly", origin: "masonGuild", focus: "scholarship", wealth: 240 },
];
export const RECORDS_KEPT = 16;

type Scene = Pick<Campaign, "dynasty" | "families">;

export const allHouses = ({ houses }: Families): readonly House[] => Object.values(houses);
/** Les grandes maisons, sans celle du souverain. */
export const greatHouses = (families: Families): readonly House[] => allHouses(families).filter(({ kind, ended }) => kind !== "royal" && !ended);

/** Membres d'une maison, vivants et disparus. La famille royale se lit dans la dynastie, sans copie. */
export const membersOf = ({ dynasty }: Pick<Campaign, "dynasty">, house: House): readonly Character[] =>
  house.kind === "royal" ? everyone(dynasty).filter((person) => isRelative(dynasty, person)) : house.members.flatMap((id) => dynasty.characters[id] ?? []);
export const livingMembers = (scene: Scene, house: House): readonly Character[] => membersOf(scene, house).filter(isAlive);

/** Maison de naissance d'une personne ; la maison royale accueille aussi ses conjoints sans autre maison. */
export function houseOfPerson({ dynasty, families }: Scene, id: CharacterId): House | null {
  const own = greatHouses(families).find(({ members }) => members.includes(id));
  if (own) return own;
  const person = dynasty.characters[id];
  return person && isRelative(dynasty, person) ? families.houses[ROYAL_HOUSE]! : null;
}

export const editHouse = (families: Families, id: HouseId, patch: Partial<House>): Families => ({ ...families, houses: { ...families.houses, [id]: { ...families.houses[id]!, ...patch } } });
const bounded = (value: number) => Math.max(-100, Math.min(100, Math.round(value)));
export const changeStance = (families: Families, id: HouseId, points: number): Families => (families.houses[id] && points !== 0 && id !== ROYAL_HOUSE ? editHouse(families, id, { stance: bounded(families.houses[id]!.stance + points) }) : families);
export function changeFeud(families: Families, a: HouseId, b: HouseId, points: number): Families {
  const [first, second] = [families.houses[a], families.houses[b]];
  if (!first || !second || a === b) return families;
  const value = bounded((first.relations[b] ?? 0) + points);
  return editHouse(editHouse(families, a, { relations: { ...first.relations, [b]: value } }), b, { relations: { ...second.relations, [a]: value } });
}
export const recordHouse = (families: Families, id: HouseId, entry: HouseRecord): Families =>
  families.houses[id] ? editHouse(families, id, { records: [...families.houses[id]!.records, entry].slice(-RECORDS_KEPT) }) : families;

/** Appui durable d'une maison bien disposée. Une maison tiède n'apporte rien, une maison hostile n'enlève rien ici : elle intrigue. */
export const FAVOUR_STANCE = 40;
const SUPPORT: Readonly<Record<Exclude<HouseKind, "royal">, Boons>> = { noble: { influence: 1 }, political: { stability: 2 }, merchant: { tradeIncome: 6 }, military: { armyPower: 4 }, religious: { culture: 3 }, provincial: { stability: 1, food: 3 }, scholarly: { research: 3 }, rising: { influence: 0.5 } };
export const supportOf = ({ kind, stance }: House): Boons => (kind !== "royal" && stance >= FAVOUR_STANCE ? SUPPORT[kind] : {});
export const supportWhenLoyal = ({ kind }: House): Boons => (kind === "royal" ? {} : SUPPORT[kind]);

/** Prestige affiché : pour la maison royale, celui de tous ses règnes. */
export const prestigeOf = (scene: Scene, house: House): number => (house.kind === "royal" ? Math.round(housePrestige(scene.dynasty)) : house.prestige);

type Foundation = (typeof KINDS)[number];

/** Compose une maison : un ancêtre, un chef, son conjoint, leurs enfants et un cadet. */
function foundHouse(dynasty: Dynasty, seed: string, week: number, { kind, origin, focus, wealth }: Foundation, id: HouseId, name: string): { dynasty: Dynasty; house: House } {
  let next = dynasty;
  const random = dynastyRandom(seed, `house-${kind}`);
  const members: CharacterId[] = [];
  const add = (outline: Parameters<typeof createAdult>[3], change: Partial<Character> = {}): Character => {
    const [drawn, counted] = createAdult(next, random, week, outline);
    const person = { ...drawn, ...change };
    next = addCharacters(counted, person);
    members.push(person.id);
    return person;
  };
  const age = random.int(44, 56);
  const elder = add({ age: age + 26, origin, focus, strength: 1 });
  next = editCharacter(next, elder.id, { deathWeek: week - random.int(20, 90), health: 0 });
  const head = add({ age, origin, focus, strength: 1, parents: [elder.id], opinion: random.int(0, 18) });
  const partner = add({ gender: head.gender === "female" ? "male" : "female", age: age - random.int(0, 6), origin: random.pick(KINDS).origin, opinion: random.int(-4, 14) }, { spouse: head.id });
  next = editCharacter(next, head.id, { spouse: partner.id });
  add({ age: age - random.int(5, 11), origin, focus: random.pick(["scholarship", "military", "charisma"] as const), parents: [elder.id] });
  for (let child = 0; child < 3; child++) {
    const years = Math.max(3, age - 21 - child * random.int(5, 8));
    const isGrown = years >= 16;
    const born = add({ age: years, origin, focus: child === 0 ? focus : null, parents: [head.id, partner.id], traitCount: isGrown ? 3 : 0 });
    if (!isGrown) next = editCharacter(next, born.id, { traits: drawTraits(random, years >= 10 ? 2 : years >= 5 ? 1 : 0), attributes: Object.fromEntries(Object.entries(born.attributes).map(([key, value]) => [key, Math.max(1, Math.round((value * years) / 16))])) as Character["attributes"], health: 94 });
  }
  const house: House = {
    id, kind, name, founderId: elder.id, headId: head.id, members, prestige: random.int(20, 45), influence: random.int(18, 30), wealth, stance: random.int(4, 22), relations: {}, wish: null,
    records: [{ week: week - 60 * WEEKS_PER_LIFE_YEAR, kind: "founded", who: elder.name, detail: null }],
  };
  return { dynasty: next, house };
}

/** Fonde les grandes maisons du premier jour. */
export function foundHouses(dynasty: Dynasty, seed: string, week: number): { dynasty: Dynasty; families: Families } {
  let next = dynasty;
  const ruler = rulerOf(dynasty);
  const houses: Record<HouseId, House> = {
    [ROYAL_HOUSE]: {
      id: ROYAL_HOUSE, kind: "royal", name: dynasty.house, founderId: dynasty.reigns[0]!.rulerId, headId: ruler.id, members: [], prestige: 0, influence: 0, wealth: 0, stance: 100, relations: {}, wish: null, records: [],
    },
  };
  const smith = new NameSmith(dynastyRandom(seed, "house-names"), [dynasty.house]);
  KINDS.forEach((foundation, rank) => {
    const id = `house-${rank + 1}`;
    const founded = foundHouse(next, seed, week, foundation, id, smith.create("nepharian"));
    next = founded.dynasty;
    houses[id] = founded.house;
  });
  const great = Object.values(houses).filter(({ kind }) => kind !== "royal");
  const random = dynastyRandom(seed, "house-relations");
  let families: Families = {
    nextId: 1, houses, bonds: {}, education: {}, unions: [], proposals: [], plots: [], matters: [], matterLog: {}, lawChange: null, reignsSeen: dynasty.reigns.length, entriesSeen: next.nextId - 1, thrones: {},
  };
  great.forEach((house, rank) => great.slice(rank + 1).forEach((other) => (families = changeFeud(families, house.id, other.id, random.int(-24, 22)))));
  for (const person of everyone(next)) if (person.spouse && person.id < person.spouse) families = { ...families, unions: [...families.unions, { a: person.id, b: person.spouse, start: week - 4 * WEEKS_PER_SEASON, end: null }] };
  return { dynasty: next, families };
}

/** Donne à une ancienne partie les maisons qu'elle n'avait pas encore : la noblesse des provinces et celle des savants. */
export function completeHouses(campaign: Campaign, week: number): Campaign {
  let { dynasty, families } = campaign;
  const smith = new NameSmith(dynastyRandom(campaign.worldSeed, "house-names-late"), allHouses(families).map(({ name }) => name));
  KINDS.forEach((foundation, rank) => {
    const id = `house-${rank + 1}`;
    if (families.houses[id]) return;
    const founded = foundHouse(dynasty, campaign.worldSeed, week, foundation, id, smith.create("nepharian"));
    dynasty = founded.dynasty;
    families = { ...families, houses: { ...families.houses, [id]: founded.house } };
    const random = dynastyRandom(campaign.worldSeed, `late-relations-${id}`);
    for (const other of greatHouses(families)) if (other.id !== id) families = changeFeud(families, other.id, id, random.int(-20, 18));
  });
  return { ...campaign, dynasty, families: { ...families, entriesSeen: Math.max(families.entriesSeen, 0) } };
}

/** Chef de maison : le chef en place, sinon son conjoint survivant du sang ou l'aîné des adultes. */
export function chooseHead(scene: Scene, house: House, week: number): CharacterId {
  const head = scene.dynasty.characters[house.headId];
  if (head && isAlive(head)) return house.headId;
  const children = livingMembers(scene, house).filter((person) => isAdult(person, week)).toSorted((a, b) => Number(b.parents.includes(house.headId)) - Number(a.parents.includes(house.headId)) || a.birthWeek - b.birthWeek);
  return children[0]?.id ?? livingMembers(scene, house)[0]?.id ?? house.headId;
}

export const weekNow = ({ day }: Pick<Campaign, "day">): number => weekOf(day);
