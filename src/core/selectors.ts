import type { Campaign, DevelopmentLevel, Province, Settlement } from "./types";

export interface RealmSummary {
  provinces: number;
  settlements: number;
  population: number;
}

/** Habitants d'une province : ceux de la capitale changent au fil de la partie. */
export function populationOf(province: Province, settlements: readonly Settlement[], { capital }: Campaign): number {
  if (province.id !== capital.provinceId) return province.population;
  const city = settlements.find(({ type }) => type === "capital");
  return Math.round(province.population - (city?.population ?? 0) + capital.population);
}

/** Niveau de développement : celui de Memses est le niveau de la capitale. */
export const developmentOf = ({ id, development }: Province, { capital }: Campaign): DevelopmentLevel =>
  id === capital.provinceId ? capital.level : development;

/** Résumé du royaume : seules les terres du joueur sont comptées. */
export function summarizeRealm(
  provinces: readonly Province[],
  settlements: readonly Settlement[],
  campaign: Campaign,
): RealmSummary {
  const held = provinces.filter(({ ownership }) => ownership.status === "imperial");
  const heldIds = new Set(held.map(({ id }) => id));
  return {
    provinces: held.length,
    settlements: settlements.filter(({ provinceId }) => heldIds.has(provinceId)).length,
    population: held.reduce((total, province) => total + populationOf(province, settlements, campaign), 0),
  };
}
