import type { Point } from "@/core/types";

export const COLUMNS = 384;
export const ROWS = 288;
export const CELL_SIZE = 16;
export const CELLS = COLUMNS * ROWS;

export const columnOf = (cell: number) => cell % COLUMNS;
export const rowOf = (cell: number) => Math.floor(cell / COLUMNS);
export const centerOf = (cell: number): Point => ({
  x: (columnOf(cell) + 0.5) * CELL_SIZE,
  y: (rowOf(cell) + 0.5) * CELL_SIZE,
});

/** Distance entre deux cellules, en cellules. */
export function cellDistance(a: number, b: number): number {
  const dx = columnOf(a) - columnOf(b);
  const dy = rowOf(a) - rowOf(b);
  return Math.sqrt(dx * dx + dy * dy);
}

const STEPS = [
  [0, -1], [1, 0], [0, 1], [-1, 0],
  [1, -1], [1, 1], [-1, 1], [-1, -1],
] as const;

/** Parcourt les 4 ou 8 cellules voisines. `diagonal` vaut vrai pour les quatre dernières. */
export function forNeighbors(
  cell: number,
  count: 4 | 8,
  visit: (neighbor: number, diagonal: boolean) => void,
): void {
  const column = columnOf(cell);
  const row = rowOf(cell);
  for (let step = 0; step < count; step++) {
    const x = column + STEPS[step]![0];
    const y = row + STEPS[step]![1];
    if (x >= 0 && y >= 0 && x < COLUMNS && y < ROWS) visit(y * COLUMNS + x, step >= 4);
  }
}

/** File de priorité ; à égalité, la plus petite cellule sort d'abord. */
export class CellQueue {
  private cells = new Int32Array(1024);
  private costs = new Float64Array(1024);
  size = 0;

  /** Coût de la prochaine cellule à sortir. */
  get nextCost(): number {
    return this.costs[0]!;
  }

  push(cell: number, cost: number): void {
    if (this.size === this.cells.length) this.grow();
    const { cells, costs } = this;
    let index = this.size++;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      const parentCost = costs[parent]!;
      if (parentCost < cost || (parentCost === cost && cells[parent]! <= cell)) break;
      cells[index] = cells[parent]!;
      costs[index] = parentCost;
      index = parent;
    }
    cells[index] = cell;
    costs[index] = cost;
  }

  /** Retire la cellule la moins coûteuse, ou renvoie -1 si la file est vide. */
  pop(): number {
    if (this.size === 0) return -1;
    const { cells, costs } = this;
    const top = cells[0]!;
    const size = --this.size;
    const cell = cells[size]!;
    const cost = costs[size]!;
    let index = 0;
    for (;;) {
      let child = index * 2 + 1;
      if (child >= size) break;
      const right = child + 1;
      if (
        right < size &&
        (costs[right]! < costs[child]! || (costs[right] === costs[child] && cells[right]! < cells[child]!))
      ) {
        child = right;
      }
      if (cost < costs[child]! || (cost === costs[child] && cell <= cells[child]!)) break;
      cells[index] = cells[child]!;
      costs[index] = costs[child]!;
      index = child;
    }
    cells[index] = cell;
    costs[index] = cost;
    return top;
  }

  private grow(): void {
    const cells = new Int32Array(this.cells.length * 2);
    const costs = new Float64Array(this.costs.length * 2);
    cells.set(this.cells);
    costs.set(this.costs);
    this.cells = cells;
    this.costs = costs;
  }
}

export interface Spread {
  cost: Float64Array;
  /** Position dans `sources` de l'origine la plus proche, ou -1. */
  origin: Int16Array;
  /** Cellule précédente sur le chemin vers l'origine, ou -1. */
  parent: Int32Array;
}

