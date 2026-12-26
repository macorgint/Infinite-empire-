import type { CivicRefusal } from "@/state/civicActs";
import type { FoundingRefusal, WorkRefusalV11 } from "@/core/cities";
import type { FleetRefusal } from "@/core/trade";
import type { RoadRefusal } from "@/core/roads";
import type { DelegationRefusal, PolicyRefusal } from "@/core/summat";
import { t } from ".";
import { describeAmounts } from "./capitalTexts";
import { cityTexts as c } from "./cityTexts";
import { summatTexts as s } from "./summatTexts";
import { technologyTexts } from "./technologyTexts";
import { describeShortage } from "./workforceTexts";

const missing = (amounts: Parameters<typeof describeAmounts>[0]) => t.refusals.missing(describeAmounts(amounts));
const techName = (id: keyof typeof technologyTexts.technologies) => technologyTexts.technologies[id].name;

export const describeFounding = (refusal: FoundingRefusal): string => (refusal.reason === "resources" ? missing(refusal.missing) : refusal.reason === "administration" ? c.found.refusals.administration(refusal.max) : c.found.refusals[refusal.reason]);
export function describeWork(refusal: WorkRefusalV11): string {
  const text = c.city.refusals;
  switch (refusal.reason) {
    case "resources": return missing(refusal.missing);
    case "stage": return text.stage(c.stages[refusal.stage].name);
    case "technology": return text.technology(techName(refusal.id));
    case "after": return text.after(c.works[refusal.work].name);
    case "workforce": return describeShortage(refusal.missing);
    case "crown": return text.crown(t.buildings[refusal.type].name);
    default: return text[refusal.reason];
  }
}
export const describeRoad = (refusal: RoadRefusal): string => (refusal.reason === "resources" ? missing(refusal.missing) : refusal.reason === "technology" ? c.city.refusals.technology(techName(refusal.id)) : c.roads.refusals[refusal.reason]);
export const describeFleet = (refusal: FleetRefusal): string => (refusal.reason === "resources" ? missing(refusal.missing) : c.fleet.refusals[refusal.reason]);
export const describePolicy = (refusal: PolicyRefusal): string => (refusal.reason === "same" ? s.policy.same : refusal.reason === "held" ? s.policy.held(refusal.days) : s.policy.influence(refusal.amount));
export function describeDelegation(refusal: DelegationRefusal, otherwise: (refusal: Exclude<DelegationRefusal, { reason: "summatLaw" } | { reason: "delegationGone" }>) => string): string {
  if (refusal.reason === "summatLaw") return `${s.laws[refusal.law].name}. ${s.access[refusal.access]}`;
  return refusal.reason === "delegationGone" ? s.refusals.delegationGone : otherwise(refusal as Exclude<DelegationRefusal, { reason: "summatLaw" } | { reason: "delegationGone" }>);
}

/** Pourquoi un ordre donné aux villes, aux routes, aux caravanes ou à l'industrie est refusé. */
export function describeCivic(told: CivicRefusal, otherwise: Parameters<typeof describeDelegation>[1]): string {
  switch (told.area) {
    case "founding": return describeFounding(told.refusal);
    case "work": return describeWork(told.refusal);
    case "road": return describeRoad(told.refusal);
    case "fleet": return describeFleet(told.refusal);
    case "scale": return s.scaleRefusals[told.refusal];
    case "policy": return describePolicy(told.refusal);
    case "delegation": return describeDelegation(told.refusal, otherwise);
    case "affair": return told.refusal.reason === "resources" ? missing(told.refusal.missing) : s.refusals.affairClosed;
  }
}
