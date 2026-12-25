import type { RegionKind, World } from "@/core/types";
import { BIOME } from "@/core/world/biomes";
import { DIRECTIONS, HEX_WIDTH, TILE_COUNT, hexDistance, neighborOf, tileAt, xOf, yOf } from "@/core/world/hex";
import { distanceTo } from "@/core/world/graph";
import { REGION_TINT } from "./palette";

/** Ce dont la peinture du sol a besoin : assez léger pour être envoyé à un processus parallèle. */
export interface GroundSource {
  wind: { x: number; y: number };
  biome: Uint8Array;
  elevation: Uint8Array;
  fertility: Uint8Array;
  region: Uint8Array;
  regionKinds: readonly RegionKind[];
  volcanoes: readonly number[];
  craters: readonly number[];
  oases: readonly number[];
  /** Décale les motifs : deux mondes n'ont pas les mêmes dunes. */
  offset: number;
}

export function groundSource({ seed, wind, tiles, regions, landmarks }: Pick<World, "seed" | "wind" | "tiles" | "regions" | "landmarks">): GroundSource {
  let offset = 0;
  for (const character of seed) offset = (offset * 31 + character.charCodeAt(0)) % 9973;
  const tilesOf = (kind: string) => landmarks.filter((landmark) => landmark.kind === kind).map(({ position }) => tileAt(position.x, position.y));
  return {
    wind: { x: wind.x, y: wind.y },
    biome: tiles.biome,
    elevation: tiles.elevation,
    fertility: tiles.fertility,
    region: tiles.region,
    regionKinds: regions.map(({ kind }) => kind),
    volcanoes: tilesOf("volcano"),
    craters: tilesOf("crater"),
    oases: tilesOf("oasis"),
    offset,
  };
}

/** Arête ou lit : un segment, une hauteur à chaque bout et une demi-largeur. */
export interface Spine {
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Carré de la longueur. */
  size: number;
  from: number;
  to: number;
  reach: number;
}

export interface GroundFields {
  /** Teinte de région, en trois couches. */
  tint: readonly [Float32Array, Float32Array, Float32Array];
  /** Pas jusqu'à la terre la plus proche, pour les eaux et le voile. */
  offshore: Float32Array;
  elevation: Float32Array;
  fertility: Float32Array;
  /** Arêtes qui passent sur une case ou sur ses voisines, ou `null`. */
  ridges: readonly (readonly Spine[] | null)[];
  gorges: readonly (readonly Spine[] | null)[];
  /** Volcan, cratère ou oasis à portée d'une case : rang de la case qui le porte, ou -1. */
  cones: Int16Array;
  bowls: Int16Array;
  pools: Int16Array;
}

