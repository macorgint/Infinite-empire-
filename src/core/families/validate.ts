import type { Campaign, Families } from "@/core/types";
import { ROYAL_HOUSE } from "./houses";

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** Vérifie des familles relues : tout lien doit mener à une personne, une maison ou un royaume qui existe. */
export function isSoundFamilies(families: Families | undefined, { dynasty, realm }: Pick<Campaign, "dynasty" | "realm">): boolean {
  if (!families?.houses?.[ROYAL_HOUSE]) return false;
  const { houses, bonds, education, unions, proposals, plots, matters } = families;
  const person = (id: string | null) => id === null || id in dynasty.characters;
  const house = (id: string | null) => id === null || id in houses;
  const kingdom = (id: string | null) => id === null || id in realm.kingdoms;
  return (
    [families.nextId, families.reignsSeen, families.entriesSeen].every(isNumber) &&
    Object.entries(houses).every(([id, { id: own, headId, members, relations, ...rest }]) => id === own && person(headId) && members.every(person) && Object.keys(relations).every(house) && [rest.prestige, rest.influence, rest.wealth, rest.stance].every(isNumber)) &&
    Object.values(bonds).every((memories) => memories.every(({ points, week }) => isNumber(points) && isNumber(week))) &&
    Object.keys(education).every(person) && unions.every(({ a, b, start }) => person(a) && person(b) && isNumber(start)) &&
    proposals.every(({ personId, houseId, kingdomId, answerDay }) => person(personId) && house(houseId) && kingdom(kingdomId) && isNumber(answerDay)) &&
    plots.every(({ houseId, instigatorId, targetId, progress }) => house(houseId) && person(instigatorId) && person(targetId) && isNumber(progress)) &&
    matters.every(({ cast, houses: cited, kingdomId, until }) => Object.values(cast).every(person) && cited.every(house) && kingdom(kingdomId) && isNumber(until))
  );
}
