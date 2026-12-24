import type { RegionKind, TerrainType, World } from "@/core/types";
import { TERRAIN, TERRAIN_TYPES } from "@/core/world";
import { clamp01, smoothstep } from "./geometry";
import { fractalNoise, valueNoise } from "./noise";

type Color = readonly [number, number, number];

export const GROUND_COLORS: Record<TerrainType, Color> = {
  veil: [38, 38, 66],
  goldenSand: [221, 172, 95],
  dunes: [232, 186, 106],
  rockyDesert: [194, 142, 93],
  plateau: [199, 125, 74],
  mountains: [116, 78, 62],
  canyon: [124, 60, 44],
  fertile: [122, 137, 84],
  oasis: [66, 132, 98],
  lake: [58, 170, 168],
  aquifer: [172, 153, 102],
  volcanic: [64, 55, 63],
  ruins: [208, 180, 130],
};

/** Légère dominante de chaque région, pour qu'un même désert n'ait pas partout la même teinte. */
const TINT: Record<RegionKind, Color> = {
  golden: [8, 3, -6],
  highlands: [4, -4, -4],
  azure: [-3, 3, 8],
  obsidian: [-10, -10, -2],
  shattered: [10, -6, -8],
  verdant: [-4, 6, 2],
  wastes: [-14, -8, 6],
};

const WATER: Record<"deep" | "middle" | "shallow" | "salt", Color> = {
  deep: [14, 98, 122],
  middle: [34, 164, 166],
  shallow: [120, 230, 212],
  salt: [240, 228, 200],
};
const STORM: Record<"dark" | "light", Color> = { dark: [22, 26, 52], light: [86, 74, 98] };

/** Canaux interpolés entre les cellules. */
const CHANNELS = 11;
const [R, G, B, SHADE, LAKE, VEIL, DUNE, STONE, STRATA, HEIGHT, LUSH] = Array.from(
  { length: CHANNELS },
  (_, index) => index,
) as [number, number, number, number, number, number, number, number, number, number, number];

export interface GroundArea {
  x: number;
  y: number;
  /** Unités du monde par pixel, sur chaque axe. */
  step: number;
  width: number;
  height: number;
}

/** Peint le sol : couleurs fondues entre terrains, relief éclairé, dunes, strates, lacs et voile. */
export class GroundPainter {
  private readonly cells: Float32Array;

  constructor(private readonly world: World) {
    this.cells = prepareCells(world);
  }

