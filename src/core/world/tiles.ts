import type { Tile, TileLayers, World } from "@/core/types";
import { BIOME, BIOMES, FEATURE, LANDFORM, LANDFORMS } from "./biomes";
import { TILE_COUNT, axialOf, centerOf, neighborOf, tileId } from "./hex";
import { NO_PROVINCE } from "./terrainTypes";

/** Lit une case dans les couches du monde. */
export function readTile({ tiles, regions, provinces }: Pick<World, "tiles" | "regions" | "provinces">, index: number): Tile {
  const { q, r } = axialOf(index);
  const features = tiles.features[index]!;
  const province = tiles.province[index]!;
  return {
    id: tileId(index),
    index,
    q,
    r,
    center: centerOf(index),
    biome: BIOMES[tiles.biome[index]!]!,
    landform: LANDFORMS[tiles.landform[index]!]!,
    elevation: tiles.elevation[index]!,
    water: tiles.water[index]!,
    fertility: tiles.fertility[index]!,
    rainfall: tiles.rainfall[index]!,
    temperature: tiles.temperature[index]!,
    regionId: regions[tiles.region[index]!]!.id,
    provinceId: province === NO_PROVINCE ? null : provinces[province]!.id,
    features: {
      riverbed: (features & FEATURE.riverbed) !== 0,
      road: (features & FEATURE.road) !== 0,
      conduit: (features & FEATURE.conduit) !== 0,
    },
  };
}

/** Un col est un passage praticable serré entre deux montagnes opposées. */
export function isPass(biome: Uint8Array, tile: number): boolean {
  if ([BIOME.mountains, BIOME.lake, BIOME.sea, BIOME.veil].includes(biome[tile]! as never)) return false;
  const walls = [0, 1, 2, 3, 4, 5].map((direction) => {
    const neighbor = neighborOf(tile, direction);
    return neighbor !== -1 && biome[neighbor] === BIOME.mountains;
  });
  // Il faut une paroi de chaque côté, et un passage ouvert de part et d'autre.
  const groups = walls.filter((wall, direction) => wall && !walls[(direction + 5) % 6]).length;
  return groups >= 2;
}

export const emptyTiles = (): TileLayers => ({
  biome: new Uint8Array(TILE_COUNT).fill(BIOME.veil),
  landform: new Uint8Array(TILE_COUNT).fill(LANDFORM.plain),
  elevation: new Uint8Array(TILE_COUNT),
  water: new Uint8Array(TILE_COUNT),
  fertility: new Uint8Array(TILE_COUNT),
  rainfall: new Uint8Array(TILE_COUNT),
  temperature: new Uint8Array(TILE_COUNT),
  region: new Uint8Array(TILE_COUNT),
  province: new Uint8Array(TILE_COUNT).fill(NO_PROVINCE),
  features: new Uint8Array(TILE_COUNT),
});
