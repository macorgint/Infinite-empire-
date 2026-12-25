import { blur, distanceTo, forEachTile, growFrom, pathTo, pickSpaced, spread } from "./graph";
import { TILE_COUNT, forNeighbors, hexDistance, xOf, yOf } from "./hex";
import { clamp01, smoothstep } from "./math";
import { createNoise, fractal } from "./noise";
import type { Random } from "./random";
import { fineX, fineY, type RegionMap } from "./regions";
import { randomFor } from "./seed";
import type { Relief } from "./terrain";

export interface Hydrology {
  /** Pluies de l'année, de 0 à 1 : elles viennent de la mer et s'arrêtent aux montagnes. */
  rainfall: Float32Array;
  aquifer: Float32Array;
  /** Numéro du lac de chaque case, ou -1. */
  lake: Int16Array;
  lakes: readonly number[][];
  springs: readonly number[];
  oases: readonly number[];
  /** Lits saisonniers, de la source vers l'aval. */
  channels: readonly number[][];
  /** Eau douce disponible, de 0 à 1. */
  water: Float32Array;
  toLake: Uint8Array;
}

/** Longueur des lits de crue, en cases : aucun fleuve ne traverse le monde. */
const CHANNEL = { least: 3, most: 9 };

export function generateWater(seed: string, regions: RegionMap, relief: Relief): Hydrology {
  const random = randomFor(seed, "water");
  const deep = createNoise(random);
  const { profile, land } = regions;
  const isLand = (tile: number) => land[tile] === 1;
  const inland = distanceTo((tile) => !isLand(tile));
  const rainfall = carryRain(regions, relief);

  const aquifer = new Float32Array(TILE_COUNT);
  forEachTile((tile) => {
    if (!isLand(tile)) return;
    aquifer[tile] = clamp01(
      0.62 * profile.humidity[tile]! +
        0.75 * fractal(deep, fineX(tile) / 48, fineY(tile) / 48, 3) +
        0.3 * (rainfall[tile]! - 0.3) +
        0.14 -
        0.45 * relief.range[tile]! -
        0.4 * Math.max(0, relief.elevation[tile]! - 0.5) -
        0.35 * relief.volcanic[tile]!,
    );
  });

  const { lake, lakes } = growLakes(regions, relief, aquifer, inland, random);
  const toLake = distanceTo((tile) => lake[tile] !== -1);
  const jitter = Float32Array.from({ length: TILE_COUNT }, () => random.next());
  const dry = Array.from(land.keys()).filter((tile) => isLand(tile) && lake[tile] === -1 && !relief.canyon[tile] && !relief.basin[tile]);

  // Les sources jaillissent au pied des montagnes, là où une nappe affleure.
  const springs = pickSpaced(
    dry.filter((tile) => inland[tile]! > 1 && toLake[tile]! > 1 && relief.range[tile]! <= 0.4 && touches(tile, (other) => relief.range[other]! > 0.4)),
    (tile) => (aquifer[tile]! < 0.2 ? 0 : aquifer[tile]! + jitter[tile]! * 0.5),
    3,
    18,
  );
  const toSpring = distanceTo((tile) => springs.includes(tile));

  // Les oasis restent rares : une nappe isolée en plein désert.
  const oases = pickSpaced(
    dry.filter((tile) => inland[tile]! > 1 && toLake[tile]! > 2 && toSpring[tile]! > 2 && relief.range[tile]! < 0.2 && !relief.mesa[tile]),
    (tile) => (profile.humidity[tile]! < 0.32 && relief.volcanic[tile]! < 0.4 && aquifer[tile]! > 0.1 ? aquifer[tile]! + jitter[tile]! * 0.25 : 0),
    6,
    random.int(6, 9),
  );
  const toOasis = distanceTo((tile) => oases.includes(tile));

  const channels = carveChannels(regions, relief, lake, random);
  const wet = new Set(channels.flat());
  const water = new Float32Array(TILE_COUNT);
  forEachTile((tile) => {
    if (!isLand(tile)) return;
    water[tile] = Math.max(
      1 - toLake[tile]! * 0.42,
      0.9 - toSpring[tile]! * 0.6,
      0.95 - toOasis[tile]! * 0.72,
      wet.has(tile) ? 0.42 : 0,
      0.85 * smoothstep(0.25, 0.95, aquifer[tile]!),
      0.6 * smoothstep(0.35, 0.95, rainfall[tile]!) * (1 - relief.range[tile]! * 0.5),
      0,
    );
  });
  return { rainfall, aquifer, lake, lakes, springs, oases, channels, water, toLake };
}

const touches = (tile: number, matches: (other: number) => boolean) => {
  let found = false;
  forNeighbors(tile, (neighbor) => {
    if (matches(neighbor)) found = true;
  });
  return found;
};

