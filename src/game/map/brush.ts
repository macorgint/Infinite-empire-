import type { Point } from "@/core/types";

export type Context = CanvasRenderingContext2D;
export type Pair = readonly [number, number];

export function createCanvas(width: number, height = width): { canvas: HTMLCanvasElement; context: Context } {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponible");
  context.lineCap = "round";
  context.lineJoin = "round";
  return { canvas, context };
}

/** Ligne souple : elle passe par le milieu de chaque segment et arrondit les angles de la grille. */
export function trace(context: Context, points: readonly Point[]): void {
  context.beginPath();
  points.forEach((point, index) => {
    const next = points[index + 1];
    if (index === 0) context.moveTo(point.x, point.y);
    else if (next) context.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
    else context.lineTo(point.x, point.y);
  });
}

/** Polygone plein ; les points sont donnés par rapport à `x`, `y`, multipliés par `size`. */
export function facet(context: Context, x: number, y: number, size: number, color: string, points: readonly Pair[]): void {
  context.beginPath();
  points.forEach(([px, py], index) =>
    index === 0 ? context.moveTo(x + px * size, y + py * size) : context.lineTo(x + px * size, y + py * size),
  );
  context.closePath();
  context.fillStyle = color;
  context.fill();
}

/** Ombre portée ou lueur, en ellipse posée au sol. */
export function pool(context: Context, x: number, y: number, radius: number, color: string, flat = 0.4): void {
  context.fillStyle = color;
  context.beginPath();
  context.ellipse(x, y, radius, radius * flat, 0, 0, Math.PI * 2);
  context.fill();
}

/** Lueur douce, dégradée jusqu'à la transparence. */
export function glow(context: Context, x: number, y: number, radius: number, rgb: string, alpha: number): void {
  const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  gradient.addColorStop(1, `rgba(${rgb}, 0)`);
  context.fillStyle = gradient;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
