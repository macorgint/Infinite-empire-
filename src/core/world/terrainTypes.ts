import type { TerrainType } from "@/core/types";

/** L'ordre fait partie du format de sauvegarde : n'ajouter de types qu'à la fin. */
export const TERRAIN_TYPES = [
  "veil",
  "goldenSand",
  "dunes",
  "rockyDesert",
  "plateau",
  "mountains",
  "canyon",
  "fertile",
  "oasis",
  "lake",
  "aquifer",
  "volcanic",
  "ruins",
] as const satisfies readonly TerrainType[];

export const TERRAIN = Object.fromEntries(
  TERRAIN_TYPES.map((type, index) => [type, index]),
) as Record<TerrainType, number>;

/** Valeur de la couche `province` là où aucun territoire n'existe. */
export const NO_PROVINCE = 255;
