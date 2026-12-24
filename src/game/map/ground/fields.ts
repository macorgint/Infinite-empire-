import type { RegionKind, TerrainType, World } from "@/core/types";
import { TERRAIN, TERRAIN_TYPES } from "@/core/world/terrainTypes";
import { REGION_TINT } from "./palette";

/** Terrains qui ont leur propre peinture. Le lac et le voile recouvrent les autres. */
export const BIOMES = ["sand", "dunes", "rocky", "plateau", "mountains", "canyon", "lush", "scrub", "volcanic", "ruins"] as const;
export const BIOME_COUNT = BIOMES.length;

const BIOME_OF: Record<Exclude<TerrainType, "veil" | "lake">, (typeof BIOMES)[number]> = {
  goldenSand: "sand",
  dunes: "dunes",
  rockyDesert: "rocky",
  plateau: "plateau",
  mountains: "mountains",
  canyon: "canyon",
  fertile: "lush",
  oasis: "lush",
  aquifer: "scrub",
  volcanic: "volcanic",
  ruins: "ruins",
};

/** Canaux interpolés entre les cellules ; les premiers sont les poids des biomes. */
export const LAKE = BIOME_COUNT;
export const VEIL = BIOME_COUNT + 1;
export const FERTILITY = BIOME_COUNT + 2;
export const SLOPE_X = BIOME_COUNT + 3;
export const SLOPE_Y = BIOME_COUNT + 4;
export const FOOTHILLS = BIOME_COUNT + 5;
export const TINT = BIOME_COUNT + 6;
export const CHANNEL_COUNT = BIOME_COUNT + 9;

/** Ce dont la peinture du sol a besoin : assez léger pour être envoyé à un processus parallèle. */
export interface GroundSource {
  columns: number;
  rows: number;
  cellSize: number;
  wind: { x: number; y: number };
  terrain: Uint8Array;
  elevation: Uint16Array;
  fertility: Uint8Array;
  region: Uint8Array;
  regionKinds: readonly RegionKind[];
  volcanoes: readonly { x: number; y: number; radius: number }[];
  /** Décale les motifs : deux mondes n'ont pas les mêmes dunes. */
  offset: number;
}

export function groundSource({ seed, columns, rows, cellSize, wind, layers, regions, landmarks }: World): GroundSource {
  let offset = 0;
  for (const character of seed) offset = (offset * 31 + character.charCodeAt(0)) % 9973;
  return {
    columns,
    rows,
    cellSize,
    wind: { x: wind.x, y: wind.y },
    terrain: layers.terrain,
    elevation: layers.elevation,
    fertility: layers.fertility,
    region: layers.region,
    regionKinds: regions.map(({ kind }) => kind),
    volcanoes: landmarks
      .filter(({ kind }) => kind === "volcano")
      .map(({ position, radius }) => ({ x: position.x, y: position.y, radius })),
    offset,
  };
}

/** Une valeur par cellule et par canal, adoucie pour que les terrains se fondent les uns dans les autres. */
export function prepareFields(source: GroundSource): Float32Array {
  const { columns, rows, terrain, elevation, fertility, region, regionKinds } = source;
  const count = columns * rows;
  const fields = new Float32Array(count * CHANNEL_COUNT);
  const store = (channel: number, values: Float32Array) => {
    for (let cell = 0; cell < count; cell++) fields[cell * CHANNEL_COUNT + channel] = values[cell]!;
  };
  const mask = (includes: (type: number) => boolean) => Float32Array.from(terrain, (type) => (includes(type) ? 1 : 0));

  BIOMES.forEach((biome, channel) => {
    const types = TERRAIN_TYPES.flatMap((type, index) =>
      type !== "veil" && type !== "lake" && BIOME_OF[type] === biome ? [index] : [],
    );
    store(channel, blur(mask((type) => types.includes(type)), columns, rows, 4));
  });
  store(LAKE, blur(mask((type) => type === TERRAIN.lake), columns, rows, 2));
  store(VEIL, blur(mask((type) => type === TERRAIN.veil), columns, rows, 3));
  store(FERTILITY, blur(Float32Array.from(fertility, (value) => value / 255), columns, rows, 3));
  store(FOOTHILLS, blur(mask((type) => type === TERRAIN.mountains), columns, rows, 14));

  const heights = blur(Float32Array.from(elevation, (value) => value / 65535), columns, rows, 3);
  const slope = (dx: number, dy: number) =>
    Float32Array.from(heights, (_, cell) => {
      const column = cell % columns;
      const row = (cell - column) / columns;
      const at = (x: number, y: number) =>
        heights[Math.min(rows - 1, Math.max(0, y)) * columns + Math.min(columns - 1, Math.max(0, x))]!;
      return at(column + dx, row + dy) - at(column - dx, row - dy);
    });
  store(SLOPE_X, slope(1, 0));
  store(SLOPE_Y, slope(0, 1));

  for (let part = 0; part < 3; part++) {
    store(TINT + part, blur(Float32Array.from(region, (index) => REGION_TINT[regionKinds[index]!][part]!), columns, rows, 24));
  }
  return fields;
}

/** Flou binomial répété ; `passes` en règle l'étendue. */
function blur(values: Float32Array, columns: number, rows: number, passes: number): Float32Array {
  let current = values;
  let next: Float32Array = new Float32Array(values.length);
  for (let pass = 0; pass < passes; pass++) {
    for (const [stride, length, lines, jump] of [[1, columns, rows, columns], [columns, rows, columns, 1]] as const) {
      for (let line = 0; line < lines; line++) {
        const start = line * jump;
        for (let index = 0; index < length; index++) {
          const cell = start + index * stride;
          const before = index === 0 ? cell : cell - stride;
          const after = index === length - 1 ? cell : cell + stride;
          next[cell] = current[before]! * 0.25 + current[cell]! * 0.5 + current[after]! * 0.25;
        }
      }
      [current, next] = [next, current === values ? new Float32Array(values.length) : current];
    }
  }
  return current;
}
