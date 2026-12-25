import type { DepositKind, MineralId } from "@/core/types";
import { BIOME, isOutside, isWater } from "./biomes";
import type { Climate } from "./climate";
import { distanceTo, forEachTile, pickSpaced } from "./graph";
import { TILE_COUNT } from "./hex";
import { clamp01 } from "./math";
import { createNoise, fractal } from "./noise";
import { fineX, fineY } from "./regions";
import { randomFor } from "./seed";
import type { Relief } from "./terrain";
import type { Hydrology } from "./water";

export interface DepositSite {
  kind: DepositKind;
  tile: number;
  richness: number;
}

export const MINERALS: readonly MineralId[] = ["sandstone", "gold", "crystals", "obsidian", "salt"];
export const isMineral = (kind: DepositKind): kind is MineralId => (MINERALS as readonly string[]).includes(kind);

interface Geology {
  /** Chance de trouver cette richesse ici, d'après la géographie. */
  potential(tile: number): number;
  count: number;
  spacing: number;
}

/**
 * Chaque richesse suit sa propre géographie, modulée par de grandes veines : le cobalt au pied
 * des chaînes, l'obsidienne autour des volcans, les cristaux sur les terres mortes et au-dessus
 * des eaux profondes, le sel dans les salines, la pierre sur les plateaux, le grain dans les vallées.
 * Une case ne porte qu'un gisement.
 */
export function generateDeposits(seed: string, relief: Relief, hydrology: Hydrology, { biome, fertility }: Climate, isLand: (tile: number) => boolean): DepositSite[] {
  const random = randomFor(seed, "resources");
  const { range, volcanoes } = relief;
  const { aquifer, toLake, water, springs, oases } = hydrology;
  const toVolcano = distanceTo((tile) => volcanoes.includes(tile));
  const toMountain = distanceTo((tile) => biome[tile] === BIOME.mountains);
  const toSalt = distanceTo((tile) => biome[tile] === BIOME.salt);
  const is = (tile: number, ...types: readonly number[]) => types.includes(biome[tile]!);

  const geology: [DepositKind, Geology][] = [
    ["obsidian", { potential: (tile) => (is(tile, BIOME.volcanic) ? 0.3 + Math.max(0, 1 - toVolcano[tile]! / 5) * 0.7 : 0), count: 16, spacing: 2 }],
    ["crystals", {
      potential: (tile) => (is(tile, BIOME.crystal) ? 0.95 : is(tile, BIOME.canyon) ? 0.55 + aquifer[tile]! * 0.4 : aquifer[tile]! > 0.5 && !is(tile, BIOME.fertile, BIOME.oasis) ? aquifer[tile]! * 0.75 : 0),
      count: 16, spacing: 3,
    }],
    ["gold", { potential: (tile) => (toMountain[tile] === 1 ? 0.72 : is(tile, BIOME.mountains) ? 0.35 + range[tile]! * 0.4 : 0), count: 23, spacing: 3 }],
    ["salt", { potential: (tile) => (is(tile, BIOME.salt) ? 0.9 : toSalt[tile] === 1 || (toLake[tile] === 1 && water[tile]! > 0.3) ? 0.6 : 0), count: 14, spacing: 2 }],
    ["sandstone", { potential: (tile) => (is(tile, BIOME.highlands) ? 0.8 : is(tile, BIOME.mountains, BIOME.canyon) ? 0.55 : is(tile, BIOME.rocky) && toMountain[tile]! <= 2 ? 0.42 : 0), count: 32, spacing: 2 }],
    ["grain", { potential: (tile) => (is(tile, BIOME.fertile, BIOME.steppe) && fertility[tile]! > 0.3 ? 0.35 + fertility[tile]! * 0.8 : 0), count: 28, spacing: 2 }],
  ];

  const taken = new Set([...springs, ...oases, ...volcanoes]);
  const open: number[] = [];
  forEachTile((tile) => {
    if (isLand(tile) && !isOutside(biome[tile]!) && !isWater(biome[tile]!)) open.push(tile);
  });
  const minerals = geology.flatMap(([kind, { potential, count, spacing }]) => {
    const veins = createNoise(random);
    const value = new Float32Array(TILE_COUNT);
    for (const tile of open) {
      const base = taken.has(tile) ? 0 : potential(tile);
      if (base > 0) value[tile] = clamp01(base * (0.72 + fractal(veins, fineX(tile) / 26, fineY(tile) / 26, 3)));
    }
    return pickSpaced(open, (tile) => value[tile]!, spacing, count).map((tile) => {
      taken.add(tile);
      return { kind, tile, richness: Math.max(10, Math.round(value[tile]! * 100)) };
    });
  });
  const wells = [...springs, ...oases].map((tile) => ({ kind: "water" as const, tile, richness: Math.round(clamp01(water[tile]!) * 100) }));
  return [...minerals, ...wells];
}
