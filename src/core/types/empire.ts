import type { EffectId } from "./capital";

/**
 * Effets durables venus des découvertes et des techniques. Ceux de `EffectId` s'ajoutent aux
 * bâtiments de Memphis ; les autres sont des pourcentages, sauf `sight` (cases) et `claims` (points).
 */
export type EmpireEffectId =
  | EffectId
  | "expeditionSpeed" | "expeditionSafety" | "sight"
  | "caravanSpeed" | "caravanLoad" | "caravanSafety" | "tradeIncome" | "cover"
  /** Récolte de Summ, rendement des usines, réserves et vente du Summat. */
  | "summYield" | "summatOutput" | "summStorage" | "summatTrade"
  | "schooling"
  | "armyPower" | "armyUpkeep" | "recruitCost" | "marchSpeed"
  /** Besoins en vivres d'une armée, pertes soignées, travaux de siège, part du hasard retirée et ordre dans les rangs. */
  | "supplyThrift" | "fieldMedicine" | "siegePower" | "foresight" | "drill"
  | "buildingCost" | "provinceYield" | "diplomacy";
export type Boons = Readonly<Partial<Record<EmpireEffectId, number>>>;
