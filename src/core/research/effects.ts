import type { Boons, BuildingType, EmpireEffectId, Research, TechId } from "@/core/types";
import { techsForLevel, technology } from "./technologies";

export const knows = ({ done }: Research, id: TechId): boolean => done.some((entry) => entry.id === id);

/** Effets durables de toutes les techniques acquises, réunis. */
export function techBoons({ done }: Pick<Research, "done">): Boons {
  const total: Partial<Record<EmpireEffectId, number>> = {};
  for (const { id } of done) for (const [effect, amount] of Object.entries(technology(id).boons) as [EmpireEffectId, number][]) total[effect] = (total[effect] ?? 0) + amount;
  return total;
}

/** Niveaux qu'un bâtiment gagne au-delà de son maximum ordinaire. */
export const extraLevels = (research: Research, type: BuildingType): number => techsForLevel(type).filter((id) => knows(research, id)).length;
