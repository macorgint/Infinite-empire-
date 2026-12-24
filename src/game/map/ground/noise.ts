/**
 * Bruit de gradient rapide et déterministe : les tables sont construites une fois,
 * et le même monde est dessiné à l'identique à chaque chargement.
 */
const PERMUTATION = new Uint8Array(512);
const GRADIENT_X = new Float64Array(256);
const GRADIENT_Y = new Float64Array(256);

{
  const values = Array.from({ length: 256 }, (_, index) => index);
  let state = 20_231;
  for (let index = 255; index > 0; index--) {
    state = (Math.imul(state, 1_103_515_245) + 12_345) & 0x7fffffff;
    const other = (state >>> 8) % (index + 1);
    [values[index], values[other]] = [values[other]!, values[index]!];
  }
  for (let index = 0; index < 512; index++) PERMUTATION[index] = values[index & 255]!;
  for (let index = 0; index < 256; index++) {
    const angle = (index / 256) * Math.PI * 2;
    GRADIENT_X[index] = Math.cos(angle);
    GRADIENT_Y[index] = Math.sin(angle);
  }
}

/** Entre −1 et 1 environ. */
export function noise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const dx = x - x0;
  const dy = y - y0;
  const sx = dx * dx * dx * (dx * (dx * 6 - 15) + 10);
  const sy = dy * dy * dy * (dy * (dy * 6 - 15) + 10);
  const column = (x0 + seed * 57) & 255;
  const row = (y0 + seed * 131) & 255;
  const left = PERMUTATION[column]!;
  const right = PERMUTATION[column + 1]!;
  const a = PERMUTATION[left + row]!;
  const b = PERMUTATION[right + row]!;
  const c = PERMUTATION[left + row + 1]!;
  const d = PERMUTATION[right + row + 1]!;
  const top = GRADIENT_X[a]! * dx + GRADIENT_Y[a]! * dy;
  const topRight = GRADIENT_X[b]! * (dx - 1) + GRADIENT_Y[b]! * dy;
  const bottom = GRADIENT_X[c]! * dx + GRADIENT_Y[c]! * (dy - 1);
  const bottomRight = GRADIENT_X[d]! * (dx - 1) + GRADIENT_Y[d]! * (dy - 1);
  const upper = top + (topRight - top) * sx;
  const lower = bottom + (bottomRight - bottom) * sx;
  return (upper + (lower - upper) * sy) * 1.5;
}

/**
 * Part d'un motif de longueur d'onde donnée visible à `step` unités par pixel.
 * Un détail plus fin que l'écran disparaît au lieu de scintiller.
 */
export function visibility(wavelength: number, step: number): number {
  const pixels = wavelength / step;
  return pixels <= 2.5 ? 0 : pixels >= 6 ? 1 : (pixels - 2.5) / 3.5;
}

/** Somme d'octaves ; celles qui seraient trop fines à cette échelle sont omises. */
export function fractal(x: number, y: number, wavelength: number, octaves: number, seed: number, step: number): number {
  let total = 0;
  let amplitude = 0.6;
  let length = wavelength;
  for (let octave = 0; octave < octaves; octave++) {
    const shown = visibility(length, step);
    if (shown === 0) break;
    total += noise(x / length, y / length, seed + octave) * amplitude * shown;
    // Chaque octave est tournée : l'œil ne retrouve pas la grille du bruit.
    const turned = x * 0.8 - y * 0.6;
    y = x * 0.6 + y * 0.8;
    x = turned;
    amplitude *= 0.5;
    length *= 0.49;
  }
  return total;
}

/** Crêtes acérées, de 0 à 1 : chaînes de montagnes et coulées. */
export function ridges(x: number, y: number, wavelength: number, octaves: number, seed: number, step: number): number {
  let total = 0;
  let amplitude = 0.58;
  let length = wavelength;
  let previous = 1;
  for (let octave = 0; octave < octaves; octave++) {
    const shown = visibility(length, step);
    if (shown === 0) break;
    const slope = noise(x / length, y / length, seed + octave);
    // L'arête est à peine arrondie : elle reste vive sans tracer un trait.
    const crest = 1.03 - Math.sqrt(slope * slope + 0.0012);
    const value = crest * crest * previous;
    total += value * amplitude * shown;
    previous = value;
    const turned = x * 0.8 - y * 0.6;
    y = x * 0.6 + y * 0.8;
    x = turned;
    amplitude *= 0.52;
    length *= 0.47;
  }
  return total;
}
