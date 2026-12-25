import { CORNERS, HEX_RADIUS, HEX_STEP, HEX_WIDTH, columnOf, indexOf, rowOf, xOf, yOf } from "@/core/world/hex";
import type { Context } from "./brush";
import type { Rect } from "./scenery";

/** Cases qui touchent une zone, ligne par ligne. */
export function tilesIn({ x, y, width, height }: Rect): number[] {
  const tiles: number[] = [];
  const first = Math.floor((y - 48 - HEX_RADIUS) / HEX_STEP);
  const last = Math.ceil((y + height - 48 + HEX_RADIUS) / HEX_STEP);
  for (let row = Math.max(0, first); row <= last; row++) {
    const from = Math.floor(x / HEX_WIDTH) - 1;
    const to = Math.ceil((x + width) / HEX_WIDTH);
    for (let column = Math.max(0, from); column <= to; column++) {
      const tile = indexOf(column - (row - (row & 1)) / 2, row);
      if (tile !== -1 && rowOf(tile) === row && columnOf(tile) === column) tiles.push(tile);
    }
  }
  return tiles;
}

/** Ajoute le contour d'une case au tracé en cours, à une fraction de sa taille. */
export function hexPath(context: Pick<Context, "moveTo" | "lineTo" | "closePath">, tile: number, scale = 1): void {
  CORNERS.forEach(({ x, y }, index) => {
    const px = xOf(tile) + x * scale;
    const py = yOf(tile) + y * scale;
    if (index === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  });
  context.closePath();
}

/** Trois côtés par case suffisent : chaque trait n'est tracé qu'une fois. */
export function gridPath(context: Pick<Context, "moveTo" | "lineTo">, tile: number): void {
  for (let corner = 0; corner <= 3; corner++) {
    const { x, y } = CORNERS[corner]!;
    if (corner === 0) context.moveTo(xOf(tile) + x, yOf(tile) + y);
    else context.lineTo(xOf(tile) + x, yOf(tile) + y);
  }
}
