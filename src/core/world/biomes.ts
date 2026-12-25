import type { BiomeId, LandformId, TerrainType } from "@/core/types";

/** L'ordre fait partie du format de sauvegarde : n'ajouter de milieux qu'à la fin. */
export const BIOMES = [
  "veil", "sea", "lake", "deepDesert", "dunes", "rocky", "highlands", "mountains", "volcanic",
  "oasis", "fertile", "salt", "canyon", "basin", "coast", "crystal", "steppe",
] as const satisfies readonly BiomeId[];

export const BIOME = Object.fromEntries(BIOMES.map((biome, index) => [biome, index])) as Record<BiomeId, number>;

/** Même règle que pour les milieux. */
export const LANDFORMS = [
  "plain", "hills", "plateau", "mountains", "valley", "basin", "canyon", "shore", "water",
] as const satisfies readonly LandformId[];

export const LANDFORM = Object.fromEntries(LANDFORMS.map((form, index) => [form, index])) as Record<LandformId, number>;

/** Terrain de jeu de chaque milieu : les marches, les combats et l'économie ne connaissent que lui. */
export const TERRAIN_OF: Readonly<Record<BiomeId, TerrainType>> = {
  veil: "veil",
  sea: "lake",
  lake: "lake",
  deepDesert: "goldenSand",
  dunes: "dunes",
  rocky: "rockyDesert",
  highlands: "plateau",
  mountains: "mountains",
  volcanic: "volcanic",
  oasis: "oasis",
  fertile: "fertile",
  salt: "rockyDesert",
  canyon: "canyon",
  basin: "ruins",
  coast: "goldenSand",
  crystal: "rockyDesert",
  steppe: "aquifer",
};

export const FEATURE = { riverbed: 1, road: 2, conduit: 4 } as const;

/** Milieux où aucune ville ne se bâtit. */
export const UNBUILDABLE: ReadonlySet<number> = new Set(
  (["veil", "sea", "lake", "mountains", "canyon"] as const).map((biome) => BIOME[biome]),
);

export const isWater = (biome: number) => biome === BIOME.sea || biome === BIOME.lake;
export const isOutside = (biome: number) => biome === BIOME.veil || biome === BIOME.sea;
