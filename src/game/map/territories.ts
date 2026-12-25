import type { Point, ProvinceId, World } from "@/core/types";
import { NO_PROVINCE } from "@/core/world";
import { CORNERS, HEX_RADIUS, HEX_WIDTH, TILE_COUNT, neighborOf, xOf, yOf } from "@/core/world/hex";
import type { MapPlan } from "./mapPlan";

/** Part de chaque côté remplacée par un arrondi, près d'un sommet. */
const ROUNDING = 0.3;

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
}

/** Contours des provinces, le long des côtés de leurs cases. Ceux des royaumes changent : voir `createRealmTracer`. */
export function createTerritories({ tiles, provinces }: World): Territories {
  return { provinces: new Map(provinces.map(({ id }, index) => [id, traceOutlines((tile) => tiles.province[tile] === index)])) };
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
function traceRealm({ tiles, provinces }: World, lands: readonly ProvinceId[]): readonly Outline[] {
  const held = new Set(lands);
  const isHeld = provinces.map(({ id }) => held.has(id));
  return traceOutlines((tile) => tiles.province[tile] !== NO_PROVINCE && isHeld[tiles.province[tile]!]!);
}

/** Suit les côtés qui séparent un territoire du reste. Trois cases se touchent à chaque sommet : une boucle ne se croise jamais. */
export function traceLoops(includes: (tile: number) => boolean): Point[][] {
  const keyOf = (x: number, y: number) => Math.round((x * 2) / HEX_WIDTH) * 1000 + Math.round((y * 2) / HEX_RADIUS);
  const next = new Map<number, { from: Point; to: number }>();
  for (let tile = 0; tile < TILE_COUNT; tile++) {
    if (!includes(tile)) continue;
    for (let side = 0; side < 6; side++) {
      const other = neighborOf(tile, side);
      if (other !== -1 && includes(other)) continue;
      const start = CORNERS[side]!;
      const end = CORNERS[(side + 1) % 6]!;
      const from = { x: xOf(tile) + start.x, y: yOf(tile) + start.y };
      next.set(keyOf(from.x, from.y), { from, to: keyOf(xOf(tile) + end.x, yOf(tile) + end.y) });
    }
  }
  const loops: Point[][] = [];
  for (const start of [...next.keys()]) {
    const loop: Point[] = [];
    let current = start;
    for (let edge = next.get(current); edge; edge = next.get(current)) {
      loop.push(edge.from);
      next.delete(current);
      current = edge.to;
    }
    if (loop.length > 0) loops.push(loop);
  }
  return loops;
}

const traceOutlines = (includes: (tile: number) => boolean): Outline[] => traceLoops(includes).map((loop) => createOutline(roundLoop(loop)));

function createOutline(points: readonly Point[]): Outline {
  const path = new Path2D();
  points.forEach(({ x, y }, index) => (index === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  path.closePath();
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return { points, path, left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

/** Arrondit chaque sommet : la frontière reste sur les cases sans hérisser la carte. */
export function roundLoop(loop: readonly Point[]): Point[] {
  const at = (index: number) => loop[(index + loop.length) % loop.length]!;
  return loop.flatMap((corner, index) => {
    const toward = (other: Point) => ({ x: corner.x + (other.x - corner.x) * ROUNDING, y: corner.y + (other.y - corner.y) * ROUNDING });
    const start = toward(at(index - 1));
    const end = toward(at(index + 1));
    return [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      x: start.x * (1 - t) ** 2 + corner.x * 2 * t * (1 - t) + end.x * t * t,
      y: start.y * (1 - t) ** 2 + corner.y * 2 * t * (1 - t) + end.y * t * t,
    }));
  });
}
