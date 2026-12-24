import type { AbilityId, AttributeId, Campaign, Dynasty } from "@/core/types";
import { ABILITIES, MAX_ABILITIES, abilityDefinition } from "./abilities";
import { MAX_ATTRIBUTE } from "./attributes";
import { editCharacter, editReign, record, withDynasty } from "./edit";
import { reignOf, rulerOf } from "./query";
import { sumTraits } from "./traits";

export const MAX_LEVEL = 8;

/** Expérience gagnée par chaque sorte d'accomplissement. */
export const EXPERIENCE = { built: 12, upgraded: 9, expanded: 40, economicGoal: 25, decision: 14, season: 4, milestone: 25, birth: 15 } as const;
/** Saisons de règne qui font date. */
export const REIGN_MILESTONES: readonly number[] = [5, 10, 15, 20, 30, 40];

/** Expérience demandée pour passer du niveau donné au suivant ; `null` au sommet. */
export const experienceFor = (level: number): number | null => (level >= MAX_LEVEL ? null : 80 + level * 20);

/** Ajoute de l'expérience. Un niveau de plus donne un progrès, que le joueur choisit quand il veut. */
export function gainExperience(dynasty: Dynasty, amount: number, week: number): Dynasty {
  if (amount <= 0) return dynasty;
  const percent = 100 + sumTraits(rulerOf(dynasty).traits, ({ experience }) => experience);
  const reign = reignOf(dynasty);
  let { level, points } = reign;
  let experience = reign.experience + Math.round((amount * percent) / 100);
  let next = dynasty;
  for (let needed = experienceFor(level); needed !== null && experience >= needed; needed = experienceFor(level)) {
    experience -= needed;
    level += 1;
    points += 1;
    next = record(next, week, "level", 1, [reign.rulerId], String(level));
  }
  return editReign(next, { experience: level >= MAX_LEVEL ? 0 : experience, level, points });
}

export function gainPrestige(dynasty: Dynasty, amount: number): Dynasty {
  const percent = amount > 0 ? 100 + sumTraits(rulerOf(dynasty).traits, ({ prestige }) => prestige) : 100;
  return amount === 0 ? dynasty : editReign(dynasty, { prestige: Math.max(0, Math.round(reignOf(dynasty).prestige + (amount * percent) / 100)) });
}

export type Improvement = { kind: "attribute"; id: AttributeId } | { kind: "ability"; id: AbilityId };
export type ImprovementRefusal = "points" | "highest" | "known" | "abilities" | "attribute";

export function checkImprovement(dynasty: Dynasty, improvement: Improvement): ImprovementRefusal | null {
  const { points, abilities } = reignOf(dynasty);
  const { attributes } = rulerOf(dynasty);
  if (improvement.kind === "attribute") return attributes[improvement.id] >= MAX_ATTRIBUTE ? "highest" : points < 1 ? "points" : null;
  const { requires } = abilityDefinition(improvement.id);
  if (abilities.includes(improvement.id)) return "known";
  if (abilities.length >= MAX_ABILITIES) return "abilities";
  if (attributes[requires.attribute] < requires.min) return "attribute";
  return points < 1 ? "points" : null;
}

/** Attribue un progrès. Un appui de trop, sans progrès en réserve, ne change rien. */
export function improveRuler(campaign: Campaign, improvement: Improvement): Campaign {
  const { dynasty } = campaign;
  if (checkImprovement(dynasty, improvement)) return campaign;
  const { points, abilities, rulerId } = reignOf(dynasty);
  const paid = editReign(dynasty, { points: points - 1 });
  if (improvement.kind === "ability") return withDynasty(campaign, editReign(paid, { abilities: [...abilities, improvement.id] }));
  const { attributes } = rulerOf(dynasty);
  return withDynasty(campaign, editCharacter(paid, rulerId, { attributes: { ...attributes, [improvement.id]: attributes[improvement.id] + 1 } }));
}

export const openImprovements = (dynasty: Dynasty): readonly AbilityId[] =>
  ABILITIES.filter(({ id }) => checkImprovement(dynasty, { kind: "ability", id }) === null).map(({ id }) => id);
