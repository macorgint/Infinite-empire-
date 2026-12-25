import { TILE_COUNT, forNeighbors, hexDistance } from "./hex";

/* Parcours de la grille hexagonale, communs à toutes les étapes du générateur. */

export function forEachTile(visit: (tile: number) => void): void {
  for (let tile = 0; tile < TILE_COUNT; tile++) visit(tile);
}

/** File de priorité ; à égalité, la plus petite case sort d'abord. */
export class TileQueue {
  private entries: { tile: number; cost: number }[] = [];

  get size(): number {
    return this.entries.length;
  }

  push(tile: number, cost: number): void {
    const { entries } = this;
    let index = entries.push({ tile, cost }) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!comesFirst(entries[index]!, entries[parent]!)) break;
      [entries[index], entries[parent]] = [entries[parent]!, entries[index]!];
      index = parent;
    }
  }

  pop(): { tile: number; cost: number } | undefined {
    const { entries } = this;
    const top = entries[0];
    const last = entries.pop();
    if (!top || !last || entries.length === 0) return top;
    entries[0] = last;
    for (let index = 0; ; ) {
      let first = index;
      for (const child of [index * 2 + 1, index * 2 + 2]) {
        if (child < entries.length && comesFirst(entries[child]!, entries[first]!)) first = child;
      }
      if (first === index) return top;
      [entries[index], entries[first]] = [entries[first]!, entries[index]!];
      index = first;
    }
  }
}

const comesFirst = (a: { tile: number; cost: number }, b: { tile: number; cost: number }) =>
  a.cost < b.cost || (a.cost === b.cost && a.tile < b.tile);

export interface Spread {
  cost: Float64Array;
  /** Position dans `sources` de l'origine la plus proche, ou -1. */
  origin: Int16Array;
  /** Case précédente sur le chemin vers l'origine, ou -1. */
  parent: Int16Array;
}

/**
 * Dijkstra depuis plusieurs origines. `step` renvoie `Infinity` pour un passage interdit,
 * et `head` retarde le départ d'une origine.
 */
export function spread(
  sources: readonly number[],
  step: (from: number, to: number) => number,
  { stopAt, head }: { stopAt?: number; head?: readonly number[] } = {},
): Spread {
  const cost = new Float64Array(TILE_COUNT).fill(Infinity);
  const origin = new Int16Array(TILE_COUNT).fill(-1);
  const parent = new Int16Array(TILE_COUNT).fill(-1);
  const queue = new TileQueue();
  sources.forEach((tile, index) => {
    cost[tile] = head?.[index] ?? 0;
    origin[tile] = index;
    queue.push(tile, cost[tile]);
  });
  for (let next = queue.pop(); next; next = queue.pop()) {
    const { tile, cost: reached } = next;
    if (reached > cost[tile]!) continue;
    if (tile === stopAt) break;
    forNeighbors(tile, (neighbor) => {
      const total = reached + step(tile, neighbor);
      if (total >= cost[neighbor]!) return;
      cost[neighbor] = total;
      origin[neighbor] = origin[tile]!;
      parent[neighbor] = tile;
      queue.push(neighbor, total);
    });
  }
  return { cost, origin, parent };
}

/** Remonte un chemin de `target` jusqu'à son origine. */
export function pathTo(target: number, parent: Int16Array): number[] {
  const path: number[] = [];
  for (let tile = target; tile !== -1; tile = parent[tile]!) path.push(tile);
  return path;
}

/** Nombre de pas jusqu'à la plus proche case retenue ; 99 s'il n'y en a aucune. */
export function distanceTo(isSource: (tile: number) => boolean): Uint8Array {
  const distance = new Uint8Array(TILE_COUNT).fill(99);
  const queue: number[] = [];
  for (let tile = 0; tile < TILE_COUNT; tile++) {
    if (!isSource(tile)) continue;
    distance[tile] = 0;
    queue.push(tile);
  }
  for (const tile of queue) {
    forNeighbors(tile, (neighbor) => {
      if (distance[neighbor]! <= distance[tile]! + 1) return;
      distance[neighbor] = distance[tile]! + 1;
      queue.push(neighbor);
    });
  }
  return distance;
}

/** Groupes de cases contiguës, du plus grand au plus petit. */
export function components(includes: (tile: number) => boolean): number[][] {
  const seen = new Uint8Array(TILE_COUNT);
  const groups: number[][] = [];
  for (let start = 0; start < TILE_COUNT; start++) {
    if (seen[start] || !includes(start)) continue;
    const group = [start];
    seen[start] = 1;
    for (const tile of group) {
      forNeighbors(tile, (neighbor) => {
        if (seen[neighbor] || !includes(neighbor)) return;
        seen[neighbor] = 1;
        group.push(neighbor);
      });
    }
    groups.push(group);
  }
  return groups.sort((a, b) => b.length - a.length || a[0]! - b[0]!);
}

/** Moyenne de chaque case avec ses voisines. */
export function blur(values: Float32Array, passes: number): Float32Array {
  let current = values;
  for (let pass = 0; pass < passes; pass++) {
    const previous = current;
    current = Float32Array.from(previous, (value, tile) => {
      let total = value * 2;
      let weight = 2;
      forNeighbors(tile, (neighbor) => {
        total += previous[neighbor]!;
        weight++;
      });
      return total / weight;
    });
  }
  return current;
}

/** Choisit les meilleures cases en gardant un écart minimal entre elles. */
export function pickSpaced(candidates: readonly number[], score: (tile: number) => number, spacing: number, count: number): number[] {
  const ranked = candidates
    .map((tile) => ({ tile, score: score(tile) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.tile - b.tile);
  const chosen: number[] = [];
  for (const { tile } of ranked) {
    if (chosen.length >= count) break;
    if (chosen.every((other) => hexDistance(tile, other) >= spacing)) chosen.push(tile);
  }
  return chosen;
}

/** Case du groupe la plus proche de son centre. */
export function middleOf(group: readonly number[]): number {
  let best = group[0]!;
  let least = Infinity;
  for (const tile of group) {
    const total = group.reduce((sum, other) => sum + hexDistance(tile, other), 0);
    if (total < least) [best, least] = [tile, total];
  }
  return best;
}

/** Groupe d'au plus `target` cases, qui grandit depuis `center` vers les cases les moins coûteuses. */
export function growFrom(center: number, target: number, costOf: (tile: number) => number): number[] {
  const queue = new TileQueue();
  const seen = new Set([center]);
  const group: number[] = [];
  queue.push(center, 0);
  while (group.length < target) {
    const next = queue.pop();
    if (!next) break;
    group.push(next.tile);
    forNeighbors(next.tile, (neighbor) => {
      if (seen.has(neighbor)) return;
      seen.add(neighbor);
      const cost = costOf(neighbor);
      if (cost < Infinity) queue.push(neighbor, cost);
    });
  }
  return group;
}
