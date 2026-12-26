import type { Atlas, Site, World } from "@/core/types";
import { BIOME, FEATURE } from "@/core/world/biomes";
import { TILE_COUNT, forNeighbors, hexDistance, tileAt, tileIndex } from "@/core/world/hex";

export * from "./dress";

/** Jours de marche et danger de chaque milieu. Un milieu absent ne se traverse pas. */
const GROUND: Readonly<Record<number, readonly [days: number, hazard: number]>> = {
  [BIOME.deepDesert!]: [1.4, 4], [BIOME.dunes!]: [1.7, 5], [BIOME.rocky!]: [1.2, 3], [BIOME.highlands!]: [1.4, 3], [BIOME.mountains!]: [3, 7], [BIOME.volcanic!]: [1.9, 7],
  [BIOME.oasis!]: [0.8, 0], [BIOME.fertile!]: [0.8, 1], [BIOME.salt!]: [1.4, 5], [BIOME.canyon!]: [2.2, 5], [BIOME.basin!]: [1.2, 3], [BIOME.coast!]: [1, 2], [BIOME.crystal!]: [1.5, 5], [BIOME.steppe!]: [1, 2],
};
const ROAD_DAYS = 0.5;

/** Lit dans le monde ce que les règles d'exploration et de commerce ont besoin de savoir. */
export function createAtlas(world: World): Atlas {
  const { tiles } = world;
  const every = <T>(read: (tile: number) => T): T[] => Array.from({ length: TILE_COUNT }, (_, tile) => read(tile));
  const roads = every((tile) => (tiles.features[tile]! & FEATURE.road) !== 0);
  const sites: Site[] = [
    ...world.settlements.map(({ id, type, name, position, provinceId, mainResource }): Site => ({ id, kind: "settlement", type, name, tile: tileAt(position.x, position.y), provinceId, richness: 0, mainResource })),
    ...world.landmarks.map(({ id, kind, name, position, provinceId }): Site => ({ id, kind: "landmark", type: kind, name, tile: tileAt(position.x, position.y), provinceId, richness: 0, mainResource: null })),
    ...world.deposits.map(({ id, kind, tile, richness, provinceId }): Site => ({ id, kind: "deposit", type: kind, name: "", tile: tileIndex(tile), provinceId, richness, mainResource: null })),
  ];
  const sitesAt: Record<number, string[]> = {};
  for (const { id, tile } of sites) (sitesAt[tile] ??= []).push(id);
  const capital = sites.find(({ type }) => type === "capital")!;
  const towns = new Set(sites.filter(({ kind }) => kind === "settlement").map(({ tile }) => tile));
  return {
    provinces: every((tile) => world.provinces[tiles.province[tile]!]?.id ?? null),
    // Une ville se rejoint toujours, même bâtie au bord d'un gouffre.
    costs: every((tile) => (GROUND[tiles.biome[tile]!] || towns.has(tile) ? (roads[tile] ? ROAD_DAYS : (GROUND[tiles.biome[tile]!]?.[0] ?? 1)) : 0)),
    hazards: every((tile) => (roads[tile] ? 1 : (GROUND[tiles.biome[tile]!]?.[1] ?? 0))),
    roads,
    regions: world.regions.map(({ id, kind, name }) => ({ id, kind, name })),
    regionOf: Array.from(tiles.region),
    sites: Object.fromEntries(sites.map((site) => [site.id, site])),
    sitesAt,
    capitalTile: capital.tile,
    ground: { biome: tiles.biome, landform: tiles.landform, elevation: tiles.elevation, water: tiles.water, fertility: tiles.fertility, rainfall: tiles.rainfall, temperature: tiles.temperature },
    base: null,
  };
}

const towns = new WeakMap<Atlas["sites"], readonly Site[]>();
/** Tous les lieux habités. La liste se refait seulement quand la carte change. */
export function settlementsOf({ sites }: Pick<Atlas, "sites">): readonly Site[] {
  const known = towns.get(sites) ?? Object.values(sites).filter(({ kind }) => kind === "settlement");
  towns.set(sites, known);
  return known;
}

