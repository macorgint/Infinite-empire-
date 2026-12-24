export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function smoothstep(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}
