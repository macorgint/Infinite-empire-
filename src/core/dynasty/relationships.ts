import type { Character, CharacterId, Dynasty } from "@/core/types";
import { clamp } from "./attributes";
import { editCharacter } from "./edit";
import { characterOf, courtiersOf, governorOf, isAlive, kinshipOf, livingFamily, reignOf } from "./query";
import { affinity, sumTraits } from "./traits";

export type Relationship = "loyal" | "friendly" | "neutral" | "distrustful" | "rival" | "hostile";

const SCALE: readonly (readonly [number, Relationship])[] = [[55, "loyal"], [22, "friendly"], [-15, "neutral"], [-40, "distrustful"], [-65, "rival"]];

export const relationshipFor = (opinion: number): Relationship => SCALE.find(([floor]) => opinion >= floor)?.[1] ?? "hostile";

export const changeOpinion = (dynasty: Dynasty, id: CharacterId, change: number): Dynasty => {
  const character = characterOf(dynasty, id);
  return change === 0 || !isAlive(character) ? dynasty : editCharacter(dynasty, id, { opinion: clamp(Math.round(character.opinion + change), -100, 100) });
};

const FAMILY_BOND = { consort: 25, child: 22, parent: 18, sibling: 8, grandchild: 15 } as const;

/** Raisons durables d'aimer ou non le souverain : c'est vers elles que revient chaque relation. */
export function opinionFactors(dynasty: Dynasty, character: Character): readonly { id: "family" | "affinity" | "charisma" | "warmth" | "reputation" | "house"; points: number }[] {
  const governor = governorOf(dynasty);
  const { reputation, abilities } = reignOf(dynasty);
  const kinship = kinshipOf(dynasty, character);
  return [
    { id: "family" as const, points: kinship in FAMILY_BOND ? FAMILY_BOND[kinship as keyof typeof FAMILY_BOND] : 0 },
    { id: "affinity" as const, points: affinity(governor.traits, character.traits) },
    { id: "charisma" as const, points: (governor.attributes.charisma - 5) * 3 },
    { id: "warmth" as const, points: sumTraits(governor.traits, ({ warmth }) => warmth) },
    { id: "reputation" as const, points: Math.round((reputation - 50) / 4) },
    { id: "house" as const, points: abilities.includes("heartOfTheHouse") ? 12 : 0 },
  ].filter(({ points }) => points !== 0);
}

export const settledOpinion = (dynasty: Dynasty, character: Character): number =>
  clamp(opinionFactors(dynasty, character).reduce((sum, { points }) => sum + points, 0), -100, 100);

/** Chaque saison, un avis revient un peu vers ses raisons durables : ni les faveurs ni les torts ne durent toujours. */
export function driftOpinions(dynasty: Dynasty): Dynasty {
  let next = dynasty;
  const people = new Set([...livingFamily(dynasty), ...courtiersOf(dynasty)]);
  for (const character of people) {
    const gap = settledOpinion(dynasty, character) - character.opinion;
    next = changeOpinion(next, character.id, clamp(gap, -4, 4));
  }
  return next;
}

/** Fidélité d'un membre de la cour au trône, de 0 à 100 : son avis, son caractère et le droit du souverain à régner. */
export const loyaltyOf = (dynasty: Dynasty, { opinion, traits }: Character): number =>
  clamp(Math.round(52 + opinion * 0.4 + (reignOf(dynasty).legitimacy - 50) * 0.25 + sumTraits(traits, ({ loyalty }) => loyalty)), 0, 100);
