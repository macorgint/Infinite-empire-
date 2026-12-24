import type { Province, Settlement } from "./types";

export interface RealmSummary {
  imperialProvinces: number;
  vassalProvinces: number;
  settlements: number;
  population: number;
}

/** Résumé du royaume : les territoires rivaux ne sont pas comptés. */
export function summarizeRealm(
  provinces: readonly Province[],
  settlements: readonly Settlement[],
): RealmSummary {
  const held = provinces.filter((province) => province.ownership.status !== "rival");
  const heldIds = new Set(held.map((province) => province.id));
  const imperial = held.filter((province) => province.ownership.status === "imperial");
  return {
    imperialProvinces: imperial.length,
    vassalProvinces: held.length - imperial.length,
    settlements: settlements.filter((settlement) => heldIds.has(settlement.provinceId)).length,
    population: held.reduce((total, province) => total + province.population, 0),
  };
}
