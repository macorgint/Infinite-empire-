import { WORLD } from "../config/constants";
import { COASTLINE, MOUNTAIN_RIDGES, OASES, RIVERS } from "./geography";
import { clamp01, distanceToLine, smoothstep } from "./geometry";
import { fractalNoise, valueNoise } from "./noise";

/** Unités du monde par cellule : grille grossière pour les distances, fine pour les couleurs. */
const FIELD_CELL = 8;
const GROUND_CELL = 2;

export interface TerrainSample {
  /** Positif sur terre, négatif en mer, en unités du monde depuis la côte. */
  shore: number;
  river: number;
  mountain: number;
  fertility: number;
}

export interface Terrain {
  sample(x: number, y: number): TerrainSample;
  ground: ImageData;
}

type Field = (x: number, y: number) => number;

/** Calcule une valeur sur la grille grossière, puis l'interpole. */
function bakeField(compute: Field): Field {
  const columns = WORLD.width / FIELD_CELL + 2;
  const rows = WORLD.height / FIELD_CELL + 2;
  const values = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      values[row * columns + column] = compute(column * FIELD_CELL, row * FIELD_CELL);
    }
  }
  return (x, y) => {
    const fx = Math.min(columns - 1.001, Math.max(0, x / FIELD_CELL));
    const fy = Math.min(rows - 1.001, Math.max(0, y / FIELD_CELL));
    const column = Math.floor(fx);
    const row = Math.floor(fy);
    const tx = fx - column;
    const ty = fy - row;
    const index = row * columns + column;
    const top = values[index]! * (1 - tx) + values[index + 1]! * tx;
    const bottom = values[index + columns]! * (1 - tx) + values[index + columns + 1]! * tx;
    return top * (1 - ty) + bottom * ty;
  };
}