export const siteOf = ({ sites }: Atlas, id: string): Site => {
  const site = sites[id];
  if (!site) throw new Error(`Lieu inconnu : ${id}`);
  return site;
};

/** Cases à portée d'une autre, elle comprise. */
export function tilesWithin(center: number, radius: number): number[] {
  const found = new Set([center]);
  let edge = [center];
  for (let ring = 0; ring < radius; ring++) {
    const next: number[] = [];
    for (const tile of edge) forNeighbors(tile, (other) => { if (!found.has(other)) { found.add(other); next.push(other); } });
    edge = next;
  }
  return [...found];
}

/** File de priorité minimale : (coût, case). */
class Heap {
  private readonly items: (readonly [number, number])[] = [];
  get size() { return this.items.length; }
  push(cost: number, tile: number): void {
    const { items } = this;
    items.push([cost, tile]);
    for (let at = items.length - 1; at > 0;) {
      const parent = (at - 1) >> 1;
      if (items[parent]![0] <= items[at]![0]) break;
      [items[parent], items[at]] = [items[at]!, items[parent]!];
      at = parent;
    }
  }
  pop(): readonly [number, number] {
    const { items } = this;
    const top = items[0]!;
    const last = items.pop()!;
    if (items.length === 0) return top;
    items[0] = last;
    for (let at = 0;;) {
      const [left, right] = [2 * at + 1, 2 * at + 2];
      let least = at;
      if (left < items.length && items[left]![0] < items[least]![0]) least = left;
      if (right < items.length && items[right]![0] < items[least]![0]) least = right;
      if (least === at) return top;
      [items[least], items[at]] = [items[at]!, items[least]!];
      at = least;
    }
  }
}

export interface Route {
  /** Cases de la première à la dernière, départ compris. */
  tiles: readonly number[];
  /** Jours de marche cumulés à l'arrivée sur chaque case. */
  days: readonly number[];
}

/**
 * Chemin le plus court entre deux cases. `weigh` peut rendre une case plus chère, ou la fermer
 * (`Infinity`). Nul s'il n'y a pas de passage.
 */
export function findRoute({ costs }: Pick<Atlas, "costs">, from: number, to: number, weigh: (tile: number, cost: number) => number = (_, cost) => cost): Route | null {
  const best = new Map([[from, 0]]);
  const previous = new Map<number, number>();
  const heap = new Heap();
  // Une route pavée coûte 0,5 jour : la distance ne surestime jamais ce qui reste.
  const ahead = (tile: number) => hexDistance(tile, to) * ROAD_DAYS;
  heap.push(ahead(from), from);
  const done = new Set<number>();
  while (heap.size > 0) {
    const [, tile] = heap.pop();
    if (tile === to) break;
    if (done.has(tile)) continue;
    done.add(tile);
    const spent = best.get(tile)!;
    forNeighbors(tile, (other) => {
      const cost = costs[other]!;
      if (cost === 0 || done.has(other)) return;
      const total = spent + weigh(other, cost);
      if (total >= (best.get(other) ?? Infinity)) return;
      best.set(other, total);
      previous.set(other, tile);
      heap.push(total + ahead(other), other);
    });
  }
  if (!best.has(to)) return null;
  const tiles = [to];
  while (tiles[0] !== from) tiles.unshift(previous.get(tiles[0]!)!);
  let day = 0;
  return { tiles, days: tiles.map((tile, rank) => (rank === 0 ? 0 : (day += costs[tile]!))) };
}

/** Case franchissable la plus proche d'une autre. */
export function nearestGround({ costs }: Pick<Atlas, "costs">, tile: number): number | null {
  if (costs[tile]! > 0) return tile;
  return tilesWithin(tile, 6).find((other) => costs[other]! > 0) ?? null;
}

const COMPASS = ["east", "northEast", "north", "northWest", "west", "southWest", "south", "southEast"] as const;
export type Compass = (typeof COMPASS)[number];
/** Direction d'un point vu d'un autre. */
export function compassOf(from: { x: number; y: number }, to: { x: number; y: number }): Compass {
  const angle = Math.atan2(from.y - to.y, to.x - from.x);
  return COMPASS[(Math.round(angle / (Math.PI / 4)) + 8) % 8]!;
}
