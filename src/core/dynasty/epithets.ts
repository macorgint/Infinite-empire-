import type { EpithetId, Reign } from "@/core/types";
import { seasonsBetween } from "./time";

interface EpithetRule {
  id: EpithetId;
  /** À partir de 1, le surnom est mérité ; le plus mérité l'emporte. */
  merit: (reign: Reign, seasons: number) => number;
}

/** Surnoms donnés par l'histoire, tous mesurés sur ce que le règne a vraiment fait. */
const RULES: readonly EpithetRule[] = [
  { id: "great", merit: ({ prestige, legitimacy, reputation }) => (legitimacy >= 60 && reputation >= 50 ? prestige / 210 : 0) },
  // Aucune conquête n'existe encore : ce surnom attend les campagnes d'une phase suivante.
  { id: "conqueror", merit: ({ deeds }) => deeds.conquest / 3 },
  { id: "builder", merit: ({ deeds }) => deeds.building / 26 },
  { id: "wise", merit: ({ deeds }) => deeds.learning / 6 },
  { id: "reformer", merit: ({ deeds }) => deeds.reform / 6 },
  { id: "merciful", merit: ({ deeds, reputation }) => (reputation >= 45 ? deeds.mercy / 7 : 0) },
  { id: "tyrant", merit: ({ deeds, reputation }) => (deeds.tyranny / 6) * (reputation < 40 ? 1.4 : 0.9) },
  { id: "just", merit: ({ deeds }) => deeds.justice / 6 },
  { id: "pious", merit: ({ deeds }) => deeds.faith / 6 },
  { id: "brave", merit: ({ deeds }) => deeds.valor / 6 },
  { id: "golden", merit: ({ deeds }) => deeds.wealth / 11 },
  { id: "steadfast", merit: ({ deeds }, seasons) => Math.max(deeds.tradition / 6, seasons / 32) },
];

export function epithetOf(reign: Reign, week: number): EpithetId {
  const seasons = seasonsBetween(reign.startWeek, reign.endWeek ?? week);
  let top: EpithetId = "forgotten";
  let merit = 1;
  for (const rule of RULES) {
    const value = rule.merit(reign, seasons);
    if (value >= merit) [top, merit] = [rule.id, value + 1e-9];
  }
  return top;
}
