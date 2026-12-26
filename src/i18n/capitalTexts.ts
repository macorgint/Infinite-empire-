import type { Refusal } from "@/core/capital";
import { describeShortage } from "./workforceTexts";
import type { Boons, EffectId, Effects, EmpireEffectId, Requirement, ResourceAmounts, ResourceId } from "@/core/types";
import { empireEffects } from "./empireTexts";
import { formatAmount, formatPace, formatSigned, t } from "./index";
import { localeNow } from "./language";

const joiners = new Map<string, Intl.ListFormat>();
/** Énumération à la façon de la langue active : « a, b et c ». */
export const list = {
  format(items: Iterable<string>): string {
    const locale = localeNow();
    let joiner = joiners.get(locale);
    if (!joiner) { joiner = new Intl.ListFormat(locale, { type: "conjunction" }); joiners.set(locale, joiner); }
    return joiner.format(items);
  },
};

export const amountEntries = (amounts: ResourceAmounts) => Object.entries(amounts) as [ResourceId, number][];

export const describeAmounts = (amounts: ResourceAmounts) =>
  list.format(amountEntries(amounts).map(([id, amount]) => `${formatAmount(id, amount)} ${t.resources[id].name.toLowerCase()}`));

/** Effets durables d'une découverte ou d'une technique, un par ligne. */
export const describeBoons = (boons: Boons): readonly string[] =>
  (Object.entries(boons) as [EmpireEffectId, number][]).map(([id, amount]) => (id in empireEffects ? empireEffects[id as keyof typeof empireEffects] : t.effects[id as EffectId])(formatPace(amount)));

export const describeEffects = (effects: Effects) =>
  (Object.entries(effects) as [EffectId, number][]).map(([id, amount]) => t.effects[id](formatSigned(amount)));

export function describeRequirement(requirement: Requirement): string {
  switch (requirement.kind) {
    case "capitalLevel":
      return t.requirements.capitalLevel(requirement.level);
    case "building":
      return t.requirements.building(t.buildings[requirement.type].name, requirement.level);
    case "buildingCount":
      return t.requirements.buildingCount(requirement.count);
    case "technology":
      return t.living.technology.technologies[requirement.id].name;
  }
}

export function describeRefusal(refusal: Refusal): string {
  switch (refusal.reason) {
    case "requirement":
      return `${t.capital.requires} ${describeRequirement(refusal.requirement)}.`;
    case "resources":
      return t.refusals.missing(describeAmounts(refusal.missing));
    case "workforce":
      return describeShortage(refusal.missing);
    default:
      return t.refusals[refusal.reason];
  }
}
