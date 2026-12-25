import { blur, components, distanceTo, forEachTile, growFrom, pathTo, pickSpaced, spread } from "./graph";
import { TILE_COUNT, forNeighbors, hexDistance, neighborOf } from "./hex";
import { clamp01, smoothstep } from "./math";
import { createNoise, fractal, ridged, type Noise } from "./noise";
import type { Random } from "./random";
import { fineX, fineY, type RegionMap } from "./regions";
import { randomFor } from "./seed";

export interface Relief {
  /** De 0 à 1. */
  elevation: Float32Array;
  /** 1 sur une chaîne de montagnes, moins sur ses contreforts. */
  range: Float32Array;
  mesa: Uint8Array;
  volcanic: Float32Array;
  dunes: Float32Array;
  /** Gorges, d'une extrémité à l'autre. */
  canyons: readonly number[][];
  canyon: Uint8Array;
  /** Cuvettes fermées, vestiges de mers disparues. */
  basins: readonly number[][];
  basin: Uint8Array;
  volcanoes: readonly number[];
}

/** Altitude, chaînes, plateaux, gorges, cuvettes et volcans, à partir du caractère des régions. */
export function generateRelief(seed: string, regions: RegionMap): Relief {
  const { profile, uplift, land, sea } = regions;
  const random = randomFor(seed, "terrain");
  const [hills, crests, steps, cracks, dark, sand] = Array.from({ length: 6 }, () => createNoise(random)) as [Noise, Noise, Noise, Noise, Noise, Noise];
  const isLand = (tile: number) => land[tile] === 1;
  const inland = distanceTo((tile) => !isLand(tile));

  const range = new Float32Array(TILE_COUNT);
  const crest = new Float32Array(TILE_COUNT);
  forEachTile((tile) => {
    crest[tile] = ridged(crests, fineX(tile) / 26, fineY(tile) / 26, 2);
    if (isLand(tile) && inland[tile]! > 1) range[tile] = clamp01(uplift[tile]! * (0.68 + 0.5 * crest[tile]!));
  });
  gatherRanges(range);
  openPasses(range, random);

  const volcanoes = placeVolcanoes(regions, range, inland, random);
  const nearVolcano = distanceTo((tile) => volcanoes.includes(tile));
  const open = (tile: number) => isLand(tile) && range[tile]! < 0.4 && nearVolcano[tile]! > 1;

  const mesa = new Uint8Array(TILE_COUNT);
  forEachTile((tile) => {
    const step = fractal(steps, fineX(tile) / 34, fineY(tile) / 34, 2);
    if (open(tile) && profile.mesa[tile]! * (step + 0.62) > 0.4) mesa[tile] = 1;
  });
  for (const group of components((tile) => mesa[tile] === 1)) if (group.length < 3) for (const tile of group) mesa[tile] = 0;

  const canyons = carveCanyons(regions, open, inland, cracks, random);
  const canyon = new Uint8Array(TILE_COUNT);
  for (const tile of canyons.flat()) canyon[tile] = 1;
  const basins = sinkBasins(regions, (tile) => open(tile) && !canyon[tile] && !mesa[tile] && inland[tile]! > 3, random);
  const basin = new Uint8Array(TILE_COUNT);
  for (const tile of basins.flat()) basin[tile] = 1;

  const volcanic = new Float32Array(TILE_COUNT);
  const dunes = new Float32Array(TILE_COUNT);
  const height = new Float32Array(TILE_COUNT);
  forEachTile((tile) => {
    const x = fineX(tile);
    const y = fineY(tile);
    volcanic[tile] = clamp01(Math.max(profile.volcanic[tile]! + fractal(dark, x / 28, y / 28, 2) * 0.55, 1.2 - nearVolcano[tile]! * 0.3));
    dunes[tile] = clamp01(profile.dunes[tile]! * (0.62 + fractal(sand, x / 40, y / 40, 2) * 1.1));
    // Les terres descendent vers la côte et montent vers les chaînes.
    const coast = 0.55 + 0.45 * smoothstep(0, 5, inland[tile]!);
    height[tile] = (profile.base[tile]! + profile.roughness[tile]! * fractal(hills, x / 36, y / 36, 3) * 1.6) * coast;
  });
  const foothills = blur(range, 2);
  const smooth = blur(height, 1);
  const elevation = Float32Array.from(smooth, (value, tile) => {
    if (sea[tile]) return 0.02;
    if (land[tile] === 2) return 0.12;
    if (!isLand(tile)) return 0.3;
    if (basin[tile]) return Math.max(0.06, value - 0.2);
    const level = value + foothills[tile]! * 0.24 + (range[tile]! > 0.4 ? 0.18 + 0.2 * crest[tile]! * range[tile]! : 0);
    const cone = nearVolcano[tile] === 0 ? 0.34 : nearVolcano[tile] === 1 ? 0.1 : 0;
    return Math.max(0.08, clamp01(level + mesa[tile]! * 0.17 - canyon[tile]! * 0.2 + cone));
  });
  return { elevation, range, mesa, volcanic, dunes, canyons, canyon, basins, basin, volcanoes };
}

