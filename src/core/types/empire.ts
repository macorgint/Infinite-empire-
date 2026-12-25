import type { EffectId } from "./capital";

/**
 * Effets durables venus des découvertes et des techniques. Ceux de `EffectId` s'ajoutent aux
 * bâtiments de Memses ; les autres sont des pourcentages, sauf `sight` (cases) et `claims` (points).
 */
export type EmpireEffectId =
  | EffectId
  | "expeditionSpeed" | "expeditionSafety" | "sight"
  | "research"
  | "caravanSpeed" | "caravanLoad" | "caravanSafety" | "tradeIncome" | "cover"
  | "health" | "schooling"
  | "armyPower" | "armyUpkeep" | "recruitCost" | "marchSpeed"
  | "buildingCost" | "provinceYield" | "diplomacy";
export type Boons = Readonly<Partial<Record<EmpireEffectId, number>>>;
