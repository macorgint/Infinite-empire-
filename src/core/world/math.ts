/*
 * Le générateur n'utilise que des opérations dont le résultat est exact et identique
 * dans tous les navigateurs. `Math.sin`, `Math.pow` ou `Math.hypot` peuvent différer
 * d'un moteur à l'autre : ESLint les interdit dans ce dossier.
 */
export const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const length = (dx: number, dy: number) => Math.sqrt(dx * dx + dy * dy);

export function smoothstep(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

export const percent = (value: number) => Math.round(clamp01(value) * 100);
