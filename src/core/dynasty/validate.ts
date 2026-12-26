import type { Dynasty } from "@/core/types";
import { ABILITIES } from "./abilities";
import { AMBITIONS } from "./ambitions";
import { ATTRIBUTES } from "./attributes";
import { DECISIONS } from "./decisionLibrary";
import { COURT_ROLES } from "./query";
import { TRAIT_IDS } from "./traits";

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** Vérifie qu'une dynastie relue est complète : aucun lien vers une personne absente, aucune règle inconnue. */
export function isSoundDynasty(dynasty: Dynasty | undefined): boolean {
  if (!dynasty?.characters) return false;
  const { characters, reigns, court, heirId, regentId, candidates, suitors, decision, succession, followUps, chronicle } = dynasty;
  const exists = (id: string | null) => id === null || id in characters;
  const people = Object.entries(characters);
  return (
    isNumber(dynasty.nextId) && reigns.length > 0 &&
    people.every(([id, { id: own, gender, birthWeek, health, opinion, attributes, aptitudes, traits, parents, spouse }]) =>
      id === own && [birthWeek, health, opinion].every(isNumber) && ATTRIBUTES.every((key) => isNumber(attributes[key]) && isNumber(aptitudes[key])) &&
      (gender === "male" || gender === "female") && traits.every((trait) => TRAIT_IDS.includes(trait)) && parents.every(exists) && exists(spouse)) &&
    reigns.every(({ rulerId, legitimacy, prestige, reputation, experience, level, points, abilities, ambition }) =>
      exists(rulerId) && [legitimacy, prestige, reputation, experience, level, points].every(isNumber) &&
      abilities.every((id) => ABILITIES.some((ability) => ability.id === id)) && AMBITIONS.some(({ id }) => id === ambition.id)) &&
    COURT_ROLES.every((role) => exists(court[role])) &&
    [heirId, regentId, ...candidates, ...suitors].every(exists) &&
    [decision, ...followUps].every((entry) => entry === null || (DECISIONS.some(({ id }) => id === entry.id) && Object.values(entry.cast).every(exists))) &&
    (succession === null || succession.options.every(({ characterId, regentId: regent }) => exists(characterId) && exists(regent))) &&
    chronicle.every(({ who }) => who.every(exists))
  );
}
