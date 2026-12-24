import type { BuildingType, Campaign, DecreeId, ResourceFlow, ResourceId, TradeGood, WeekPlan } from "@/core/types";
import { ARREARS_AFTER } from "./context";
import { RESOURCE_IDS } from "./resources";
import { NEARLY_FULL } from "./storage";

export type EconomicStatus = "waterCrisis" | "foodShortage" | "emptyTreasury" | "unrest" | "deficit" | "strained" | "stable" | "prosperous";

/** Piste proposée au joueur, toujours liée à une action qui existe dans le jeu. */
export type Remedy =
  | { kind: "build"; type: BuildingType }
  | { kind: "decree"; id: DecreeId }
  | { kind: "market"; side: "buy" | "sell"; good: TradeGood | null }
  | { kind: "tax" }
  | { kind: "expand" };

export type AlertId = "shortage" | "running" | "arrears" | "deficit" | "unrest" | "crowded" | "full" | "nearlyFull";

export interface Alert {
  id: AlertId;
  severity: "critical" | "warning" | "notice";
  resource: ResourceId | null;
  /** Semaines avant l'épuisement, si cela a un sens. */
  weeks: number | null;
  remedies: readonly Remedy[];
}

/** Délai à partir duquel une baisse est annoncée. */
const FORESIGHT = 12;
const URGENT = 4;

const build = (type: BuildingType): Remedy => ({ kind: "build", type });
const decree = (id: DecreeId): Remedy => ({ kind: "decree", id });

const SHORTAGE_REMEDIES: Readonly<Record<"water" | "food" | "gold", readonly Remedy[]>> = {
  water: [build("wells"), decree("rationing"), { kind: "market", side: "buy", good: "water" }, build("irrigation")],
  food: [build("estate"), decree("harvestCall"), { kind: "market", side: "buy", good: "food" }, build("irrigation")],
  gold: [{ kind: "market", side: "sell", good: null }, { kind: "tax" }, build("market"), decree("charter")],
};
const STORAGE_REMEDIES: Readonly<Partial<Record<ResourceId, readonly Remedy[]>>> = {
  gold: [build("warehouse")],
  food: [{ kind: "market", side: "sell", good: "food" }, build("granary")],
  water: [{ kind: "market", side: "sell", good: "water" }, build("reservoir")],
  stone: [{ kind: "market", side: "sell", good: "stone" }, build("warehouse")],
  crystals: [{ kind: "market", side: "sell", good: "crystals" }, build("warehouse")],
};

/** Semaines avant l'épuisement au rythme actuel, ou `null` si la réserve ne baisse pas. */
export const weeksLeft = ({ before, net }: ResourceFlow): number | null => (net < 0 ? Math.floor(before / -net) : null);

/** Problèmes présents ou prévisibles, du plus grave au plus léger, chacun avec ses remèdes. */
export function listAlerts(campaign: Campaign, plan: WeekPlan): readonly Alert[] {
  const { economy, capital } = campaign;
  const alerts: Alert[] = [];
  for (const id of ["water", "food"] as const) {
    const flow = plan.flows[id];
    const weeks = weeksLeft(flow);
    const remedies = SHORTAGE_REMEDIES[id];
    if (flow.unmet > 0) alerts.push({ id: "shortage", severity: "critical", resource: id, weeks: 0, remedies });
    else if (weeks !== null && weeks <= FORESIGHT) {
      alerts.push({ id: "running", severity: weeks <= URGENT ? "critical" : "warning", resource: id, weeks, remedies });
    }
  }
  const { gold } = plan.flows;
  if (gold.unmet > 0 || economy.streaks.gold >= ARREARS_AFTER) {
    alerts.push({ id: "arrears", severity: "critical", resource: "gold", weeks: 0, remedies: SHORTAGE_REMEDIES.gold });
  } else if (gold.net < 0) {
    alerts.push({ id: "deficit", severity: "warning", resource: "gold", weeks: weeksLeft(gold), remedies: SHORTAGE_REMEDIES.gold });
  }
  if (economy.satisfaction < 35) {
    alerts.push({ id: "unrest", severity: "warning", resource: null, weeks: null, remedies: [decree("festival"), { kind: "tax" }] });
  }
  if (capital.population > plan.population.capacity * 0.95) {
    alerts.push({ id: "crowded", severity: "notice", resource: null, weeks: null, remedies: [{ kind: "expand" }, build("roads")] });
  }
  for (const id of RESOURCE_IDS) {
    const { before, capacity, overflow, net } = plan.flows[id];
    const remedies = STORAGE_REMEDIES[id] ?? [];
    if (overflow > 0) alerts.push({ id: "full", severity: "warning", resource: id, weeks: null, remedies });
    else if (net > 0 && before >= capacity * NEARLY_FULL) alerts.push({ id: "nearlyFull", severity: "notice", resource: id, weeks: null, remedies });
  }
  const rank = { critical: 0, warning: 1, notice: 2 };
  return alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

/** État de l'empire en un mot. */
export function statusOfEconomy(campaign: Campaign, plan: WeekPlan, alerts: readonly Alert[]): EconomicStatus {
  const has = (id: AlertId, resource: ResourceId | null = null) =>
    alerts.some((alert) => alert.id === id && (resource === null || alert.resource === resource));
  const urgent = (resource: ResourceId) => alerts.some((alert) => alert.severity === "critical" && alert.resource === resource);
  if (urgent("water")) return "waterCrisis";
  if (urgent("food")) return "foodShortage";
  if (has("arrears")) return "emptyTreasury";
  if (has("unrest")) return "unrest";
  if (has("deficit")) return "deficit";
  if (has("running")) return "strained";
  const { gold, food, water } = plan.flows;
  const isGrowing = gold.net >= 60 && food.net >= 0 && water.net >= 0;
  return isGrowing && campaign.economy.satisfaction >= 65 ? "prosperous" : "stable";
}
