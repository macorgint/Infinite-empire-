import type { RegionKind, TerrainType } from "@/core/types";

export type Color = readonly [number, number, number];

/** Couleur moyenne de chaque terrain, pour les petites cartes. */
export const GROUND_COLORS: Record<TerrainType, Color> = {
  veil: [38, 38, 66],
  goldenSand: [224, 178, 104],
  dunes: [235, 188, 108],
  rockyDesert: [188, 140, 98],
  plateau: [200, 128, 80],
  mountains: [138, 104, 90],
  canyon: [146, 72, 50],
  fertile: [122, 137, 78],
  oasis: [66, 132, 98],
  lake: [46, 164, 166],
  aquifer: [184, 160, 104],
  volcanic: [66, 57, 64],
  ruins: [210, 180, 128],
};

/** Légère dominante de chaque région, pour qu'un même désert n'ait pas partout la même teinte. */
export const REGION_TINT: Record<RegionKind, Color> = {
  golden: [8, 4, -6],
  highlands: [2, -2, 0],
  azure: [-6, 3, 9],
  obsidian: [-16, -14, -4],
  shattered: [7, -6, -5],
  verdant: [-7, 6, 0],
  wastes: [-12, -4, 12],
};
