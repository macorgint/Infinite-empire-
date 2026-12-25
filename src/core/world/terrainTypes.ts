import type { TerrainType } from "@/core/types";

/** Ordre des terrains dans les sauvegardes d'avant les cases hexagonales : il ne change plus. */
export const LEGACY_TERRAINS = [
  "veil", "goldenSand", "dunes", "rockyDesert", "plateau", "mountains", "canyon",
  "fertile", "oasis", "lake", "aquifer", "volcanic", "ruins",
] as const satisfies readonly TerrainType[];

/** Valeur de la couche `province` là où aucun territoire n'existe. */
export const NO_PROVINCE = 255;