function coastHeight(x: number): number {
  for (let index = 1; index < COASTLINE.length; index++) {
    const a = COASTLINE[index - 1]!;
    const b = COASTLINE[index]!;
    if (x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
  }
  return 0;
}

type Color = readonly [number, number, number];

const PALETTE = {
  deepSea: [24, 58, 92],
  sea: [43, 104, 124],
  shallows: [104, 176, 166],
  beach: [240, 222, 176],
  sand: [226, 196, 138],
  paleSand: [237, 214, 163],
  redSand: [209, 152, 97],
  steppe: [201, 180, 112],
  fertile: [141, 155, 78],
  lush: [102, 132, 68],
  rock: [174, 145, 108],
  darkRock: [138, 111, 82],
} as const satisfies Record<string, Color>;

export function createTerrain(): Terrain {
  const river = bakeField((x, y) =>
    RIVERS.reduce((best, { line, to }) => {
      // Un petit affluent irrigue une bande plus étroite.
      const reach = to < 12 ? 1.7 : 1;
      return Math.min(best, distanceToLine(x, y, line) * reach);
    }, Infinity),
  );
  const mountain = bakeField((x, y) => {
    const strength = MOUNTAIN_RIDGES.reduce(
      (best, ridge) => Math.max(best, 1 - distanceToLine(x, y, ridge.line) / ridge.width),
      0,
    );
    return clamp01(strength * 1.25 + (fractalNoise(x / 110, y / 110, 41, 3) - 0.5) * 0.5 * Math.min(1, strength * 4));
  });
  const oasis = bakeField((x, y) =>
    OASES.reduce((best, { center, radius }) => {
      const distance = Math.hypot(x - center.x, (y - center.y) * 1.3);
      return Math.max(best, 1 - smoothstep(radius * 0.45, radius, distance));
    }, 0),
  );

  const sample = (x: number, y: number): TerrainSample => {
    const shore = y - coastHeight(x) + (fractalNoise(x / 70, y / 70, 7, 4) - 0.5) * 78;
    const riverDistance = river(x, y);
    const wobble = (fractalNoise(x / 60, y / 60, 23, 3) - 0.5) * 60;
    const delta = 1 - smoothstep(110, 250, Math.hypot(x - 1430, (y - 275) * 1.25) + wobble);
    const banks = 1 - smoothstep(40, 122, riverDistance + wobble);
    const northwest = 0.42 * (1 - smoothstep(150, 420, y - 120)) * (1 - smoothstep(900, 1500, x));
    return {
      shore,
      river: riverDistance,
      mountain: mountain(x, y),
      fertility: Math.max(delta, banks, northwest, oasis(x, y)),
    };
  };

  return { sample, ground: paintGround(sample) };
}

/** Couleurs du sol et ombrage du relief, à basse résolution. */
function paintGround(sample: Terrain["sample"]): ImageData {
  const width = WORLD.width / GROUND_CELL;
  const height = WORLD.height / GROUND_CELL;
  const image = new ImageData(width, height);
  const relief = new Float32Array(width * height);
  const color = [0, 0, 0];
  const mix = (target: Color, amount: number) => {
    for (let channel = 0; channel < 3; channel++) {
      color[channel]! += (target[channel]! - color[channel]!) * amount;
    }
  };

  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const x = column * GROUND_CELL;
      const y = row * GROUND_CELL;
      const { shore, mountain, fertility } = sample(x, y);
      const index = row * width + column;
      const broad = fractalNoise(x / 190, y / 190, 3, 3);
      const fine = valueNoise(x / 5, y / 5, 5);

      color[0] = color[1] = color[2] = 0;
      if (shore < 0) {
        const depth = -shore;
        mix(PALETTE.shallows, 1);
        mix(PALETTE.sea, smoothstep(4, 60, depth));
        mix(PALETTE.deepSea, smoothstep(50, 190, depth + (broad - 0.5) * 60));
        // Lignes de profondeur, comme sur une carte gravée.
        const contour = Math.abs((depth % 22) - 11);
        if (contour < 1.3 && depth < 100) mix(PALETTE.shallows, 0.3 * (1 - depth / 100));
        relief[index] = 0;
      } else {
        const east = smoothstep(1450, 1900, x + (broad - 0.5) * 500) * smoothstep(420, 760, y);
        mix(PALETTE.sand, 1);
        mix(PALETTE.paleSand, smoothstep(0.45, 0.75, broad));
        mix(PALETTE.redSand, east * 0.8);
        mix(PALETTE.steppe, smoothstep(0.05, 0.4, fertility) * 0.85);
        mix(PALETTE.fertile, smoothstep(0.35, 0.75, fertility));
        mix(PALETTE.lush, smoothstep(0.7, 1, fertility) * (0.4 + broad * 0.6));
        mix(PALETTE.rock, smoothstep(0.12, 0.5, mountain));
        mix(PALETTE.darkRock, smoothstep(0.5, 0.95, mountain) * 0.7);
        mix(PALETTE.beach, 1 - smoothstep(4, 16, shore));

        // Rides de sable orientées par le vent, seulement en terrain sec.
        const dry = (1 - fertility) * (1 - mountain);
        const warp = valueNoise(x / 90, y / 90, 61) * 90;
        relief[index] =
          fractalNoise(x / 95, y / 95, 11, 4) * (22 + mountain * 95) +
          Math.sin((x * 0.5 + y + warp) / 9) * 0.55 * dry;
      }
      const grain = (fine - 0.5) * 9;
      image.data[index * 4] = color[0]! + grain;
      image.data[index * 4 + 1] = color[1]! + grain;
      image.data[index * 4 + 2] = color[2]! + grain;
      image.data[index * 4 + 3] = 255;
    }
  }

  // La lumière vient du nord-ouest.
  for (let row = 1; row < height - 1; row++) {
    for (let column = 1; column < width - 1; column++) {
      const index = row * width + column;
      if (relief[index] === 0) continue;
      const slope = relief[index + width + 1]! - relief[index - width - 1]!;
      const light = Math.max(-46, Math.min(46, slope * 11));
      for (let channel = 0; channel < 3; channel++) {
        image.data[index * 4 + channel]! += light * (channel === 2 ? 0.8 : 1);
      }
    }
  }
  return image;
}
