import type { BattleApproach, Land, Troops } from "@/core/types";
import { averageOf, shareOf } from "./units";

/*
 * Les façons de combattre. Chacune a sa troupe, son terrain et sa réponse : la bonne dépend
 * toujours de ce que l'on a et de ce que l'on trouve en face.
 */

export const APPROACHES_OF_BATTLE: readonly BattleApproach[] = ["assault", "balanced", "defensive", "flank", "ranged", "withdraw"];

export interface ApproachRule {
  /** Pertes de sa propre armée, et de celle d'en face, en pour cent. */
  losses: number;
  harm: number;
}
export const APPROACH_RULES: Readonly<Record<BattleApproach, ApproachRule>> = {
  assault: { losses: 22, harm: 18 },
  balanced: { losses: 0, harm: 0 },
  defensive: { losses: -20, harm: -8 },
  flank: { losses: 6, harm: 10 },
  ranged: { losses: -12, harm: 2 },
  withdraw: { losses: -60, harm: -50 },
};

const ROUGH: readonly Land["terrain"][] = ["mountains", "canyon", "volcanic", "plateau"];
const OPEN: readonly Land["terrain"][] = ["fertile", "goldenSand", "dunes", "oasis"];

export type TacticReason = "troops" | "terrain" | "counter" | "morale" | "variety" | "role" | "retreat";
export interface TacticReading {
  total: number;
  parts: readonly { id: TacticReason; points: number }[];
}

/** Ce que l'approche d'un camp lui donne face à celle de l'autre, en pour cent, avec ses raisons. */
export function readApproach(approach: BattleApproach, { troops, morale }: { troops: Troops; morale: number }, enemy: { approach: BattleApproach; troops: Troops }, land: Land, role: "attacker" | "defender"): TacticReading {
  const isRough = ROUGH.includes(land.terrain);
  const isOpen = OPEN.includes(land.terrain);
  const parts: { id: TacticReason; points: number }[] = [];
  const add = (id: TacticReason, points: number) => { if (Math.round(points) !== 0) parts.push({ id, points: Math.round(points) }); };
  switch (approach) {
    case "assault":
      add("troops", shareOf(troops, "shock", "elite") * 26 + 2);
      add("morale", morale >= 70 ? 5 : morale < 45 ? -10 : 0);
      add("counter", enemy.approach === "ranged" ? 10 : enemy.approach === "defensive" ? -9 : 0);
      add("terrain", isRough ? -6 : 0);
      break;
    case "balanced":
      add("variety", Math.min(9, Object.values(troops).filter((men) => (men ?? 0) > 0).length * 3 - 3));
      break;
    case "defensive":
      add("role", role === "defender" ? 9 : -8);
      add("troops", shareOf(troops, "guard", "line", "support") * 14);
      add("terrain", isRough ? 6 : 0);
      add("counter", enemy.approach === "flank" ? -11 : enemy.approach === "assault" ? 6 : enemy.approach === "ranged" ? -5 : 0);
      break;
    case "flank":
      add("troops", shareOf(troops, "swift", "scouting") * 40 - 8);
      add("terrain", isOpen ? 6 : isRough ? -12 : 0);
      add("counter", enemy.approach === "defensive" ? 9 : enemy.approach === "ranged" ? 7 : 0);
      break;
    case "ranged":
      add("troops", (averageOf(troops, "range") - 1.5) * 10);
      add("terrain", land.terrain === "plateau" || land.terrain === "rockyDesert" ? 5 : 0);
      add("counter", enemy.approach === "assault" || enemy.approach === "flank" ? -8 : enemy.approach === "defensive" ? 7 : 0);
      break;
    case "withdraw":
      add("retreat", -35);
      break;
  }
  return { total: parts.reduce((sum, { points }) => sum + points, 0), parts };
}
