import type { NaturalBarrier } from "@/core/types";
import {
  CELLS,
  cellDistance,
  columnOf,
  distanceTo,
  forNeighbors,
  rowOf,
  spread,
} from "./grid";
import { length } from "./math";
import { createNoise, fractal } from "./noise";
import type { RegionMap } from "./regions";
import { randomFor } from "./seed";
import type { Relief } from "./terrain";
import type { Hydrology } from "./water";

export const PROVINCE_COUNT = 64;
/** En dessous, un simple coin commun ne fait pas deux provinces voisines. */
const MIN_BORDER = 4;

export interface ProvinceShape {
  cells: readonly number[];
  /** Cellule la plus éloignée des frontières. */
  heart: number;
  neighbors: readonly { index: number; barrier: NaturalBarrier | null }[];
}

export interface ProvinceMap {
  /** Province de chaque cellule, ou -1 dans le voile. */
  owner: Int16Array;
  shapes: readonly ProvinceShape[];
  toBorder: Float32Array;
}

/**
 * Les provinces grandissent depuis leur centre, en payant cher pour franchir une
 * montagne, un canyon ou une limite de région : les frontières s'y arrêtent.
 */
export function generateProvinces(
  seed: string,
  regions: RegionMap,
  relief: Relief,
  hydrology: Hydrology,
): ProvinceMap {
  const { region, veil } = regions;
  const random = randomFor(seed, "provinces");
  const land: number[] = [];
  for (let cell = 0; cell < CELLS; cell++) if (!veil[cell]) land.push(cell);

  // Un sol inégal évite les frontières tirées au cordeau.
  const ground = createNoise(random);
  const roughness = Float32Array.from({ length: CELLS }, (_, cell) =>
    Math.max(0, 0.9 + 2.6 * fractal(ground, columnOf(cell) / 11, rowOf(cell) / 11, 2)),
  );
  const step = (from: number, to: number) => {
    if (veil[to]) return Infinity;
    const border = region[from] === region[to] ? 0 : 14;
    const shore = (hydrology.lake[from] === -1) === (hydrology.lake[to] === -1) ? 0 : 3;
    return 1 + roughness[to]! + relief.range[to]! * 8 + relief.canyon[to]! * 4 + border + shore;
  };

  let centers = placeCenters(land, random);
  let owner = spread(centers, step).origin;
  for (let pass = 0; pass < 3; pass++) {
    centers = recenter(centers, owner, relief);
    owner = spread(centers, step).origin;
  }
  absorbStrays(owner);

  const toBorder = distanceTo((cell) => {
    let edge = veil[cell] === 1;
    forNeighbors(cell, 4, (neighbor) => {
      if (owner[neighbor] !== owner[cell]) edge = true;
    });
    return edge;
  });
  return { owner, toBorder, shapes: describeShapes(owner, relief, toBorder) };
}

/**
 * La croissance passe aussi en diagonale et peut laisser une cellule qui ne touche sa
 * province que par un coin : elle rejoint la province qui la borde le plus.
 */
function absorbStrays(owner: Int16Array): void {
  for (let strays = findStrays(owner); strays.length > 0; strays = findStrays(owner)) {
    let absorbed = false;
    for (const stray of strays) {
      const contacts = new Map<number, number>();
      for (const cell of stray) {
        forNeighbors(cell, 4, (neighbor) => {
          const other = owner[neighbor]!;
          if (other !== -1 && other !== owner[cell]) contacts.set(other, (contacts.get(other) ?? 0) + 1);
        });
      }
      const [best] = [...contacts].sort(([a, countA], [b, countB]) => countB - countA || a - b);
      if (!best) continue;
      for (const cell of stray) owner[cell] = best[0];
      absorbed = true;
    }
    if (!absorbed) return;
  }
}

