import type { NaturalBarrier } from "@/core/types";
import { BIOME } from "./biomes";
import { components, distanceTo, forEachTile, spread } from "./graph";
import { TILE_COUNT, forNeighbors, hexDistance, xOf, yOf } from "./hex";
import { length } from "./math";
import { createNoise, fractal } from "./noise";
import type { Random } from "./random";
import { fineX, fineY } from "./regions";
import { randomFor } from "./seed";

export const PROVINCE_COUNT = 64;

export interface ProvinceShape {
  tiles: readonly number[];
  /** Case la plus éloignée des frontières, sur un sol praticable. */
  heart: number;
  neighbors: readonly { index: number; barrier: NaturalBarrier | null }[];
}

export interface ProvinceMap {
  /** Province de chaque case, ou -1 hors des terres. */
  owner: Int16Array;
  shapes: readonly ProvinceShape[];
  toBorder: Uint8Array;
}

/**
 * Les provinces grandissent de case en case depuis leur centre, en payant cher pour franchir une
 * montagne, une gorge, un lac ou une limite de région : les frontières s'y arrêtent.
 */
export function generateProvinces(seed: string, isLand: (tile: number) => boolean, region: Uint8Array, biome: Uint8Array): ProvinceMap {
  const random = randomFor(seed, "provinces");
  const land: number[] = [];
  forEachTile((tile) => {
    if (isLand(tile)) land.push(tile);
  });
  // Un sol inégal évite les frontières tirées au cordeau.
  const ground = createNoise(random);
  const roughness = Float32Array.from({ length: TILE_COUNT }, (_, tile) => Math.max(0, 0.5 + 1.4 * fractal(ground, fineX(tile) / 22, fineY(tile) / 22, 2)));
  const toll: Partial<Record<number, number>> = { [BIOME.mountains]: 2.6, [BIOME.canyon]: 1.4, [BIOME.lake]: 0.8 };
  const step = (from: number, to: number) => {
    if (!isLand(to)) return Infinity;
    return 1 + roughness[to]! + (toll[biome[to]!] ?? 0) + (region[from] === region[to] ? 0 : 1.6);
  };

  let centers = placeCenters(land, biome, random);
  // Chaque province vise sa propre taille : de petites terres riches et de grands déserts.
  const mean = land.length / PROVINCE_COUNT;
  const wish = centers.map(() => mean * random.range(0.65, 1.45));
  let head = centers.map(() => 0);
  let owner = spread(centers, step, { head }).origin;
  for (let pass = 0; pass < 14; pass++) {
    const sizes = sizesOf(owner);
    if (pass < 9) centers = recenter(centers, owner, biome);
    head = head.map((delay, index) => Math.min(5, Math.max(0, delay + (sizes[index]! / wish[index]! - 1) * 1.3)));
    owner = spread(centers, step, { head }).origin;
  }
  mergeCrumbs(owner);
  const toBorder = bordersOf(owner);
  return { owner, toBorder, shapes: describeShapes(owner, biome, toBorder, PROVINCE_COUNT) };
}

const LEAST_TILES = 9;

/** Une province trop petite prend des cases à ses voisines les plus grandes, sans jamais les couper. */
function mergeCrumbs(owner: Int16Array): void {
  for (let pass = 0; pass < 40; pass++) {
    const sizes = sizesOf(owner);
    const small = sizes.findIndex((size) => size < LEAST_TILES);
    if (small === -1) return;
    let best = -1;
    forEachTile((tile) => {
      const from = owner[tile]!;
      if (from === -1 || from === small || sizes[from]! <= LEAST_TILES + 3) return;
      let touches = false;
      forNeighbors(tile, (neighbor) => {
        if (owner[neighbor] === small) touches = true;
      });
      if (!touches || (best !== -1 && sizes[owner[best]!]! >= sizes[from]!)) return;
      if (components((other) => owner[other] === from && other !== tile).length === 1) best = tile;
    });
    if (best === -1) return;
    owner[best] = small;
  }
}

function sizesOf(owner: Int16Array): number[] {
  const sizes = new Array<number>(PROVINCE_COUNT).fill(0);
  for (const index of owner) if (index !== -1) sizes[index]!++;
  return sizes;
}

