import type { EffectId, EmpireEffectId } from "@/core/types";

/** Effets durables qui ne viennent d'aucun bâtiment. */
export const empireEffects: Record<Exclude<EmpireEffectId, EffectId>, (amount: string) => string> = {
  expeditionSpeed: (n) => `Expedition speed ${n}%`, expeditionSafety: (n) => `Expedition risk reduced by ${n.replace("+", "")} points`, sight: (n) => `Explorers see ${n} tile`, research: (n) => `Research ${n}%`,
  caravanSpeed: (n) => `Caravan speed ${n}%`, caravanLoad: (n) => `Caravan load ${n}%`, caravanSafety: (n) => `Caravan risk reduced by ${n.replace("+", "")} points`, tradeIncome: (n) => `Trade profit ${n}%`, cover: (n) => `Covert discretion ${n} points`,
  health: (n) => `Health of the house ${n}%`, schooling: (n) => `Learning of children ${n}%`, armyPower: (n) => `Army strength ${n}%`, armyUpkeep: (n) => `Army upkeep reduced by ${n.replace("+", "")}%`,
  recruitCost: (n) => `Recruitment cost reduced by ${n.replace("+", "")}%`, marchSpeed: (n) => `March speed ${n}%`, buildingCost: (n) => `Building cost reduced by ${n.replace("+", "")}%`, provinceYield: (n) => `Province income ${n}%`, diplomacy: (n) => `Diplomatic weight ${n} points`,
};