/** Dijkstra depuis plusieurs origines. `step` renvoie `Infinity` pour un passage interdit. */
export function spread(
  sources: readonly number[],
  step: (from: number, to: number) => number,
  stopAt?: number,
): Spread {
  const cost = new Float64Array(CELLS).fill(Infinity);
  const origin = new Int16Array(CELLS).fill(-1);
  const parent = new Int32Array(CELLS).fill(-1);
  const queue = new CellQueue();
  sources.forEach((cell, index) => {
    cost[cell] = 0;
    origin[cell] = index;
    queue.push(cell, 0);
  });
  while (queue.size > 0) {
    const reached = queue.nextCost;
    const cell = queue.pop();
    if (reached > cost[cell]!) continue;
    if (cell === stopAt) break;
    forNeighbors(cell, 8, (neighbor, diagonal) => {
      const total = reached + step(cell, neighbor) * (diagonal ? Math.SQRT2 : 1);
      if (total >= cost[neighbor]!) return;
      cost[neighbor] = total;
      origin[neighbor] = origin[cell]!;
      parent[neighbor] = cell;
      queue.push(neighbor, total);
    });
  }
  return { cost, origin, parent };
}

/** Remonte un chemin de `target` jusqu'à son origine. */
export function pathTo(target: number, parent: Int32Array): number[] {
  const path: number[] = [];
  for (let cell = target; cell !== -1; cell = parent[cell]!) path.push(cell);
  return path;
}

/** Distance, en cellules, à la plus proche cellule retenue (chanfrein en deux passes). */
export function distanceTo(isSource: (cell: number) => boolean): Float32Array {
  const distance = new Float32Array(CELLS);
  for (let cell = 0; cell < CELLS; cell++) distance[cell] = isSource(cell) ? 0 : 1e6;
  const relax = (cell: number, other: number, cost: number) => {
    const candidate = distance[other]! + cost;
    if (candidate < distance[cell]!) distance[cell] = candidate;
  };
  for (let row = 0, cell = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++, cell++) {
      if (column > 0) relax(cell, cell - 1, 1);
      if (row === 0) continue;
      relax(cell, cell - COLUMNS, 1);
      if (column > 0) relax(cell, cell - COLUMNS - 1, Math.SQRT2);
      if (column < COLUMNS - 1) relax(cell, cell - COLUMNS + 1, Math.SQRT2);
    }
  }
  for (let row = ROWS - 1, cell = CELLS - 1; row >= 0; row--) {
    for (let column = COLUMNS - 1; column >= 0; column--, cell--) {
      if (column < COLUMNS - 1) relax(cell, cell + 1, 1);
      if (row === ROWS - 1) continue;
      relax(cell, cell + COLUMNS, 1);
      if (column < COLUMNS - 1) relax(cell, cell + COLUMNS + 1, Math.SQRT2);
      if (column > 0) relax(cell, cell + COLUMNS - 1, Math.SQRT2);
    }
  }
  return distance;
}

/** Groupes de cellules contiguës, du plus grand au plus petit. */
export function components(includes: (cell: number) => boolean): number[][] {
  const seen = new Uint8Array(CELLS);
  const groups: number[][] = [];
  for (let start = 0; start < CELLS; start++) {
    if (seen[start] || !includes(start)) continue;
    const group = [start];
    seen[start] = 1;
    for (let index = 0; index < group.length; index++) {
      forNeighbors(group[index]!, 4, (neighbor) => {
        if (seen[neighbor] || !includes(neighbor)) return;
        seen[neighbor] = 1;
        group.push(neighbor);
      });
    }
    groups.push(group);
  }
  return groups.sort((a, b) => b.length - a.length || a[0]! - b[0]!);
}

/** Moyenne de chaque cellule avec ses voisines. */
export function blur(values: Float32Array, passes: number): Float32Array {
  let current = values;
  for (let pass = 0; pass < passes; pass++) {
    const next = new Float32Array(CELLS);
    for (let cell = 0; cell < CELLS; cell++) {
      let total = current[cell]! * 2;
      let weight = 2;
      forNeighbors(cell, 4, (neighbor) => {
        total += current[neighbor]!;
        weight++;
      });
      next[cell] = total / weight;
    }
    current = next;
  }
  return current;
}

/** Choisit les meilleures cellules en gardant un écart minimal entre elles. */
export function pickSpaced(
  candidates: readonly number[],
  score: (cell: number) => number,
  spacing: number,
  count: number,
): number[] {
  const ranked = candidates
    .map((cell) => ({ cell, score: score(cell) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.cell - b.cell);
  const chosen: number[] = [];
  for (const { cell } of ranked) {
    if (chosen.length >= count) break;
    if (chosen.every((other) => cellDistance(cell, other) >= spacing)) chosen.push(cell);
  }
  return chosen;
}
