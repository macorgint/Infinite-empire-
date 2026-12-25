import type { Point, TileId } from "@/core/types";

/*
 * Grille hexagonale, pointe en haut. Une case est repérée par ses coordonnées axiales (q, r),
 * et rangée dans les tableaux ligne par ligne, une ligne sur deux décalée d'une demi-case.
 */

/** Distance du centre d'une case à ses sommets, en unités du monde. */
export const HEX_RADIUS = 64;
export const HEX_WIDTH = Math.sqrt(3) * HEX_RADIUS;
/** Distance entre deux lignes de cases. */
export const HEX_STEP = HEX_RADIUS * 1.5;
export const COLUMNS = 55;
export const ROWS = 48;
export const TILE_COUNT = COLUMNS * ROWS;
export const WORLD_WIDTH = 6144;
export const WORLD_HEIGHT = 4608;

/** Décalages axiaux des six voisines : est, puis dans le sens inverse des aiguilles d'une montre. */
export const DIRECTIONS = [
  [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1],
] as const;
export type Direction = 0 | 1 | 2 | 3 | 4 | 5;

export interface Axial {
  q: number;
  r: number;
}

const halfOf = (row: number) => (row - (row & 1)) / 2;

export const rowOf = (index: number) => Math.floor(index / COLUMNS);
export const columnOf = (index: number) => index % COLUMNS;

export function axialOf(index: number): Axial {
  const row = rowOf(index);
  return { q: columnOf(index) - halfOf(row), r: row };
}

/** Rang d'une case, ou -1 hors de la grille. */
export function indexOf(q: number, r: number): number {
  if (r < 0 || r >= ROWS) return -1;
  const column = q + halfOf(r);
  return column < 0 || column >= COLUMNS ? -1 : r * COLUMNS + column;
}

export function tileId(index: number): TileId {
  const { q, r } = axialOf(index);
  return `${q},${r}`;
}

/** Rang de la case qui porte cet identifiant, ou -1. */
export function tileIndex(id: TileId): number {
  const match = /^(-?\d+),(\d+)$/.exec(id);
  return match ? indexOf(Number(match[1]), Number(match[2])) : -1;
}

const X = new Float64Array(TILE_COUNT);
const Y = new Float64Array(TILE_COUNT);
/** Six voisines par case, dans l'ordre de `DIRECTIONS` ; -1 hors de la grille. */
const NEIGHBORS = new Int16Array(TILE_COUNT * 6);
for (let index = 0; index < TILE_COUNT; index++) {
  const { q, r } = axialOf(index);
  X[index] = (columnOf(index) + 0.5 + (r & 1) / 2) * HEX_WIDTH;
  Y[index] = r * HEX_STEP + 48;
  DIRECTIONS.forEach(([dq, dr], direction) => (NEIGHBORS[index * 6 + direction] = indexOf(q + dq, r + dr)));
}

export const xOf = (index: number) => X[index]!;
export const yOf = (index: number) => Y[index]!;
export const centerOf = (index: number): Point => ({ x: Math.round(X[index]!), y: Math.round(Y[index]!) });

export const neighborOf = (index: number, direction: number) => NEIGHBORS[index * 6 + direction]!;

export function forNeighbors(index: number, visit: (neighbor: number, direction: Direction) => void): void {
  for (let direction = 0; direction < 6; direction++) {
    const neighbor = NEIGHBORS[index * 6 + direction]!;
    if (neighbor !== -1) visit(neighbor, direction as Direction);
  }
}

export function neighborsOf(index: number): number[] {
  const list: number[] = [];
  forNeighbors(index, (neighbor) => list.push(neighbor));
  return list;
}

/** Distance entre deux cases, en pas. */
export function hexDistance(a: number, b: number): number {
  const from = axialOf(a);
  const to = axialOf(b);
  const dq = from.q - to.q;
  const dr = from.r - to.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

/** Case sous une position du monde, ou -1 hors de la grille. */
export function tileAt(x: number, y: number): number {
  const r = (y - 48) / HEX_STEP;
  const q = x / HEX_WIDTH - 0.5 - r / 2;
  const s = -q - r;
  // `+ 0` évite le zéro négatif d'un arrondi.
  let [cq, cr] = [Math.round(q) + 0, Math.round(r) + 0];
  const cs = Math.round(s);
  const [eq, er, es] = [Math.abs(cq - q), Math.abs(cr - r), Math.abs(cs - s)];
  if (eq > er && eq > es) cq = -cr - cs;
  else if (er > es) cr = -cq - cs;
  return indexOf(cq, cr);
}

const HALF = HEX_WIDTH / 2;
/** Sommets autour du centre : le côté `d` va du sommet `d` au sommet `d + 1`. */
export const CORNERS: readonly Point[] = [
  { x: HALF, y: HEX_RADIUS / 2 },
  { x: HALF, y: -HEX_RADIUS / 2 },
  { x: 0, y: -HEX_RADIUS },
  { x: -HALF, y: -HEX_RADIUS / 2 },
  { x: -HALF, y: HEX_RADIUS / 2 },
  { x: 0, y: HEX_RADIUS },
];

/** Contour d'une case, sommet par sommet. */
export const cornersOf = (index: number): Point[] => CORNERS.map(({ x, y }) => ({ x: X[index]! + x, y: Y[index]! + y }));