/** Morceaux détachés de chaque province, sans son morceau principal. */
function findStrays(owner: Int16Array): number[][] {
  const seen = new Uint8Array(CELLS);
  const main = new Map<number, number[]>();
  const strays: number[][] = [];
  for (let start = 0; start < CELLS; start++) {
    const index = owner[start]!;
    if (index === -1 || seen[start]) continue;
    const piece = [start];
    seen[start] = 1;
    for (const cell of piece) {
      forNeighbors(cell, 4, (neighbor) => {
        if (seen[neighbor] || owner[neighbor] !== index) return;
        seen[neighbor] = 1;
        piece.push(neighbor);
      });
    }
    const known = main.get(index);
    if (!known || piece.length > known.length) main.set(index, piece);
    if (known) strays.push(piece.length > known.length ? known : piece);
  }
  return strays;
}

function placeCenters(land: readonly number[], random: ReturnType<typeof randomFor>): number[] {
  const centers: number[] = [];
  while (centers.length < PROVINCE_COUNT) {
    let best = land[0]!;
    let bestDistance = -1;
    for (let attempt = 0; attempt < 16; attempt++) {
      const cell = random.pick(land);
      const distance = centers.reduce((least, other) => Math.min(least, cellDistance(cell, other)), 1e6);
      if (distance > bestDistance) {
        best = cell;
        bestDistance = distance;
      }
    }
    centers.push(best);
  }
  return centers;
}

/** Déplace chaque centre au milieu de sa province, hors des montagnes. */
function recenter(centers: readonly number[], owner: Int16Array, relief: Relief): number[] {
  const sums = centers.map(() => ({ x: 0, y: 0, count: 0 }));
  for (let cell = 0; cell < CELLS; cell++) {
    const sum = sums[owner[cell]!];
    if (!sum) continue;
    sum.x += columnOf(cell);
    sum.y += rowOf(cell);
    sum.count++;
  }
  const best = centers.map((cell) => ({ cell, cost: Infinity }));
  for (let cell = 0; cell < CELLS; cell++) {
    const index = owner[cell]!;
    const sum = sums[index];
    if (!sum) continue;
    const distance = length(columnOf(cell) - sum.x / sum.count, rowOf(cell) - sum.y / sum.count);
    const cost = distance + relief.range[cell]! * 20 + relief.canyon[cell]! * 8;
    if (cost < best[index]!.cost) best[index] = { cell, cost };
  }
  return best.map(({ cell }) => cell);
}

function describeShapes(owner: Int16Array, relief: Relief, toBorder: Float32Array): ProvinceShape[] {
  const cells = Array.from({ length: PROVINCE_COUNT }, () => [] as number[]);
  const borders = Array.from(
    { length: PROVINCE_COUNT },
    () => new Map<number, { length: number; mountains: number; canyon: number }>(),
  );
  for (let cell = 0; cell < CELLS; cell++) {
    const index = owner[cell]!;
    if (index === -1) continue;
    cells[index]!.push(cell);
    forNeighbors(cell, 4, (other) => {
      const next = owner[other]!;
      if (next === index || next === -1) return;
      const border = borders[index]!.get(next) ?? { length: 0, mountains: 0, canyon: 0 };
      border.length++;
      if (Math.max(relief.range[cell]!, relief.range[other]!) > 0.4) border.mountains++;
      if (Math.max(relief.canyon[cell]!, relief.canyon[other]!) > 0.5) border.canyon++;
      borders[index]!.set(next, border);
    });
  }
  return cells.map((members, index) => ({
    cells: members,
    heart: members.reduce((best, cell) => (toBorder[cell]! > toBorder[best]! ? cell : best), members[0]!),
    neighbors: [...borders[index]!]
      .filter(([, border]) => border.length >= MIN_BORDER)
      .sort(([a], [b]) => a - b)
      .map(([neighbor, border]) => ({
        index: neighbor,
        barrier:
          border.mountains > border.length * 0.5
            ? "mountains"
            : border.canyon > border.length * 0.4
              ? "canyon"
              : null,
      })),
  }));
}
