import { availablePeople } from "@/core/empire/duties";
import type { Campaign, Character, ExplorerRole, TraitId } from "@/core/types";

export const EXPLORER_ROLES: readonly ExplorerRole[] = ["royalExplorer", "cartographer", "desertScout", "archaeologist", "researcher", "reconnaissance"];

export type ExplorerSkill = "exploration" | "intelligence" | "survival" | "leadership" | "curiosity";
export type ExplorerSkills = Readonly<Record<ExplorerSkill, number>>;

/** Ce que chaque caractère change sur la route. */
const BOLDNESS: Readonly<Partial<Record<TraitId, Partial<ExplorerSkills>>>> = {
  innovative: { curiosity: 2 }, wise: { intelligence: 1, curiosity: 1 }, ambitious: { curiosity: 1, leadership: 1 }, impulsive: { survival: -1, curiosity: 1 }, cautious: { survival: 1, curiosity: -2 },
  patient: { survival: 1 }, traditionalist: { curiosity: -2 }, paranoid: { survival: 1, leadership: -1 }, charismatic: { leadership: 2 }, extravagant: { survival: -1 }, religious: { curiosity: -1 },
  pragmatic: { survival: 1 },
};

const within = (value: number) => Math.min(10, Math.max(1, Math.round(value)));

/** Aptitudes de voyage, tirées des attributs, du caractère, de la santé et des voyages passés : rien n'est noté deux fois. */
export function explorerSkills({ exploration }: Pick<Campaign, "exploration">, { id, attributes, traits, health }: Character): ExplorerSkills {
  const journeys = exploration.journeys[id] ?? 0;
  const lean = (skill: ExplorerSkill) => traits.reduce((sum, trait) => sum + (BOLDNESS[trait]?.[skill] ?? 0), 0);
  const { scholarship, military, charisma, administration } = attributes;
  const intelligence = within(scholarship * 0.8 + administration * 0.2 + lean("intelligence"));
  const survival = within(military * 0.55 + (health / 100) * 3 + journeys * 0.7 + lean("survival"));
  const leadership = within(charisma * 0.55 + military * 0.4 + lean("leadership"));
  const curiosity = within(4 + (scholarship - 4) * 0.4 + lean("curiosity"));
  return { intelligence, survival, leadership, curiosity, exploration: within(1 + journeys * 1.2 + (intelligence + survival + curiosity) * 0.22 + lean("exploration")) };
}

/** Aptitudes qui font réussir chaque rôle. */
export const ROLE_SKILLS: Readonly<Record<ExplorerRole, readonly [ExplorerSkill, ExplorerSkill]>> = {
  royalExplorer: ["exploration", "leadership"], cartographer: ["exploration", "intelligence"], desertScout: ["survival", "exploration"],
  archaeologist: ["intelligence", "curiosity"], researcher: ["intelligence", "exploration"], reconnaissance: ["leadership", "survival"],
};

/** Aptitude d'une personne pour un rôle, de 1 à 10. */
export const fitnessFor = (skills: ExplorerSkills, role: ExplorerRole): number => {
  const [first, second] = ROLE_SKILLS[role];
  return Math.round((skills[first] * 0.6 + skills[second] * 0.4) * 10) / 10;
};

export const bestRole = (skills: ExplorerSkills): ExplorerRole => EXPLORER_ROLES.toSorted((a, b) => fitnessFor(skills, b) - fitnessFor(skills, a))[0]!;

/** Il faut une santé solide pour traverser le désert. */
export const TRAVEL_HEALTH = 35;
export const availableExplorers = (campaign: Campaign): readonly Character[] => availablePeople(campaign).filter(({ health }) => health >= TRAVEL_HEALTH);
