import { everyone, isAlive } from "@/core/dynasty/query";
import { ageAt } from "@/core/dynasty/time";
import type { Character, CharacterId, Dynasty, Families, Kin, LifeStage } from "@/core/types";

export const stageAt = (age: number): LifeStage => (age < 4 ? "infant" : age < 10 ? "child" : age < 16 ? "adolescent" : age < 60 ? "adult" : "elderly");
export const lifeStageOf = (person: Character, week: number): LifeStage => stageAt(ageAt(person, week));

const parentsOf = ({ characters }: Dynasty, person: Character | undefined): readonly Character[] => person?.parents.flatMap((id) => characters[id] ?? []) ?? [];
const shares = (a: readonly CharacterId[], b: readonly CharacterId[]) => a.filter((id) => b.includes(id)).length;

/** Ce qu'est `other` pour `person`, déduit des seuls liens de parenté et des unions. */
export function kinBetween(dynasty: Dynasty, unions: Families["unions"], person: Character, other: Character): Kin | null {
  if (person.id === other.id) return null;
  if (person.spouse === other.id) return "spouse";
  if (person.parents.includes(other.id)) return person.adopted ? "adoptiveParent" : "parent";
  if (other.parents.includes(person.id)) return other.adopted ? "adoptiveChild" : "child";
  const common = shares(person.parents, other.parents);
  // Deux parents en commun, ou un seul parent connu de part et d'autre : frère ou sœur entiers.
  if (common > 0) return common >= Math.min(2, Math.max(person.parents.length, other.parents.length)) ? "sibling" : "halfSibling";
  const [elders, otherElders] = [parentsOf(dynasty, person), parentsOf(dynasty, other)];
  if (elders.some(({ parents }) => parents.includes(other.id))) return "grandparent";
  if (otherElders.some(({ parents }) => parents.includes(person.id))) return "grandchild";
  if (elders.some((elder) => shares(elder.parents, other.parents) > 0)) return "auntUncle";
  if (otherElders.some((elder) => shares(elder.parents, person.parents) > 0)) return "nieceNephew";
  if (elders.some((elder) => otherElders.some((parent) => shares(elder.parents, parent.parents) > 0))) return "cousin";
  return unions.some(({ a, b }) => (a === person.id && b === other.id) || (b === person.id && a === other.id)) ? "formerSpouse" : null;
}

const KIN_ORDER: readonly Kin[] = ["spouse", "formerSpouse", "parent", "adoptiveParent", "child", "adoptiveChild", "sibling", "halfSibling", "grandparent", "grandchild", "auntUncle", "nieceNephew", "cousin"];

/** Toute la parenté d'une personne, rangée par lien. */
export function relativesOf(dynasty: Dynasty, unions: Families["unions"], person: Character): readonly { kin: Kin; people: readonly Character[] }[] {
  const groups = new Map<Kin, Character[]>();
  for (const other of everyone(dynasty)) {
    const kin = kinBetween(dynasty, unions, person, other);
    if (kin) groups.set(kin, [...(groups.get(kin) ?? []), other]);
  }
  return KIN_ORDER.flatMap((kin) => (groups.has(kin) ? [{ kin, people: groups.get(kin)!.toSorted((a, b) => a.birthWeek - b.birthWeek) }] : []));
}

/** Trop proches pour s'unir. */
export const isCloseKin = (dynasty: Dynasty, person: Character, other: Character): boolean => {
  const kin = kinBetween(dynasty, [], person, other);
  return kin !== null && kin !== "cousin" && kin !== "spouse";
};

/** Tient les unions à jour d'après les personnes : un mariage s'ouvre, la mort le ferme. */
export function trackUnions(families: Families, dynasty: Dynasty, week: number): Families {
  let { unions } = families;
  let isChanged = false;
  const living = (id: CharacterId) => dynasty.characters[id] && isAlive(dynasty.characters[id]!);
  unions = unions.map((union) => {
    if (union.end !== null || (living(union.a) && living(union.b) && dynasty.characters[union.a]!.spouse === union.b)) return union;
    isChanged = true;
    return { ...union, end: week };
  });
  for (const { id, spouse, deathWeek } of everyone(dynasty)) {
    if (!spouse || deathWeek !== null || id > spouse || unions.some(({ a, b, end }) => end === null && a === id && b === spouse)) continue;
    // Un veuf garde le nom de son conjoint : seule une union entre vivants s'ouvre.
    if (!living(spouse)) continue;
    unions = [...unions, { a: id, b: spouse, start: week, end: null }];
    isChanged = true;
  }
  return isChanged ? { ...families, unions } : families;
}