/** Pas jusqu'à la première case d'une autre province. */
export const bordersOf = (owner: ArrayLike<number>) =>
  distanceTo((tile) => {
    let edge = false;
    forNeighbors(tile, (neighbor) => {
      if (owner[neighbor] !== owner[tile]) edge = true;
    });
    return edge;
  });

function placeCenters(land: readonly number[], biome: Uint8Array, random: Random): number[] {
  const firm = land.filter((tile) => ![BIOME.mountains, BIOME.lake, BIOME.canyon].includes(biome[tile]! as never));
  const centers: number[] = [];
  while (centers.length < PROVINCE_COUNT) {
    let best = firm[0]!;
    let bestDistance = -1;
    for (let attempt = 0; attempt < 16; attempt++) {
      const tile = random.pick(firm);
      const distance = centers.reduce((least, other) => Math.min(least, hexDistance(tile, other)), 1e6);
      if (distance > bestDistance) [best, bestDistance] = [tile, distance];
    }
    centers.push(best);
  }
  return centers;
}

/** Déplace chaque centre au milieu de sa province, hors des montagnes. */
function recenter(centers: readonly number[], owner: Int16Array, biome: Uint8Array): number[] {
  const sums = centers.map(() => ({ x: 0, y: 0, count: 0 }));
  owner.forEach((index, tile) => {
    const sum = sums[index];
    if (!sum) return;
    sum.x += xOf(tile);
    sum.y += yOf(tile);
    sum.count++;
  });
  const best = centers.map((tile) => ({ tile, cost: Infinity }));
  owner.forEach((index, tile) => {
    const sum = sums[index];
    if (!sum) return;
    const harsh = biome[tile] === BIOME.mountains || biome[tile] === BIOME.lake || biome[tile] === BIOME.canyon;
    const cost = length(xOf(tile) - sum.x / sum.count, yOf(tile) - sum.y / sum.count) + (harsh ? 320 : 0);
    if (cost < best[index]!.cost) best[index] = { tile, cost };
  });
  return best.map(({ tile }) => tile);
}

/** Cases, cœur et voisines de chaque province. Deux provinces sont voisines dès qu'elles partagent un côté de case. */
export function describeShapes(owner: ArrayLike<number>, biome: Uint8Array, toBorder: Uint8Array, count: number): ProvinceShape[] {
  const tiles = Array.from({ length: count }, () => [] as number[]);
  const borders = Array.from({ length: count }, () => new Map<number, { sides: number; mountains: number; canyon: number }>());
  forEachTile((tile) => {
    const index = owner[tile]!;
    if (index < 0 || index >= count) return;
    tiles[index]!.push(tile);
    forNeighbors(tile, (other) => {
      const next = owner[other]!;
      if (next === index || next < 0 || next >= count) return;
      const border = borders[index]!.get(next) ?? { sides: 0, mountains: 0, canyon: 0 };
      border.sides++;
      if (biome[tile] === BIOME.mountains || biome[other] === BIOME.mountains) border.mountains++;
      else if (biome[tile] === BIOME.canyon || biome[other] === BIOME.canyon) border.canyon++;
      borders[index]!.set(next, border);
    });
  });
  const isRough = (tile: number) => biome[tile] === BIOME.mountains || biome[tile] === BIOME.lake || biome[tile] === BIOME.canyon;
  return tiles.map((members, index) => {
    const middle = { x: 0, y: 0 };
    for (const tile of members) {
      middle.x += xOf(tile) / members.length;
      middle.y += yOf(tile) / members.length;
    }
    const comfort = (tile: number) => toBorder[tile]! * 120 - length(xOf(tile) - middle.x, yOf(tile) - middle.y) * 0.5 - (isRough(tile) ? 150 : 0);
    return {
      tiles: members,
      heart: members.reduce((best, tile) => (comfort(tile) > comfort(best) ? tile : best), members[0]!),
      neighbors: [...borders[index]!]
        .sort(([a], [b]) => a - b)
        .map(([neighbor, { sides, mountains, canyon }]) => ({
          index: neighbor,
          barrier: mountains > sides * 0.6 ? "mountains" : canyon > sides * 0.5 ? "canyon" : null,
        })),
    };
  });
}
