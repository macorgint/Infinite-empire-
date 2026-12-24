import {
  CELLS,
  CellQueue,
  blur,
  cellDistance,
  columnOf,
  distanceTo,
  forNeighbors,
  pathTo,
  pickSpaced,
  rowOf,
  spread,
} from "./grid";
import { clamp01, smoothstep } from "./math";
import { createNoise, fractal } from "./noise";
import { distanceToVeil, type RegionMap } from "./regions";
import { randomFor } from "./seed";
import type { Relief } from "./terrain";

export interface Hydrology {
  aquifer: Float32Array;
  /** Numéro du lac de chaque cellule, ou -1. */
  lake: Int16Array;
  lakes: readonly number[][];
  springs: readonly number[];
  oases: readonly { cell: number; radius: number }[];
  /** Lits saisonniers, de la source vers l'aval. */
  channels: readonly number[][];
  /** Eau disponible, de 0 à 1. */
  water: Float32Array;
  toLake: Float32Array;
}

const MAX_CHANNEL = 72;
const MIN_CHANNEL = 12;

export function generateWater(seed: string, regions: RegionMap, relief: Relief): Hydrology {
  const random = randomFor(seed, "water");
  const deep = createNoise(random);
  const { profile, veil } = regions;
  const inland = distanceToVeil(veil);

  const aquifer = new Float32Array(CELLS);
  for (let cell = 0; cell < CELLS; cell++) {
    if (veil[cell]) continue;
    aquifer[cell] = clamp01(
      0.62 * profile.humidity[cell]! +
        0.75 * fractal(deep, columnOf(cell) / 48, rowOf(cell) / 48, 3) +
        0.16 -
        0.45 * relief.range[cell]! -
        0.4 * Math.max(0, relief.elevation[cell]! - 0.5) -
        0.35 * relief.volcanic[cell]!,
    );
  }

  const { lake, lakes } = growLakes(regions, relief, aquifer, inland, random);
  const isDryLand = (cell: number) => !veil[cell] && lake[cell] === -1;
  const toLake = distanceTo((cell) => lake[cell] !== -1);
  const land = Array.from({ length: CELLS }, (_, cell) => cell).filter(isDryLand);
  const jitter = Float32Array.from({ length: CELLS }, () => random.next());

  // Les sources jaillissent au pied des montagnes, là où une nappe affleure.
  const springs = pickSpaced(
    land.filter((cell) => inland[cell]! > 5 && toLake[cell]! > 7),
    (cell) => {
      const foothill = relief.range[cell]! > 0.06 && relief.range[cell]! < 0.34 ? 1 : 0;
      return aquifer[cell]! < 0.24 || !foothill ? 0 : aquifer[cell]! + jitter[cell]! * 0.5;
    },
    20,
    18,
  );
  const springSet = new Set(springs);
  const toSpring = distanceTo((cell) => springSet.has(cell));

  // Les oasis restent rares : une nappe isolée en plein désert.
  const oases = pickSpaced(
    land.filter((cell) => inland[cell]! > 7 && toLake[cell]! > 14 && toSpring[cell]! > 12),
    (cell) => {
      const arid = profile.humidity[cell]! < 0.3 && relief.range[cell]! < 0.1 && relief.canyon[cell]! < 0.1;
      const usable = arid && relief.volcanic[cell]! < 0.4 && aquifer[cell]! > 0.14;
      return usable ? aquifer[cell]! + jitter[cell]! * 0.25 : 0;
    },
    40,
    random.int(6, 9),
  ).map((cell) => ({ cell, radius: random.range(2, 3.1) }));
  const oasisSet = new Set(oases.map(({ cell }) => cell));
  const toOasis = distanceTo((cell) => oasisSet.has(cell));

  const channels = carveChannels(regions, relief, lake, inland, random);
  const wet = new Set(channels.flat());
  const toChannel = distanceTo((cell) => wet.has(cell));

  const water = new Float32Array(CELLS);
  for (let cell = 0; cell < CELLS; cell++) {
    if (veil[cell]) continue;
    water[cell] = Math.max(
      1 - toLake[cell]! / 15,
      0.9 * (1 - toSpring[cell]! / 9),
      0.95 * (1 - toOasis[cell]! / 6),
      0.45 * (1 - toChannel[cell]! / 5),
      0.85 * smoothstep(0.25, 0.95, aquifer[cell]!),
      0,
    );
  }
  return { aquifer, lake, lakes, springs, oases, channels, water: blur(water, 1), toLake };
}

