import type { AbilityId, AttributeId, RealmBonus } from "@/core/types";

export interface AbilityDefinition {
  id: AbilityId;
  /** Un talent demande déjà une aptitude : il donne une forme au souverain, pas tout à la fois. */
  requires: { attribute: AttributeId; min: number };
  realm?: Partial<RealmBonus>;
}

export const MAX_ABILITIES = 3;

export const ABILITIES: readonly AbilityDefinition[] = [
  { id: "masterAdministrator", requires: { attribute: "administration", min: 7 }, realm: { revenue: 7 } },
  { id: "keeperOfTheTreasury", requires: { attribute: "administration", min: 5 }, realm: { upkeep: -12 } },
  { id: "patronOfAgriculture", requires: { attribute: "scholarship", min: 4 }, realm: { food: 10 } },
  { id: "patronOfLearning", requires: { attribute: "scholarship", min: 6 }, realm: { craft: 6 } },
  { id: "royalDiplomat", requires: { attribute: "diplomacy", min: 6 }, realm: { influence: 2 } },
  { id: "builderOfMonuments", requires: { attribute: "scholarship", min: 5 }, realm: { monuments: -12 } },
  { id: "voiceOfThePeople", requires: { attribute: "charisma", min: 6 }, realm: { satisfaction: 5 } },
  { id: "heartOfTheHouse", requires: { attribute: "charisma", min: 4 } },
];

const byId = new Map(ABILITIES.map((ability) => [ability.id, ability]));
export const abilityDefinition = (id: AbilityId): AbilityDefinition => byId.get(id)!;