  /** Avance ligne par ligne : l'appelant peut étaler le travail sur plusieurs images. */
  *paint({ x: left, y: top, step, width, height }: GroundArea, image: ImageData): Generator<void> {
    const { columns, rows, cellSize, wind } = this.world;
    const { cells } = this;
    // Une marge d'un pixel donne la pente au bord : les tuiles voisines se raccordent.
    const stride = width + 2;
    const relief = new Float32Array(stride * (height + 2));
    const color = new Float32Array(stride * (height + 2) * 3);
    const macro = new Float32Array(stride * (height + 2));
    const sample = new Float32Array(CHANNELS);
    const fine = step < 4;

    for (let row = 0; row < height + 2; row++) {
      for (let column = 0; column < stride; column++) {
        const x = left + (column - 0.5) * step;
        const y = top + (row - 0.5) * step;
        const index = row * stride + column;

        // Un décalage irrégulier efface la grille des cellules.
        const shiftX = (valueNoise(x / 47, y / 47, 11) - 0.5) * 30 + (valueNoise(x / 13, y / 13, 12) - 0.5) * 9;
        const shiftY = (valueNoise(x / 47, y / 47, 21) - 0.5) * 30 + (valueNoise(x / 13, y / 13, 22) - 0.5) * 9;
        const fx = Math.min(columns - 1.001, Math.max(0, (x + shiftX) / cellSize - 0.5));
        const fy = Math.min(rows - 1.001, Math.max(0, (y + shiftY) / cellSize - 0.5));
        const cx = Math.floor(fx);
        const cy = Math.floor(fy);
        const tx = fx - cx;
        const ty = fy - cy;
        const a = (cy * columns + cx) * CHANNELS;
        const c = a + columns * CHANNELS;
        const wa = (1 - tx) * (1 - ty);
        const wb = tx * (1 - ty);
        const wc = (1 - tx) * ty;
        const wd = tx * ty;
        for (let channel = 0; channel < CHANNELS; channel++) {
          sample[channel] =
            cells[a + channel]! * wa +
            cells[a + CHANNELS + channel]! * wb +
            cells[c + channel]! * wc +
            cells[c + CHANNELS + channel]! * wd;
        }

        const broad = fractalNoise(x / 270, y / 270, 3, 2) - 0.5;
        const rough = fractalNoise(x / 34, y / 34, 31, fine ? 4 : 2) - 0.5;
        const lake = sample[LAKE]!;
        const veil = sample[VEIL]!;
        const dry = clamp01(1 - lake * 2) * (1 - veil);
        let light = 1 + broad * 0.26;
        let height2 = rough * (10 + sample[STONE]! * 46);

        const dune = sample[DUNE]! * dry;
        if (dune > 0.02) {
          const along = x * wind.x + y * wind.y;
          const across = y * wind.x - x * wind.y;
          const bend = valueNoise(across / 210, along / 330, 41) * 3.4 + valueNoise(x / 74, y / 74, 42) * 0.8;
          const phase = along / 104 + bend;
          const t = phase - Math.floor(phase);
          // Pente douce au vent, versant abrupt sous le vent.
          const crest = t < 0.74 ? t / 0.74 : (1 - t) / 0.26;
          const strength = dune * smoothstep(0.25, 0.7, valueNoise(across / 150, along / 90, 43) * 0.6 + dune * 0.6);
          height2 += crest * crest * 27 * strength;
          light += (crest - 0.4) * 0.16 * strength;
          if (fine) height2 += Math.sin(along / 5.5 + bend * 9) * 0.32 * dune;
        }
        const strata = sample[STRATA]! * dry;
        if (strata > 0.05) {
          const level = sample[HEIGHT]! * 46 + rough * 1.6;
          const band = level - Math.floor(level);
          light += (smoothstep(0, 0.2, band) - smoothstep(0.5, 0.95, band)) * 0.17 * strata - 0.05 * strata;
        }

        let red = sample[R]! * light;
        let green = sample[G]! * light;
        let blue = sample[B]! * light;
        const lush = sample[LUSH]! * dry;
        if (lush > 0.05) {
          const patch = smoothstep(0.38, 0.7, valueNoise(x / 58, y / 58, 51)) * lush;
          const bare = smoothstep(0.52, 0.22, valueNoise(x / 88, y / 88, 52)) * lush;
          red += 44 * bare - 34 * patch;
          green += 14 * bare - 8 * patch;
          blue += 4 * bare;
        }

        if (lake > 0.28) {
          const shore = smoothstep(0.28, 0.46, lake) * 0.75;
          red += (WATER.salt[0] - red) * shore;
          green += (WATER.salt[1] - green) * shore;
          blue += (WATER.salt[2] - blue) * shore;
          const wet = smoothstep(0.47, 0.53, lake);
          if (wet > 0) {
            const depth = clamp01((lake - 0.5) * 2 + broad * 0.5);
            const mid = smoothstep(0.05, 0.4, depth);
            const deep = smoothstep(0.55, 1.05, depth);
            const water = [0, 1, 2].map((channel) => {
              const shallow = WATER.shallow[channel]! + (WATER.middle[channel]! - WATER.shallow[channel]!) * mid;
              return shallow + (WATER.deep[channel]! - shallow) * deep;
            });
            red += (water[0]! - red) * wet;
            green += (water[1]! - green) * wet;
            blue += (water[2]! - blue) * wet;
            height2 *= 1 - wet * 0.93;
          }
        }
        if (veil > 0.02) {
          const swirl = fractalNoise(x / 210 + rough * 0.5, y / 95 + valueNoise(x / 160, y / 160, 61) * 2.4, 62, 3);
          const cover = smoothstep(0.12, 0.85, veil + (swirl - 0.5) * 0.5);
          const glow = smoothstep(0.42, 0.78, swirl);
          red += (STORM.dark[0] + (STORM.light[0] - STORM.dark[0]) * glow - red) * cover;
          green += (STORM.dark[1] + (STORM.light[1] - STORM.dark[1]) * glow - green) * cover;
          blue += (STORM.dark[2] + (STORM.light[2] - STORM.dark[2]) * glow - blue) * cover;
          height2 *= 1 - cover * 0.8;
        }

        color[index * 3] = red;
        color[index * 3 + 1] = green;
        color[index * 3 + 2] = blue;
        relief[index] = height2;
        macro[index] = sample[SHADE]! * dry;
      }
      if (row % 8 === 7) yield;
    }

    // La lumière vient du nord-ouest.
    const slopeScale = 5.4 / step;
    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        const index = (row + 1) * stride + column + 1;
        const slope = (relief[index + stride + 1]! - relief[index - stride - 1]!) * slopeScale;
        const light = Math.max(-46, Math.min(38, slope)) + macro[index]!;
        const target = (row * width + column) * 4;
        image.data[target] = color[index * 3]! + light;
        image.data[target + 1] = color[index * 3 + 1]! + light * 0.94;
        image.data[target + 2] = color[index * 3 + 2]! + light * 0.8;
        image.data[target + 3] = 255;
      }
    }
    yield;
  }
}