/** Remplit les cuvettes depuis leur point le plus bas : chaque lac épouse le relief. */
function growLakes(
  { kinds, region, veil }: RegionMap,
  relief: Relief,
  aquifer: Float32Array,
  inland: Float32Array,
  random: ReturnType<typeof randomFor>,
): Pick<Hydrology, "lake" | "lakes"> {
  const shape = createNoise(random);
  const basin = blur(relief.elevation, 3);
  const lake = new Int16Array(CELLS).fill(-1);
  const lakes: number[][] = [];
  const jitter = Float32Array.from({ length: CELLS }, () => random.next());

  const usable = (cell: number) =>
    !veil[cell] && inland[cell]! > 9 && aquifer[cell]! > 0.3 && relief.range[cell]! < 0.12 && relief.canyon[cell]! < 0.1;
  const byRegion = kinds.map(() => [] as number[]);
  for (let cell = 0; cell < CELLS; cell++) if (usable(cell)) byRegion[region[cell]!]!.push(cell);

  kinds.forEach((kind, index) => {
    const count = kind === "azure" ? random.int(5, 7) : kind === "verdant" ? random.int(1, 2) : random.chance(0.3) ? 1 : 0;
    const centers = pickSpaced(
      byRegion[index]!,
      (cell) => 1 - basin[cell]! + aquifer[cell]! * 0.3 + jitter[cell]! * 0.35,
      kind === "azure" ? 15 : 24,
      count,
    ).filter((cell) => lakes.every((other) => cellDistance(cell, other[0]!) > 15));

    for (const center of centers) {
      const target = kind === "azure" ? random.int(50, 230) : random.int(18, 65);
      const cells = fillBasin(center, target, (cell) => {
        if (!usable(cell) || lake[cell] !== -1) return Infinity;
        let touches = false;
        forNeighbors(cell, 8, (other) => {
          if (lake[other] !== -1) touches = true;
        });
        if (touches) return Infinity;
        const lobes = fractal(shape, columnOf(cell) / 9, rowOf(cell) / 9, 2);
        return basin[cell]! * 3 + lobes * 0.5 + cellDistance(cell, center) * 0.045;
      });
      if (cells.length < 12) continue;
      const level = cells.reduce((lowest, cell) => Math.min(lowest, relief.elevation[cell]!), 1);
      for (const cell of cells) {
        lake[cell] = lakes.length;
        relief.elevation[cell] = level;
      }
      lakes.push(cells);
    }
  });
  return { lake, lakes };
}

function fillBasin(center: number, target: number, costOf: (cell: number) => number): number[] {
  const queue = new CellQueue();
  const seen = new Set([center]);
  const cells: number[] = [];
  queue.push(center, 0);
  while (cells.length < target && queue.size > 0) {
    const cell = queue.pop();
    cells.push(cell);
    forNeighbors(cell, 4, (neighbor) => {
      if (seen.has(neighbor)) return;
      seen.add(neighbor);
      const cost = costOf(neighbor);
      if (cost < Infinity) queue.push(neighbor, cost);
    });
  }
  return cells;
}

/**
 * Les crues descendent des hauteurs vers un lac ou se perdent dans le sable.
 * Leur longueur est bornée : aucun fleuve ne traverse le monde.
 */
function carveChannels(
  { profile, veil }: RegionMap,
  relief: Relief,
  lake: Int16Array,
  inland: Float32Array,
  random: ReturnType<typeof randomFor>,
): number[][] {
  const meander = createNoise(random);
  const candidates: number[] = [];
  const outlets: number[] = [];
  for (let cell = 0; cell < CELLS; cell++) {
    if (veil[cell]) continue;
    if (lake[cell] !== -1) outlets.push(cell);
    else if (relief.range[cell]! > 0.3 && inland[cell]! > 8) candidates.push(cell);
    else if (inland[cell] === 1) outlets.push(cell);
  }
  const bends = Float32Array.from(
    { length: CELLS },
    (_, cell) => 0.25 + 0.7 * Math.abs(fractal(meander, columnOf(cell) / 9, rowOf(cell) / 9, 2)),
  );
  const slope = (from: number, to: number) => {
    if (veil[to]) return Infinity;
    // Le parcours est calculé vers l'amont : descendre coûte cher.
    const climb = relief.elevation[to]! - relief.elevation[from]!;
    return bends[to]! + Math.max(0, -climb) * 24 + relief.range[to]! * 0.6;
  };
  const { parent } = spread(outlets, slope);

  const scores = new Map(candidates.map((cell) => [cell, random.next() * (1.2 - 0.5 * profile.heat[cell]!)]));
  const sources = pickSpaced(candidates, (cell) => scores.get(cell)!, 24, 20);
  const used = new Set<number>();
  const channels: number[][] = [];
  for (const source of sources) {
    const path: number[] = [];
    for (const cell of pathTo(source, parent)) {
      path.push(cell);
      if (used.has(cell) || lake[cell] !== -1 || inland[cell]! < 3 || path.length >= MAX_CHANNEL) break;
    }
    if (path.length < MIN_CHANNEL) continue;
    path.forEach((cell) => used.add(cell));
    channels.push(path);
  }
  return channels;
}
