import { empireEffectsFr } from "./fr/empireTexts";
import { live, type Full } from "./language";
import type { EffectId, EmpireEffectId } from "@/core/types";

/** Effets durables qui ne viennent d'aucun bâtiment. */
const englishEmpireEffects: Record<Exclude<EmpireEffectId, EffectId>, (amount: string) => string> = {
  expeditionSpeed: (n) => `Expedition speed ${n}%`, expeditionSafety: (n) => `Expedition risk reduced by ${n.replace("+", "")} points`, sight: (n) => `Explorers see ${n} tile`, 
  caravanSpeed: (n) => `Caravan speed ${n}%`, caravanLoad: (n) => `Caravan load ${n}%`, caravanSafety: (n) => `Caravan risk reduced by ${n.replace("+", "")} points`, tradeIncome: (n) => `Trade profit ${n}%`, cover: (n) => `Covert discretion ${n} points`,
  summYield: (n) => `Summ harvest ${n}%`, summatOutput: (n) => `Summat output ${n}%`, summStorage: (n) => `Summ storage ${n}`, summatTrade: (n) => `Summat prices ${n}%`,
  supplyThrift: (n) => `Army supply use reduced by ${n.replace("+", "")}%`, fieldMedicine: (n) => `Battle losses reduced by ${n.replace("+", "")}%`, siegePower: (n) => `Siege power ${n}%`, foresight: (n) => `Battle estimates ${n}% sharper`, drill: (n) => `Training time reduced by ${n.replace("+", "")}%`,
  schooling: (n) => `Learning of children ${n}%`, armyPower: (n) => `Army strength ${n}%`, armyUpkeep: (n) => `Army upkeep reduced by ${n.replace("+", "")}%`,
  recruitCost: (n) => `Recruitment cost reduced by ${n.replace("+", "")}%`, marchSpeed: (n) => `March speed ${n}%`, buildingCost: (n) => `Building cost reduced by ${n.replace("+", "")}%`, provinceYield: (n) => `Province income ${n}%`, diplomacy: (n) => `Diplomatic weight ${n} points`,
};
export const empireEffects = live(englishEmpireEffects, empireEffectsFr);
export type EmpireEffects = Full<typeof englishEmpireEffects>;
