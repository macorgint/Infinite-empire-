import { BIOME, LANDFORM, isOutside, isWater } from "./biomes";
import { distanceTo, forEachTile, growFrom, pickSpaced } from "./graph";
import { TILE_COUNT, forNeighbors, hexDistance } from "./hex";
import { clamp01, length } from "./math";
import { createNoise, fractal } from "./noise";
import { fineX, fineY, type RegionMap } from "./regions";
import { randomFor } from "./seed";
import type { Relief } from "./terrain";
import type { Hydrology } from "./water";

export interface Climate {
  temperature: Float32Array;
  fertility: Float32Array;
  /** Index dans `BIOMES`. */
  biome: Uint8Array;
}

/** Même un très bon sol reste désert en dessous de cette humidité. */
const FERTILE_WATER = 0.35;

/** Température et fertilité, puis milieu de chaque case. */
export function generateClimate(seed: string, regions: RegionMap, relief: Relief, hydrology: Hydrology): Climate {
  const random = randomFor(seed, "climate");
  const weather = createNoise(random);
  const soils = createNoise(random);
  const { profile, land, sea } = regions;
  // Le côté brûlé du monde change d'une partie à l'autre.
  const sunX = random.range(-1, 1);
  const sunY = random.range(-1, 1);
  const sun = Math.max(0.3, length(sunX, sunY));

  const temperature = new Float32Array(TILE_COUNT);
  const fertility = new Float32Array(TILE_COUNT);
  const biome = new Uint8Array(TILE_COUNT);
  const toSea = distanceTo((tile) => sea[tile] === 1);
  forEachTile((tile) => {
    const x = fineX(tile);
    const y = fineY(tile);
    const exposure = ((x / 384 - 0.5) * sunX + (y / 288 - 0.5) * sunY) / sun;
    temperature[tile] = clamp01(
      0.6 +
        exposure * 0.3 +
        profile.heat[tile]! +
        fractal(weather, x / 60, y / 60, 2) * 0.16 -
        (relief.elevation[tile]! - 0.4) * 0.5 -
        hydrology.water[tile]! * 0.12 -
        (toSea[tile]! <= 2 ? 0.06 : 0),
    );
    if (land[tile] === 0) {
      biome[tile] = sea[tile] ? BIOME.sea : BIOME.veil;
      return;
    }
    if (land[tile] === 2) {
      biome[tile] = BIOME.rocky;
      return;
    }
    const stony = Math.max(relief.range[tile]!, relief.canyon[tile]!, relief.volcanic[tile]! * 0.8, relief.basin[tile]! * 0.5);
    fertility[tile] = clamp01(
      hydrology.water[tile]! *
        (profile.soil[tile]! + fractal(soils, x / 26, y / 26, 2) * 0.9) *
        (1 - clamp01(stony * 1.2)) *
        (1 - Math.max(0, temperature[tile]! - 0.6) * 0.7) *
        1.1,
    );
    biome[tile] = classify(tile, relief, hydrology, fertility[tile]!, toSea[tile]!);
  });
  for (const tile of hydrology.oases) {
    biome[tile] = BIOME.oasis;
    fertility[tile] = Math.max(fertility[tile]!, 0.72);
  }

  const kept = new Set<number>([...relief.volcanoes, ...hydrology.oases]);
  absorbSpecks(biome, (tile) => kept.has(tile));
  spreadRareGround(regions, relief, hydrology, { temperature, fertility, biome }, random);
  return { temperature, fertility, biome };
}

function classify(tile: number, relief: Relief, { lake, aquifer, water, rainfall }: Hydrology, fertility: number, toSea: number): number {
  if (lake[tile] !== -1) return BIOME.lake;
  if (relief.range[tile]! > 0.4) return BIOME.mountains;
  if (relief.canyon[tile]) return BIOME.canyon;
  if (relief.basin[tile]) return BIOME.basin;
  if (relief.volcanic[tile]! > 0.68) return BIOME.volcanic;
  if (fertility > 0.4 && water[tile]! > FERTILE_WATER) return BIOME.fertile;
  if (relief.mesa[tile]) return BIOME.highlands;
  if (toSea === 1) return BIOME.coast;
  if (aquifer[tile]! > 0.42 || rainfall[tile]! > 0.46 || fertility > 0.26) return BIOME.steppe;
  if (relief.dunes[tile]! > 0.56) return BIOME.dunes;
  if (relief.dunes[tile]! > 0.2) return BIOME.deepDesert;
  return BIOME.rocky;
}

