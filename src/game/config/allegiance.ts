import type { OwnershipStatus, Power } from "@/core/types";

/** Couleurs d'allégeance, communes à la carte et à l'interface. */
export const OWNERSHIP_COLORS: Record<OwnershipStatus, string> = {
  imperial: "#e0a93a",
  neutral: "#cbbd9d",
  independent: "#1fa39b",
  foreign: "#4468b8",
};

/** Une couleur par empire étranger, bien distincte des sables, de l'or impérial et des cités libres. */
export const RIVAL_COLORS = ["#b3392a", "#4468b8", "#7f4bab", "#c04f86", "#3f7d3a"] as const;

/** Couleur d'une puissance sur la carte et dans l'interface. */
export const powerColor = (power: Power | undefined, status: OwnershipStatus): string =>
  power && power.rivalIndex !== null ? RIVAL_COLORS[power.rivalIndex % RIVAL_COLORS.length]! : OWNERSHIP_COLORS[status];