function prepareCells({ columns, rows, layers, regions }: World): Float32Array {
  const cells = new Float32Array(columns * rows * CHANNELS);
  const { terrain, elevation, region, fertility } = layers;
  const heightAt = (column: number, row: number) =>
    elevation[Math.min(rows - 1, Math.max(0, row)) * columns + Math.min(columns - 1, Math.max(0, column))]! / 65535;
  const stony = new Set([TERRAIN.mountains, TERRAIN.canyon, TERRAIN.plateau, TERRAIN.volcanic]);

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const cell = row * columns + column;
      const type = terrain[cell]!;
      const ground = GROUND_COLORS[TERRAIN_TYPES[type]!];
      const tint = type === TERRAIN.lake || type === TERRAIN.veil ? undefined : TINT[regions[region[cell]!]!.kind];
      const green = (fertility[cell]! / 255) * (type === TERRAIN.fertile || type === TERRAIN.oasis ? 0 : 0.5);
      const target = cell * CHANNELS;
      for (let channel = 0; channel < 3; channel++) {
        const value = ground[channel]! + (tint?.[channel] ?? 0);
        cells[target + channel] = value + (GROUND_COLORS.fertile[channel]! - value) * green;
      }
      const slope = heightAt(column + 1, row + 1) - heightAt(column - 1, row - 1);
      cells[target + SHADE] = Math.max(-58, Math.min(46, slope * 210));
      cells[target + LAKE] = type === TERRAIN.lake ? 1 : 0;
      cells[target + VEIL] = type === TERRAIN.veil ? 1 : 0;
      cells[target + DUNE] = type === TERRAIN.dunes ? 1 : type === TERRAIN.goldenSand ? 0.45 : type === TERRAIN.ruins ? 0.3 : 0;
      cells[target + STONE] = stony.has(type) ? 1 : type === TERRAIN.rockyDesert ? 0.5 : 0;
      cells[target + STRATA] = type === TERRAIN.plateau || type === TERRAIN.canyon ? 1 : type === TERRAIN.mountains ? 0.5 : 0;
      cells[target + HEIGHT] = elevation[cell]! / 65535;
      cells[target + LUSH] = type === TERRAIN.fertile || type === TERRAIN.oasis ? 1 : 0;
    }
  }
  return cells;
}
