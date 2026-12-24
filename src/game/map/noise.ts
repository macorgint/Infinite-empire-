/** Bruit de valeur déterministe : le même monde est dessiné à l'identique à chaque chargement. */
function hash(x: number, y: number, seed: number): number {
  let value = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = x - x0;
  const ty = y - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const top = hash(x0, y0, seed) * (1 - sx) + hash(x0 + 1, y0, seed) * sx;
  const bottom = hash(x0, y0 + 1, seed) * (1 - sx) + hash(x0 + 1, y0 + 1, seed) * sx;
  return top * (1 - sy) + bottom * sy;
}

/** Somme de plusieurs octaves, ramenée entre 0 et 1. */
export function fractalNoise(x: number, y: number, seed: number, octaves: number): number {
  let total = 0;
  let amplitude = 0.5;
  let range = 0;
  for (let octave = 0; octave < octaves; octave++) {
    total += valueNoise(x, y, seed + octave) * amplitude;
    range += amplitude;
    amplitude /= 2;
    x *= 2.03;
    y *= 2.03;
  }
  return total / range;
}

/** Suite pseudo-aléatoire reproductible. */
export function createRandom(seed: number): () => number {
  let index = 0;
  return () => hash(index++, 17, seed);
}
