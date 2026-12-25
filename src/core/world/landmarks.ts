import type { LandmarkKind } from "@/core/types";
import { BIOME, UNBUILDABLE, isWater } from "./biomes";
import type { Climate } from "./climate";
import { components, distanceTo, middleOf, pickSpaced } from "./graph";
import { hexDistance } from "./hex";
import type { ProvinceMap } from "./provinces";
import type { Random } from "./random";
import type { RegionMap } from "./regions";
import type { DepositSite } from "./resources";
import type { Relief } from "./terrain";
import type { Hydrology } from "./water";

export interface LandmarkPlan {
  kind: LandmarkKind;
  tile: number;
  /** Étendue approximative, en cases. */
  radius: number;
}

export interface LandmarkSources {
  regions: RegionMap;
  relief: Relief;
  hydrology: Hydrology;
  climate: Climate;
  provinces: ProvinceMap;
  deposits: readonly DepositSite[];
  /** Cases des villes et des emplacements libres. */
  settled: ReadonlySet<number>;
}

const extentOf = (group: readonly number[]) => Math.sqrt(group.length / 3);

/** Grands repères géographiques, tirés du terrain déjà formé ; une case n'en porte qu'un. */
export function findLandmarks({ regions, relief, hydrology, climate, provinces, deposits, settled }: LandmarkSources, random: Random): LandmarkPlan[] {
  const { biome } = climate;
  const massifs = (kind: LandmarkKind, type: number, minimum: number, count: number): LandmarkPlan[] =>
    components((tile) => biome[tile] === type && provinces.owner[tile] !== -1)
      .filter((group) => group.length >= minimum)
      .slice(0, count)
      .map((group) => ({ kind, tile: middleOf(group), radius: extentOf(group) }));
  const crystals = deposits
    .filter(({ kind }) => kind === "crystals")
    .sort((a, b) => b.richness - a.richness || a.tile - b.tile)
    .slice(0, 5);

  const plans: LandmarkPlan[] = [
    ...massifs("range", BIOME.mountains, 6, 10),
    ...relief.canyons.map((path) => ({ kind: "canyon" as const, tile: path[Math.floor(path.length / 2)]!, radius: path.length / 3 })),
    ...massifs("mesa", BIOME.highlands, 8, 4),
    ...massifs("duneSea", BIOME.dunes, 14, 4),
    ...relief.basins.map((group) => ({ kind: "basin" as const, tile: middleOf(group), radius: extentOf(group) })),
    ...hydrology.lakes.map((group) => ({ kind: "lake" as const, tile: middleOf(group), radius: extentOf(group) })),
    ...relief.volcanoes.map((tile) => ({ kind: "volcano" as const, tile, radius: 1 })),
    ...hydrology.oases.map((tile) => ({ kind: "oasis" as const, tile, radius: 0.5 })),
    ...hydrology.springs.map((tile) => ({ kind: "spring" as const, tile, radius: 0.4 })),
    ...crystals.map(({ tile }) => ({ kind: "crystalField" as const, tile, radius: 0.6 })),
  ];

  const taken = new Set([...settled, ...plans.map(({ tile }) => tile), ...deposits.map(({ tile }) => tile)]);
  const toTown = distanceTo((tile) => settled.has(tile));
  const open = Array.from(biome.keys()).filter(
    (tile) => provinces.owner[tile] !== -1 && !UNBUILDABLE.has(biome[tile]!) && !isWater(biome[tile]!) && !taken.has(tile) && toTown[tile]! > 1,
  );
  const scatter = (kind: LandmarkKind, tiles: readonly number[], appeal: (tile: number) => number, spacing: number, count: number, radius: number) => {
    const scores = new Map(tiles.map((tile) => [tile, appeal(tile) + random.next()]));
    const free = tiles.filter((tile) => plans.every((plan) => hexDistance(plan.tile, tile) > 1));
    for (const tile of pickSpaced(free, (other) => scores.get(other)!, spacing, count)) plans.push({ kind, tile, radius });
  };
  // Ruines enfouies dans les déserts éloignés, cratère d'impact, puis quelques monolithes loin de tout.
  const lure = { golden: 0.7, highlands: 0.35, azure: 0.15, obsidian: 0.4, shattered: 0.7, verdant: 0.1, wastes: 1 };
  scatter("ruins", open, (tile) => lure[regions.kinds[regions.region[tile]!]!] + (biome[tile] === BIOME.basin ? 0.8 : 0), 5, random.int(11, 14), 0.5);
  scatter("crater", open.filter((tile) => biome[tile] === BIOME.rocky || biome[tile] === BIOME.deepDesert), () => 0.1, 14, random.int(1, 2), 0.6);
  scatter("monolith", open.filter((tile) => hydrology.water[tile]! < 0.2), () => 0.1, 10, 4, 0.4);
  return plans;
}
