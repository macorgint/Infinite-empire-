import { CELLS, COLUMNS, ROWS, cellDistance, columnOf, components, rowOf } from "./grid";
import { clamp01, length } from "./math";
import { createNoise, fractal } from "./noise";
import type { RegionMap } from "./regions";
import { randomFor } from "./seed";
import type { Relief } from "./terrain";
import { TERRAIN } from "./terrainTypes";
import type { Hydrology } from "./water";

export interface Climate {
  temperature: Float32Array;
  fertility: Float32Array;
  terrain: Uint8Array;
}

const MIN_PATCH = 6;
/** Même un très bon sol reste désert en dessous de cette humidité. */
const FERTILE_WATER = 0.35;

/** Température et fertilité, puis type de terrain de chaque cellule. */
export function generateClimate(
  seed: string,
  regions: RegionMap,
  relief: Relief,
  hydrology: Hydrology,
): Climate {
  const random = randomFor(seed, "climate");
  const weather = createNoise(random);
  const soils = createNoise(random);
  const { profile, veil } = regions;
  // Le côté brûlé du monde change d'une partie à l'autre.
  const sunX = random.range(-1, 1);
  const sunY = random.range(-1, 1);
  const sun = Math.max(0.3, length(sunX, sunY));

  const temperature = new Float32Array(CELLS);
  const fertility = new Float32Array(CELLS);
  const terrain = new Uint8Array(CELLS);
  for (let cell = 0; cell < CELLS; cell++) {
    const x = columnOf(cell);
    const y = rowOf(cell);
    const exposure = ((x / COLUMNS - 0.5) * sunX + (y / ROWS - 0.5) * sunY) / sun;
    const heat = clamp01(
      0.6 +
        exposure * 0.3 +
        profile.heat[cell]! +
        fractal(weather, x / 60, y / 60, 2) * 0.16 -
        (relief.elevation[cell]! - 0.4) * 0.5 -
        hydrology.water[cell]! * 0.12,
    );
    temperature[cell] = heat;

    const stony = Math.max(relief.range[cell]!, relief.canyon[cell]!, relief.volcanic[cell]! * 0.8);
    fertility[cell] = clamp01(
      hydrology.water[cell]! *
        (profile.soil[cell]! + fractal(soils, x / 18, y / 18, 3) * 0.9) *
        (1 - clamp01(stony * 1.2)) *
        (1 - Math.max(0, heat - 0.6) * 0.7) *
        1.1,
    );
    terrain[cell] = veil[cell] ? TERRAIN.veil : classify(cell, relief, hydrology, fertility[cell]!);
  }

  for (const { cell: center, radius } of hydrology.oases) {
    for (let cell = 0; cell < CELLS; cell++) {
      if (veil[cell] || cellDistance(cell, center) > radius) continue;
      terrain[cell] = TERRAIN.oasis;
      fertility[cell] = Math.max(fertility[cell]!, 0.72);
    }
  }
  removeSpecks(terrain, hydrology.water);
  return { temperature, fertility, terrain };
}

function classify(cell: number, relief: Relief, { lake, aquifer, water }: Hydrology, fertility: number): number {
  if (lake[cell] !== -1) return TERRAIN.lake;
  if (relief.range[cell]! > 0.4) return TERRAIN.mountains;
  if (relief.volcanic[cell]! > 0.55) return TERRAIN.volcanic;
  if (relief.canyon[cell]! > 0.5) return TERRAIN.canyon;
  if (fertility > 0.42 && water[cell]! > FERTILE_WATER) return TERRAIN.fertile;
  if (relief.mesa[cell]! > 0.24) return TERRAIN.plateau;
  if (aquifer[cell]! > 0.5) return TERRAIN.aquifer;
  if (relief.dunes[cell]! > 0.56) return TERRAIN.dunes;
  if (relief.dunes[cell]! > 0.2) return TERRAIN.goldenSand;
  return TERRAIN.rockyDesert;
}

/** Fond les taches minuscules dans le terrain qui les entoure. */
function removeSpecks(terrain: Uint8Array, water: Float32Array): void {
  const kept = new Set<number>([TERRAIN.veil, TERRAIN.lake, TERRAIN.oasis]);
  for (let type = 0; type < Object.keys(TERRAIN).length; type++) {
    if (kept.has(type)) continue;
    for (const patch of components((cell) => terrain[cell] === type)) {
      if (patch.length >= MIN_PATCH) continue;
      const cell = patch[0]!;
      const around = [cell - 1, cell - COLUMNS].map((other) => terrain[other] ?? TERRAIN.veil);
      const isWet = patch.every((member) => water[member]! > FERTILE_WATER);
      const replacement = around.find(
        (other) => !kept.has(other) && other !== type && (other !== TERRAIN.fertile || isWet),
      );
      if (replacement !== undefined) patch.forEach((member) => (terrain[member] = replacement));
    }
  }
}
