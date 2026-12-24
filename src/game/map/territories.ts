import type { Point, Province, ProvinceId } from "@/core/types";
import { WORLD } from "../config/constants";
import { fractalNoise } from "./noise";
import type { Terrain } from "./terrain";

const CELL = 8;
const COLUMNS = WORLD.width / CELL;
const ROWS = WORLD.height / CELL;
/** Ignore les îlots trop petits pour être lisibles. */
const MIN_OUTLINE_POINTS = 24;

export interface Territories {
  provinceAt(x: number, y: number): ProvinceId | null;
  outlines: ReadonlyMap<ProvinceId, readonly Point[][]>;
}

/** Attribue chaque terre à la province la plus proche, avec des frontières irrégulières. */
export function createTerritories(provinces: readonly Province[], terrain: Terrain): Territories {
  const owners = new Int8Array(COLUMNS * ROWS).fill(-1);
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const x = (column + 0.5) * CELL;
      const y = (row + 0.5) * CELL;
      if (terrain.sample(x, y).shore < 0) continue;
      const wx = x + (fractalNoise(x / 130, y / 130, 71, 3) - 0.5) * 210;
      const wy = y + (fractalNoise(x / 130, y / 130, 83, 3) - 0.5) * 210;
      let best = Infinity;
      provinces.forEach((province, index) => {
        const distance = Math.hypot(wx - province.seed.x, wy - province.seed.y);
        if (distance < best) {
          best = distance;
          owners[row * COLUMNS + column] = index;
        }
      });
    }
  }

  const ownerAt = (column: number, row: number) =>
    column < 0 || row < 0 || column >= COLUMNS || row >= ROWS ? -1 : owners[row * COLUMNS + column]!;

  return {
    provinceAt: (x, y) =>
      provinces[ownerAt(Math.floor(x / CELL), Math.floor(y / CELL))]?.id ?? null,
    outlines: new Map(
      provinces.map((province, index) => [
        province.id,
        traceOutlines((column, row) => ownerAt(column, row) === index),
      ]),
    ),
  };
}

/** Suit le bord des cellules d'une province, puis l'adoucit. */
function traceOutlines(inside: (column: number, row: number) => boolean): Point[][] {
  const stride = COLUMNS + 1;
  const edges = new Map<number, number[]>();
  const addEdge = (fromX: number, fromY: number, toX: number, toY: number) => {
    const start = fromY * stride + fromX;
    const targets = edges.get(start);
    const end = toY * stride + toX;
    if (targets) targets.push(end);
    else edges.set(start, [end]);
  };
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      if (!inside(column, row)) continue;
      if (!inside(column, row - 1)) addEdge(column, row, column + 1, row);
      if (!inside(column + 1, row)) addEdge(column + 1, row, column + 1, row + 1);
      if (!inside(column, row + 1)) addEdge(column + 1, row + 1, column, row + 1);
      if (!inside(column - 1, row)) addEdge(column, row + 1, column, row);
    }
  }

  const outlines: Point[][] = [];
  for (const start of edges.keys()) {
    const outline: Point[] = [];
    let current = start;
    for (;;) {
      const next = edges.get(current)?.pop();
      if (next === undefined) break;
      outline.push({ x: (current % stride) * CELL, y: Math.floor(current / stride) * CELL });
      current = next;
    }
    if (outline.length >= MIN_OUTLINE_POINTS) outlines.push(smoothLoop(outline));
  }
  return outlines;
}

function smoothLoop(loop: Point[]): Point[] {
  let points = loop;
  for (let pass = 0; pass < 4; pass++) {
    const previous = points;
    const at = (index: number) => previous[(index + previous.length) % previous.length]!;
    points = previous.map((point, index) => ({
      x: (at(index - 1).x + point.x * 2 + at(index + 1).x) / 4,
      y: (at(index - 1).y + point.y * 2 + at(index + 1).y) / 4,
    }));
  }
  return points;
}