/** Une montagne isolée n'est pas une chaîne : elle retombe en collines, et les trous des chaînes se referment. */
function gatherRanges(range: Float32Array): void {
  const peaks = (tile: number) => {
    let count = 0;
    forNeighbors(tile, (neighbor) => {
      if (range[neighbor]! > 0.4) count++;
    });
    return count;
  };
  const holes = Array.from(range.keys()).filter((tile) => range[tile]! <= 0.4 && peaks(tile) >= 4);
  for (const tile of holes) range[tile] = 0.55;
  for (const group of components((tile) => range[tile]! > 0.4)) if (group.length < 4) for (const tile of group) range[tile] = 0.3;
}

/** Un col par tronçon de chaîne : le seul endroit où une armée passe sans grimper. */
function openPasses(range: Float32Array, random: Random): void {
  const isHigh = (tile: number) => tile !== -1 && range[tile]! > 0.4;
  for (const group of components(isHigh)) {
    const narrow = group.filter((tile) => {
      const walls = [0, 1, 2, 3, 4, 5].map((direction) => isHigh(neighborOf(tile, direction)));
      return walls.filter((wall, direction) => wall && !walls[(direction + 5) % 6]).length >= 2;
    });
    const scores = new Map(narrow.map((tile) => [tile, random.next()]));
    for (const tile of pickSpaced(narrow, (other) => scores.get(other)!, 5, Math.floor(group.length / 6))) range[tile] = 0.3;
  }
}

function placeVolcanoes({ kinds, region, land }: RegionMap, range: Float32Array, inland: Uint8Array, random: Random): number[] {
  return kinds.flatMap((kind, index) => {
    if (kind !== "obsidian") return [];
    const candidates = Array.from(land.keys()).filter((tile) => region[tile] === index && land[tile] === 1 && range[tile]! < 0.3 && inland[tile]! > 2);
    const scores = new Map(candidates.map((tile) => [tile, random.next()]));
    return pickSpaced(candidates, (tile) => scores.get(tile)!, 3, random.int(2, 3));
  });
}

/** Une gorge relie deux points du même pays en suivant les failles : elle serpente sans jamais se croiser. */
function carveCanyons(
  { kinds, region, land }: RegionMap,
  open: (tile: number) => boolean,
  inland: Uint8Array,
  cracks: Noise,
  random: Random,
): number[][] {
  const canyons: number[][] = [];
  const taken = new Set<number>();
  kinds.forEach((kind, index) => {
    const wanted = kind === "shattered" ? random.int(2, 3) : kind === "highlands" && random.chance(0.5) ? 1 : 0;
    const floor = Array.from(land.keys()).filter((tile) => region[tile] === index && open(tile) && inland[tile]! > 1);
    for (let count = 0; count < wanted && floor.length > 0; count++) {
      const start = random.pick(floor);
      const size = kind === "shattered" ? random.int(6, 10) : random.int(4, 6);
      const ends = floor.filter((tile) => hexDistance(tile, start) === size);
      if (ends.length === 0) continue;
      const step = (_: number, to: number) => (!open(to) || taken.has(to) ? Infinity : 0.35 + Math.abs(cracks(fineX(to) / 15, fineY(to) / 15)) * 4);
      const end = random.pick(ends);
      const path = pathTo(end, spread([start], step, { stopAt: end }).parent);
      if (path.length < 4) continue;
      canyons.push(path);
      for (const tile of path) {
        taken.add(tile);
        forNeighbors(tile, (neighbor) => taken.add(neighbor));
      }
    }
  });
  return canyons;
}

function sinkBasins({ kinds, region, land }: RegionMap, open: (tile: number) => boolean, random: Random): number[][] {
  const dry = new Set(["golden", "wastes", "highlands"]);
  const candidates = Array.from(land.keys()).filter((tile) => dry.has(kinds[region[tile]!]!) && open(tile));
  const scores = new Map(candidates.map((tile) => [tile, random.next()]));
  return pickSpaced(candidates, (tile) => scores.get(tile)!, 12, random.int(2, 4))
    .map((center) => growFrom(center, random.int(4, 8), (tile) => (open(tile) ? hexDistance(tile, center) + (scores.get(tile) ?? 1) : Infinity)))
    .filter((group) => group.length >= 4);
}
