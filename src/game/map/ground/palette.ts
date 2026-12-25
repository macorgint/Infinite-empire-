import type { BiomeId, RegionKind } from "@/core/types";

export type Color = readonly [number, number, number];

/** Couleur de base de chaque milieu : elle suffit à le reconnaître de loin et sert aux petites cartes. */
export const BIOME_COLORS: Readonly<Record<BiomeId, Color>> = {
  veil: [38, 40, 72],
  sea: [34, 98, 128],
  lake: [44, 158, 164],
  deepDesert: [234, 196, 126],
  dunes: [244, 208, 132],
  rocky: [201, 158, 114],
  highlands: [196, 128, 84],
  mountains: [150, 118, 102],
  volcanic: [78, 68, 74],
  oasis: [104, 160, 86],
  fertile: [146, 166, 84],
  salt: [240, 232, 218],
  canyon: [184, 98, 66],
  basin: [220, 190, 146],
  coast: [240, 218, 172],
  crystal: [158, 178, 184],
  steppe: [200, 178, 112],
};

/** Légère dominante de chaque région, pour qu'un même désert n'ait pas partout la même teinte. */
export const REGION_TINT: Readonly<Record<RegionKind, Color>> = {
  golden: [6, 2, -6],
  highlands: [4, -4, -4],
  azure: [-6, 2, 8],
  obsidian: [-12, -10, -3],
  shattered: [8, -6, -7],
  verdant: [-6, 5, -2],
  wastes: [-8, -4, 8],
};
