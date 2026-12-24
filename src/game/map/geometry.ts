import type { Point } from "@/core/types";

/** Courbe de Catmull-Rom passant par tous les points donnés. */
export function smoothLine(points: readonly Point[], stepsPerSegment: number): Point[] {
  const result: Point[] = [];
  const at = (index: number) =>
    points[Math.min(points.length - 1, Math.max(0, index))] ?? { x: 0, y: 0 };

  for (let index = 0; index < points.length - 1; index++) {
    const a = at(index - 1);
    const b = at(index);
    const c = at(index + 1);
    const d = at(index + 2);
    for (let step = 0; step < stepsPerSegment; step++) {
      const t = step / stepsPerSegment;
      const blend = (p0: number, p1: number, p2: number, p3: number) =>
        0.5 *
        (2 * p1 +
          (p2 - p0) * t +
          (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
          (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
      result.push({ x: blend(a.x, b.x, c.x, d.x), y: blend(a.y, b.y, c.y, d.y) });
    }
  }
  result.push(at(points.length - 1));
  return result;
}

export function distanceToLine(x: number, y: number, line: readonly Point[]): number {
  let best = Infinity;
  for (let index = 1; index < line.length; index++) {
    const a = line[index - 1]!;
    const b = line[index]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = dx * dx + dy * dy || 1;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / length));
    const ex = x - a.x - dx * t;
    const ey = y - a.y - dy * t;
    best = Math.min(best, ex * ex + ey * ey);
  }
  return Math.sqrt(best);
}

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function smoothstep(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}
