import type { EconomicStatus } from "@/core/economy";

export const STATUS_TONE: Readonly<Record<EconomicStatus, "good" | "warning" | "critical">> = {
  waterCrisis: "critical",
  foodShortage: "critical",
  emptyTreasury: "critical",
  unrest: "warning",
  deficit: "warning",
  strained: "warning",
  stable: "good",
  prosperous: "good",
};