/** Milieux qui se fondent les uns dans les autres : une case seule y prend celui de ses voisines. */
export const OPEN_GROUND: ReadonlySet<number> = new Set([
  BIOME.deepDesert, BIOME.dunes, BIOME.rocky, BIOME.highlands, BIOME.volcanic, BIOME.fertile, BIOME.steppe, BIOME.coast,
]);

export function absorbSpecks(biome: Uint8Array, isKept: (tile: number) => boolean): void {
  for (let pass = 0; pass < 2; pass++) {
    const before = biome.slice();
    forEachTile((tile) => {
      const own = before[tile]!;
      if (!OPEN_GROUND.has(own) || own === BIOME.coast || isKept(tile)) return;
      const counts = new Map<number, number>();
      let same = 0;
      forNeighbors(tile, (neighbor) => {
        const other = before[neighbor]!;
        if (other === own) same++;
        else if (OPEN_GROUND.has(other) && other !== BIOME.coast) counts.set(other, (counts.get(other) ?? 0) + 1);
      });
      if (same > 0) return;
      const [best] = [...counts].sort(([a, x], [b, y]) => y - x || a - b);
      if (best) biome[tile] = best[0];
    });
  }
}

/** Salines dans les creux brûlés, et champs de cristal sur les terres mortes : rares, mais d'un seul tenant. */
function spreadRareGround(
  { kinds, region, land }: RegionMap,
  relief: Relief,
  { toLake, aquifer }: Hydrology,
  { temperature, fertility, biome }: Climate,
  random: ReturnType<typeof randomFor>,
): void {
  const chance = Float32Array.from({ length: TILE_COUNT }, () => random.next());
  const isDry = (tile: number) => land[tile] === 1 && [BIOME.deepDesert, BIOME.rocky, BIOME.dunes].includes(biome[tile]! as never);
  const grow = (type: number, centers: readonly number[], least: number, most: number) => {
    for (const center of centers) {
      const tiles = growFrom(center, random.int(least, most), (tile) => (isDry(tile) ? hexDistance(tile, center) + chance[tile]! : Infinity));
      if (tiles.length < 2) continue;
      for (const tile of tiles) {
        biome[tile] = type;
        fertility[tile]! *= 0.25;
        if (type === BIOME.salt) relief.elevation[tile]! *= 0.82;
      }
    }
  };
  const dry = Array.from(land.keys()).filter(isDry);
  grow(BIOME.salt, pickSpaced(dry, (tile) => (1 - relief.elevation[tile]!) + temperature[tile]! * 0.6 + (toLake[tile]! <= 3 ? 0.5 : 0) + chance[tile]! * 0.4 - (relief.dunes[tile]! > 0.6 ? 0.4 : 0), 11, random.int(3, 4)), 3, 6);
  const dead = new Set(["wastes", "shattered", "obsidian"]);
  grow(BIOME.crystal, pickSpaced(dry.filter(isDry), (tile) => (dead.has(kinds[region[tile]!]!) ? 0.6 : 0) + aquifer[tile]! + chance[tile]! * 0.5, 14, random.int(2, 3)), 3, 6);
}

/** Forme du relief d'une case, d'après son milieu et la hauteur de ses voisines. */
export function landformAt(tile: number, biome: Uint8Array, elevation: ArrayLike<number>, scale = 1): number {
  const own = biome[tile]!;
  if (isWater(own) || own === BIOME.veil) return LANDFORM.water;
  if (own === BIOME.mountains) return LANDFORM.mountains;
  if (own === BIOME.canyon) return LANDFORM.canyon;
  if (own === BIOME.basin || own === BIOME.salt) return LANDFORM.basin;
  if (own === BIOME.highlands) return LANDFORM.plateau;
  let total = 0;
  let count = 0;
  let isShore = false;
  let isFoothill = false;
  forNeighbors(tile, (neighbor) => {
    if (biome[neighbor] === BIOME.sea) isShore = true;
    if (biome[neighbor] === BIOME.mountains) isFoothill = true;
    if (isOutside(biome[neighbor]!)) return;
    total += elevation[neighbor]!;
    count++;
  });
  if (isShore) return LANDFORM.shore;
  const drop = count === 0 ? 0 : (total / count - elevation[tile]!) / scale;
  if (drop > 0.035 && (own === BIOME.fertile || own === BIOME.steppe || own === BIOME.oasis)) return LANDFORM.valley;
  return isFoothill || own === BIOME.volcanic || elevation[tile]! / scale > 0.55 ? LANDFORM.hills : LANDFORM.plain;
}
