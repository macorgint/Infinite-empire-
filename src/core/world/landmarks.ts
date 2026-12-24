import type { LandmarkKind } from "@/core/types";
import { CELLS, cellDistance, components, pickSpaced } from "./grid";
import type { ProvinceMap } from "./provinces";
import type { RegionMap } from "./regions";
import type { DepositSite } from "./resources";
import type { randomFor } from "./seed";
import type { Relief } from "./terrain";
import { TERRAIN } from "./terrainTypes";
import type { Hydrology } from "./water";

export interface LandmarkPlan {
  kind: LandmarkKind;
  cell: number;
  /** En cellules. */
  radius: number;
}

export interface LandmarkSources {
  regions: RegionMap;
  relief: Relief;
  hydrology: Hydrology;
  provinces: ProvinceMap;
  deposits: readonly DepositSite[];
  terrain: Uint8Array;
}

/** Ruines enfouies : surtout dans les déserts éloignés. Marque aussi leur terrain. */
export function placeRuins(
  { regions, relief, hydrology, provinces, terrain }: LandmarkSources,
  random: ReturnType<typeof randomFor>,
): LandmarkPlan[] {
  const appeal = { golden: 0.7, highlands: 0.35, azure: 0.15, obsidian: 0.4, shattered: 0.7, verdant: 0.1, wastes: 1 };
  const candidates: number[] = [];
  for (let cell = 0; cell < CELLS; cell++) {
    const open = !regions.veil[cell] && relief.range[cell]! < 0.2 && relief.canyon[cell]! < 0.1;
    if (open && hydrology.toLake[cell]! > 4 && provinces.toBorder[cell]! > 3) candidates.push(cell);
  }
  const scores = new Map(
    candidates.map((cell) => [cell, appeal[regions.kinds[regions.region[cell]!]!] + random.next()]),
  );
  const ruins = pickSpaced(candidates, (cell) => scores.get(cell)!, 32, random.int(11, 15));
  return ruins.map((center) => {
    const radius = random.range(1.6, 2.6);
    for (const cell of candidates) {
      if (cellDistance(cell, center) <= radius && terrain[cell] !== TERRAIN.oasis) terrain[cell] = TERRAIN.ruins;
    }
    return { kind: "ruins", cell: center, radius };
  });
}

/** Grands repères géographiques, tirés du terrain déjà formé. */
export function findLandmarks(
  { relief, hydrology, provinces, deposits, terrain, regions }: LandmarkSources,
  ruins: readonly LandmarkPlan[],
  random: ReturnType<typeof randomFor>,
): LandmarkPlan[] {
  const massifs = (kind: LandmarkKind, type: number, minimum: number, count: number): LandmarkPlan[] =>
    components((cell) => terrain[cell] === type)
      .filter((group) => group.length >= minimum)
      .slice(0, count)
      .map((group) => ({ kind, cell: middleOf(group), radius: Math.sqrt(group.length / 3) }));

  const crystals = deposits
    .filter(({ mineral }) => mineral === "crystals")
    .sort((a, b) => b.richness - a.richness || a.cell - b.cell)
    .slice(0, 6);

  const plans: LandmarkPlan[] = [
    ...massifs("range", TERRAIN.mountains, 60, 10),
    ...massifs("canyon", TERRAIN.canyon, 45, 5),
    ...massifs("duneSea", TERRAIN.dunes, 260, 4),
    ...hydrology.lakes.map((cells) => ({
      kind: "lake" as const,
      cell: middleOf(cells),
      radius: Math.sqrt(cells.length / 3),
    })),
    ...relief.volcanoes.map(({ cell, radius }) => ({ kind: "volcano" as const, cell, radius })),
    ...hydrology.oases.map(({ cell, radius }) => ({ kind: "oasis" as const, cell, radius })),
    ...hydrology.springs.map((cell) => ({ kind: "spring" as const, cell, radius: 1.5 })),
    ...crystals.map(({ cell }) => ({ kind: "crystalField" as const, cell, radius: 2.5 })),
    ...ruins,
  ];

  // Quelques monolithes d'origine inconnue, loin de tout.
  const open: number[] = [];
  for (let cell = 0; cell < CELLS; cell++) {
    const calm = !regions.veil[cell] && relief.range[cell]! < 0.1 && relief.canyon[cell]! < 0.1;
    if (calm && hydrology.water[cell]! < 0.2 && provinces.toBorder[cell]! > 4) open.push(cell);
  }
  const scores = new Map(open.map((cell) => [cell, random.next()]));
  const monoliths = pickSpaced(
    open.filter((cell) => plans.every((plan) => cellDistance(plan.cell, cell) > plan.radius + 7)),
    (cell) => scores.get(cell)!,
    70,
    4,
  );
  return [...plans, ...monoliths.map((cell) => ({ kind: "monolith" as const, cell, radius: 2 }))];
}

/** Cellule du groupe la plus proche de son centre. */
function middleOf(group: readonly number[]): number {
  const sampleStep = Math.max(1, Math.floor(group.length / 60));
  const sample = group.filter((_, index) => index % sampleStep === 0);
  let best = group[0]!;
  let bestTotal = Infinity;
  for (const cell of sample) {
    const total = sample.reduce((sum, other) => sum + cellDistance(cell, other), 0);
    if (total < bestTotal) {
      best = cell;
      bestTotal = total;
    }
  }
  return best;
}
