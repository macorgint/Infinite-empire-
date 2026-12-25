import type { ProvinceId, Tile, TileTrait, World } from "@/core/types";
import { BIOME, FEATURE } from "./biomes";
import { forNeighbors } from "./hex";
import { isPass } from "./tiles";
import type { WorldIndex } from "./worldIndex";

/** Mesures qu'une case porte elle-même. Le développement se lit par province, dans le royaume. */
export type TileLens = "production" | "fertility" | "water";

/** Atouts d'une case, lus dans la géographie qui l'entoure. `ownerOf` dit qui tient chaque province aujourd'hui. */
export function traitsOf(world: World, index: WorldIndex, tile: Tile, ownerOf: (id: ProvinceId) => string | null): TileTrait[] {
  const { biome, elevation, features } = world.tiles;
  const here = tile.index;
  let roads = 0;
  let isShore = false;
  let isFrontier = false;
  let above = 0;
  let count = 0;
  const owner = tile.provinceId && ownerOf(tile.provinceId);
  forNeighbors(here, (other) => {
    count++;
    if (elevation[here]! >= elevation[other]! + 8) above++;
    if (features[other]! & FEATURE.road) roads++;
    if (biome[other] === BIOME.sea) isShore = true;
    const province = world.provinces[world.tiles.province[other]!];
    if (tile.provinceId && province && province.id !== tile.provinceId && ownerOf(province.id) !== owner) isFrontier = true;
  });
  const isLand = tile.biome !== "sea" && tile.biome !== "lake" && tile.biome !== "veil";
  if (!isLand) return [];
  const deposit = index.depositAt(tile.id);
  const landmark = index.landmarkAt(tile.id);
  const traits: [TileTrait, boolean][] = [
    ["pass", isPass(biome, here)],
    ["highGround", tile.elevation >= 55 && above * 2 >= count],
    ["waterSource", tile.water >= 60],
    ["farmland", tile.fertility >= 60],
    ["junction", tile.features.road && roads >= 3],
    ["tradeRoute", tile.features.road && roads < 3],
    ["borderland", isFrontier],
    ["seaAccess", isShore],
    ["richVein", deposit !== undefined && deposit.richness >= 70],
    ["ruins", landmark?.kind === "ruins" || landmark?.kind === "monolith"],
  ];
  return traits.filter(([, holds]) => holds).map(([trait]) => trait);
}

/** Valeur d'une case de 0 à 100 pour une lecture économique, ou nul en mer et dans le voile. */
export function tileValue({ tiles, provinces }: Pick<World, "tiles" | "provinces">, lens: TileLens, tile: number, richness = 0): number | null {
  if (!provinces[tiles.province[tile]!]) return null;
  if (lens === "fertility") return tiles.fertility[tile]!;
  if (lens === "water") return tiles.water[tile]!;
  // Une terre produit par son sol, par son eau, par ses mines et par la route qui la dessert.
  const soil = tiles.fertility[tile]! * 0.6 + tiles.water[tile]! * 0.15;
  return Math.round(Math.min(100, Math.max(soil, richness * 0.85) + (tiles.features[tile]! & FEATURE.road ? 12 : 0)));
}
