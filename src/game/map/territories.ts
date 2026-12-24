import type { Point, ProvinceId, World } from "@/core/types";
import { NO_PROVINCE } from "@/core/world";
import type { MapPlan } from "./mapPlan";

/** Ignore les îlots trop petits pour être lisibles. */
const MIN_OUTLINE_POINTS = 16;

export interface Outline {
  points: readonly Point[];
  path: Path2D;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type Outlines = ReadonlyMap<string, readonly Outline[]>;

export interface Territories {
  provinces: Outlines;
  regions: Outlines;
}

/** Contours adoucis des provinces et des régions, tirés des grilles du monde. Ceux des royaumes changent : voir `createRealmTracer`. */
export function createTerritories(world: World): Territories {
  const { province, region } = world.layers;
  const isLand = (cell: number) => province[cell] !== NO_PROVINCE;
  return {
    provinces: new Map(
      world.provinces.map(({ id }, index) => [id, traceOutlines(world, (cell) => province[cell] === index)]),
    ),
    regions: new Map(
      world.regions.map(({ id }, index) => [
        id,
        traceOutlines(world, (cell) => isLand(cell) && region[cell] === index),
      ]),
    ),
  };
}

/** Le plan du moment et le contour de chaque royaume. */
export interface LivePlan {
  plan: MapPlan;
  realms: Outlines;
}

/** Trace les royaumes d'un plan. Seul celui qui change de frontières est repris. */
export function createRealmTracer(world: World): (plan: MapPlan) => LivePlan {
  let traced = new Map<string, readonly Outline[]>();
  return (plan) => {
    const next = new Map<string, readonly Outline[]>();
    const realms = new Map(plan.realms.map(({ id, lands }) => {
      const key = lands.join();
      const outlines = traced.get(key) ?? traceRealm(world, lands);
      next.set(key, outlines);
      return [id, outlines] as const;
    }));
    traced = next;
    return { plan, realms };
  };
}

/** Contour commun de plusieurs provinces : le territoire d'un royaume, tel qu'il est aujourd'hui. */
function traceRealm(world: World, lands: readonly ProvinceId[]): readonly Outline[] {
  const { province } = world.layers;
  const held = new Set(lands);
  const isHeld = world.provinces.map(({ id }) => held.has(id));
  return traceOutlines(world, (cell) => province[cell] !== NO_PROVINCE && isHeld[province[cell]!]!);
}

/** Suit le bord des cellules d'un territoire, puis l'adoucit. */
function traceOutlines(
  { columns: COLUMNS, rows: ROWS, cellSize }: World,
  includes: (cell: number) => boolean,
): Outline[] {
  const inside = (column: number, row: number) =>
    column >= 0 && row >= 0 && column < COLUMNS && row < ROWS && includes(row * COLUMNS + column);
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

  const outlines: Outline[] = [];
  for (const start of edges.keys()) {
    const outline: Point[] = [];
    let current = start;
    for (;;) {
      const next = edges.get(current)?.pop();
      if (next === undefined) break;
      outline.push({ x: (current % stride) * cellSize, y: Math.floor(current / stride) * cellSize });
      current = next;
    }
    if (outline.length >= MIN_OUTLINE_POINTS) outlines.push(createOutline(smoothLoop(outline)));
  }
  return outlines;
}

function createOutline(points: readonly Point[]): Outline {
  const path = new Path2D();
  points.forEach(({ x, y }, index) => (index === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  path.closePath();
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return {
    points,
    path,
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  };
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