/** L'air humide entre par la mer, perd un peu d'eau à chaque case et presque tout sur les crêtes. */
function carryRain({ wind, land, sea }: RegionMap, relief: Relief): Float32Array {
  const along = (tile: number) => xOf(tile) * wind.x + yOf(tile) * wind.y;
  const order = Array.from(land.keys()).sort((a, b) => along(a) - along(b) || a - b);
  const moisture = new Float32Array(TILE_COUNT);
  const rain = new Float32Array(TILE_COUNT);
  for (const tile of order) {
    if (sea[tile]) {
      moisture[tile] = 1;
      continue;
    }
    let total = 0;
    let weight = 0;
    forNeighbors(tile, (neighbor) => {
      const gain = along(tile) - along(neighbor);
      if (gain <= 0) return;
      total += moisture[neighbor]! * gain;
      weight += gain;
    });
    // Le voile de tempêtes ne laisse passer qu'un air presque sec.
    const incoming = land[tile] === 0 || weight === 0 ? 0.22 : total / weight;
    const lift = relief.range[tile]! > 0.4 ? 0.45 : relief.range[tile]! * 0.35 + relief.mesa[tile]! * 0.1;
    rain[tile] = clamp01(incoming * (0.55 + lift));
    moisture[tile] = Math.max(0.12, incoming * (0.93 - lift * 0.8));
  }
  return blur(rain, 1);
}

/** Remplit les cuvettes depuis leur point le plus bas : chaque lac épouse le relief. */
function growLakes(
  { kinds, region, land }: RegionMap,
  relief: Relief,
  aquifer: Float32Array,
  inland: Uint8Array,
  random: Random,
): Pick<Hydrology, "lake" | "lakes"> {
  const hollow = blur(relief.elevation, 1);
  const lake = new Int16Array(TILE_COUNT).fill(-1);
  const lakes: number[][] = [];
  const jitter = Float32Array.from({ length: TILE_COUNT }, () => random.next());
  const isWet = (tile: number) => lake[tile] !== -1;
  const usable = (tile: number) =>
    land[tile] === 1 && inland[tile]! > 2 && relief.range[tile]! < 0.4 && !relief.canyon[tile] && !relief.mesa[tile] && !relief.basin[tile] && relief.volcanic[tile]! < 0.7 && !isWet(tile) && !touches(tile, isWet);

  kinds.forEach((kind, index) => {
    const count = kind === "azure" ? random.int(4, 6) : kind === "verdant" ? random.int(1, 2) : random.chance(0.3) ? 1 : 0;
    const candidates = Array.from(land.keys()).filter((tile) => region[tile] === index && usable(tile) && aquifer[tile]! > 0.28);
    const centers = pickSpaced(candidates, (tile) => 1 - hollow[tile]! + aquifer[tile]! * 0.3 + jitter[tile]! * 0.35, 3, count);
    for (const center of centers) {
      if (!usable(center)) continue;
      const target = kind === "azure" ? random.int(1, 5) : random.int(1, 2);
      const tiles = growFrom(center, target, (tile) => (usable(tile) ? hollow[tile]! * 3 + jitter[tile]! * 0.5 + hexDistance(tile, center) * 0.3 : Infinity));
      const level = tiles.reduce((lowest, tile) => Math.min(lowest, relief.elevation[tile]!), 1);
      for (const tile of tiles) {
        lake[tile] = lakes.length;
        relief.elevation[tile] = level;
      }
      lakes.push(tiles);
    }
  });
  return { lake, lakes };
}

/** Les crues descendent des hauteurs vers un lac ou la mer, ou se perdent dans le sable. */
function carveChannels({ land, sea }: RegionMap, relief: Relief, lake: Int16Array, random: Random): number[][] {
  const outlets = Array.from(land.keys()).filter((tile) => lake[tile] !== -1 || (sea[tile] === 1 && touches(tile, (other) => land[other] === 1)) || relief.basin[tile] === 1);
  const bends = Float32Array.from({ length: TILE_COUNT }, () => random.next());
  const { parent } = spread(outlets, (from, to) => {
    if (land[to] !== 1) return Infinity;
    // Le parcours est calculé vers l'amont : descendre coûte cher.
    const climb = relief.elevation[to]! - relief.elevation[from]!;
    return 0.6 + bends[to]! * 0.8 + Math.max(0, -climb) * 24 + relief.range[to]! + relief.mesa[to]!;
  });
  const heads = Array.from(land.keys()).filter((tile) => relief.range[tile]! > 0.4 && land[tile] === 1);
  const scores = new Map(heads.map((tile) => [tile, 0.2 + random.next()]));
  const used = new Set<number>();
  const channels: number[][] = [];
  for (const source of pickSpaced(heads, (tile) => scores.get(tile)!, 4, 22)) {
    const path: number[] = [];
    for (const tile of pathTo(source, parent)) {
      path.push(tile);
      if (used.has(tile) || lake[tile] !== -1 || sea[tile] === 1 || relief.basin[tile] || path.length >= CHANNEL.most) break;
    }
    if (path.length < CHANNEL.least) continue;
    for (const tile of path) used.add(tile);
    channels.push(path);
  }
  return channels;
}
