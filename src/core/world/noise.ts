import type { Random } from "./random";

export type Noise = (x: number, y: number) => number;

const DIAGONAL = Math.sqrt(0.5);
const GRADIENTS = [
  1, 0, -1, 0, 0, 1, 0, -1,
  DIAGONAL, DIAGONAL, -DIAGONAL, DIAGONAL, DIAGONAL, -DIAGONAL, -DIAGONAL, -DIAGONAL,
];

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Bruit de gradient (Perlin), environ entre -1 et 1. */
export function createNoise(random: Random): Noise {
  const order = random.shuffle(Array.from({ length: 256 }, (_, index) => index));
  const table = new Uint8Array(512);
  for (let index = 0; index < 512; index++) table[index] = order[index & 255]!;

  const corner = (column: number, row: number, dx: number, dy: number) => {
    const gradient = (table[table[column & 255]! + (row & 255)]! & 7) * 2;
    return GRADIENTS[gradient]! * dx + GRADIENTS[gradient + 1]! * dy;
  };

  return (x, y) => {
    const column = Math.floor(x);
    const row = Math.floor(y);
    const dx = x - column;
    const dy = y - row;
    const u = fade(dx);
    const v = fade(dy);
    const top = corner(column, row, dx, dy) * (1 - u) + corner(column + 1, row, dx - 1, dy) * u;
    const bottom =
      corner(column, row + 1, dx, dy - 1) * (1 - u) + corner(column + 1, row + 1, dx - 1, dy - 1) * u;
    return (top * (1 - v) + bottom * v) * 1.41;
  };
}

/** Somme d'octaves de plus en plus fines, entre -1 et 1. */
export function fractal(noise: Noise, x: number, y: number, octaves: number): number {
  let total = 0;
  let weight = 0;
  let amplitude = 1;
  let frequency = 1;
  for (let octave = 0; octave < octaves; octave++) {
    total += noise(x * frequency + octave * 37.7, y * frequency - octave * 19.3) * amplitude;
    weight += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return total / weight;
}

/** Crêtes : 1 sur les lignes de partage, 0 dans les creux. */
export const ridged = (noise: Noise, x: number, y: number, octaves: number) =>
  1 - Math.min(1, Math.abs(fractal(noise, x, y, octaves)) * 2.2);
