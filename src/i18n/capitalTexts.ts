import type { Refusal } from "@/core/capital";
import type { EffectId, Effects, Requirement, ResourceAmounts, ResourceId } from "@/core/types";
import { formatAmount, formatSigned, t } from "./index";

export const list = new Intl.ListFormat(t.locale, { type: "conjunction" });

export const amountEntries = (amounts: ResourceAmounts) => Object.entries(amounts) as [ResourceId, number][];

export const describeAmounts = (amounts: ResourceAmounts) =>
  list.format(amountEntries(amounts).map(([id, amount]) => `${formatAmount(id, amount)} ${t.resources[id].name.toLowerCase()}`));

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
  }
}

export function describeRefusal(refusal: Refusal): string {
  switch (refusal.reason) {
    case "requirement":
      return `${t.capital.requires} ${describeRequirement(refusal.requirement)}.`;
    case "resources":
      return t.refusals.missing(describeAmounts(refusal.missing));
    default:
      return t.refusals[refusal.reason];
  }
}