/** Nombre stable entre 0 et 1 pour une case. */
export function hashTile(tile: number, salt: number): number {
  let value = Math.imul(tile + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
  value = Math.imul(value ^ (value >>> 12), 0x297a2d39);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
}

/** Sommet d'une case de montagne, un peu à l'écart du centre pour casser la régularité. */
export const peakOf = (tile: number) => ({
  x: xOf(tile) + (hashTile(tile, 1) - 0.5) * 30,
  y: yOf(tile) + (hashTile(tile, 2) - 0.5) * 26 - 4,
  height: 58 + hashTile(tile, 3) * 34,
});

export function prepareFields(source: GroundSource): GroundFields {
  const { biome, elevation, fertility, region, regionKinds, volcanoes, craters, oases } = source;
  const isWet = (tile: number) => biome[tile] === BIOME.sea || biome[tile] === BIOME.lake || biome[tile] === BIOME.veil;
  const smooth = (values: Float32Array, passes: number) => {
    let current = values;
    for (let pass = 0; pass < passes; pass++) {
      const previous = current;
      current = previous.map((value, tile) => {
        let total = value * 2;
        let weight = 2;
        for (let direction = 0; direction < 6; direction++) {
          const other = neighborOf(tile, direction);
          if (other === -1) continue;
          total += previous[other]!;
          weight++;
        }
        return total / weight;
      });
    }
    return current;
  };
  const tint = [0, 1, 2].map((part) => smooth(Float32Array.from(region, (index) => REGION_TINT[regionKinds[index]!][part]!), 2)) as unknown as GroundFields["tint"];

  const gather = (own: readonly Spine[][]) =>
    own.map((spines, tile) => {
      const all = [...spines];
      for (let direction = 0; direction < 6; direction++) {
        const other = neighborOf(tile, direction);
        if (other !== -1) all.push(...own[other]!);
      }
      return all.length > 0 ? all : null;
    });
  const spine = (x: number, y: number, toX: number, toY: number, from: number, to: number, reach: number): Spine => ({
    x, y, dx: toX - x, dy: toY - y, size: Math.max(1, (toX - x) ** 2 + (toY - y) ** 2), from, to, reach,
  });

  // Chaînes : chaque sommet envoie une arête vers le col qui le sépare du sommet voisin.
  const ridges = Array.from({ length: TILE_COUNT }, (_, tile): Spine[] => {
    if (biome[tile] !== BIOME.mountains) return [];
    const peak = peakOf(tile);
    const list: Spine[] = [];
    DIRECTIONS.forEach((_, direction) => {
      const other = neighborOf(tile, direction);
      if (other !== -1 && biome[other] === BIOME.mountains) {
        const next = peakOf(other);
        const saddle = Math.min(peak.height, next.height) * (0.45 + hashTile(Math.min(tile, other), 4) * 0.2);
        list.push(spine(peak.x, peak.y, (peak.x + next.x) / 2, (peak.y + next.y) / 2, peak.height, saddle, 50));
      } else if (hashTile(tile, 10 + direction) > 0.42) {
        // Un contrefort descend vers la plaine.
        const angle = (-direction * Math.PI) / 3 + (hashTile(tile, 20 + direction) - 0.5) * 0.7;
        const length = 34 + hashTile(tile, 30 + direction) * 18;
        list.push(spine(peak.x, peak.y, peak.x + Math.cos(angle) * length, peak.y + Math.sin(angle) * length, peak.height, 10, 30));
      }
    });
    if (list.length === 0) list.push(spine(peak.x, peak.y, peak.x + 1, peak.y, peak.height, peak.height, 50));
    return list;
  });

  // Gorges : le lit relie les cases du même canyon, sans raccourci entre deux méandres.
  const gorges = Array.from({ length: TILE_COUNT }, (_, tile): Spine[] => {
    if (biome[tile] !== BIOME.canyon) return [];
    const bed = (index: number) => ({ x: xOf(index) + (hashTile(index, 5) - 0.5) * 34, y: yOf(index) + (hashTile(index, 6) - 0.5) * 34 });
    const from = bed(tile);
    const list: Spine[] = [];
    for (let direction = 0; direction < 6; direction++) {
      const other = neighborOf(tile, direction);
      if (other === -1 || biome[other] !== BIOME.canyon) continue;
      const to = bed(other);
      list.push(spine(from.x, from.y, (from.x + to.x) / 2, (from.y + to.y) / 2, 1, 1, 20));
    }
    if (list.length === 0) list.push(spine(from.x - 30, from.y + 8, from.x + 30, from.y - 8, 1, 1, 16));
    return list;
  });

  const nearest = (places: readonly number[], reach: number) => {
    const found = new Int16Array(TILE_COUNT).fill(-1);
    for (const place of places) for (let tile = 0; tile < TILE_COUNT; tile++) if (hexDistance(tile, place) <= reach) found[tile] = place;
    return found;
  };
  return {
    tint,
    offshore: Float32Array.from(distanceTo((tile) => !isWet(tile)), (steps) => Math.min(6, steps)),
    elevation: smooth(Float32Array.from(elevation, (value) => value / 100), 1),
    fertility: smooth(Float32Array.from(fertility, (value) => value / 100), 1),
    ridges: gather(ridges),
    gorges: gather(gorges),
    cones: nearest(volcanoes, 1),
    bowls: nearest(craters, 1),
    pools: nearest(oases, 1),
  };
}

export const HALF_WIDTH = HEX_WIDTH / 2;
