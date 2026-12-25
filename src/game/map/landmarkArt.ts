import type { Landmark, LandmarkKind } from "@/core/types";
import { createCanvas, facet, glow, pool, type Context } from "./brush";
import { crystals } from "./formations";
import { createRandom } from "./noise";

type LandmarkPainter = (context: Context, landmark: Pick<Landmark, "position">, random: () => number) => void;

/** Dessins des lieux remarquables. Chaînes, volcans, canyons, cratères, oasis et lacs sont peints avec le sol. */
const PAINTERS: Partial<Record<LandmarkKind, LandmarkPainter>> = {
  spring(context, { position: { x, y } }) {
    glow(context, x, y, 24, "94, 226, 210", 0.45);
    pool(context, x, y, 9, "#e9dcb8", 0.6);
    pool(context, x, y, 6.5, "#45c3bc", 0.6);
  },
  reservoir(context, { position: { x, y } }) {
    const octagon = (size: number) =>
      [[-1, -0.25], [-0.45, -0.55], [0.45, -0.55], [1, -0.25], [1, 0.25], [0.45, 0.55], [-0.45, 0.55], [-1, 0.25]].map(
        ([px, py]) => [px! * size, py! * size] as const,
      );
    pool(context, x + 5, y + 7, 31, "rgba(34, 18, 22, 0.35)", 0.5);
    facet(context, x, y + 4, 1, "#7d5a3c", octagon(28));
    facet(context, x, y, 1, "#ecd5a2", octagon(28));
    facet(context, x, y, 1, "#1c3b5a", octagon(22.5));
    facet(context, x, y, 1, "#3cbcb6", octagon(20));
    facet(context, x - 3, y - 2, 1, "#90ebdd", octagon(8));
    for (const [px, py] of [[-28, -7], [28, -7], [-13, 15], [13, 15]] as const) {
      facet(context, x + px, y + py, 1, "#d8a53e", [[-2.5, 0], [0, -11], [2.5, 0]]);
    }
  },
  ruins(context, { position: { x, y } }, random) {
    pool(context, x + 4, y + 4, 38, "rgba(60, 34, 24, 0.28)", 0.4);
    for (let index = 0; index < 5; index++) {
      const at = -28 + index * 14;
      const height = 10 + random() * 22;
      const base = y + (index % 2) * 9 - 3;
      facet(context, x + at, base, 1, "#efd9ad", [[-4.5, 0], [-3.5, -height], [1, -height + 4], [1, 1]]);
      facet(context, x + at, base, 1, "#7f6350", [[1, 1], [1, -height + 4], [4, -height + 1], [5, 0]]);
    }
    context.strokeStyle = "rgba(94, 226, 214, 0.75)";
    context.lineWidth = 1.6;
    context.beginPath();
    context.ellipse(x, y + 3, 17, 6.5, 0, 0.4, Math.PI * 1.55);
    context.stroke();
  },
  crystalField(context, { position: { x, y } }, random) {
    for (const [dx, dy, size] of [[-19, -9, 9], [15, -12, 10], [-4, 1, 16], [22, 7, 9], [-24, 10, 8]] as const) {
      crystals(context, x + dx, y + dy, size, random);
    }
  },
  monolith(context, { position: { x, y } }) {
    glow(context, x, y, 52, "104, 150, 255", 0.4);
    context.strokeStyle = "rgba(190, 214, 255, 0.55)";
    context.lineWidth = 1.4;
    for (const radius of [22, 33]) {
      context.beginPath();
      context.ellipse(x, y + 1, radius, radius * 0.4, 0, 0, Math.PI * 2);
      context.stroke();
    }
    facet(context, x, y, 1, "#3a4263", [[-8, 1], [-6.5, -50], [1, -53], [1, 4]]);
    facet(context, x, y, 1, "#0d1022", [[1, 4], [1, -53], [7.5, -48], [9, 1]]);
    facet(context, x, y, 1, "#9ad8ff", [[-3.4, -6], [-3, -44], [-1.4, -44], [-1.4, -5]]);
  },
  site(context, { position: { x, y } }) {
    context.setLineDash([5, 5]);
    context.strokeStyle = "rgba(255, 244, 214, 0.9)";
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(x, y, 23, 11.5, 0, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    facet(context, x, y, 1, "#1f8f8a", [[-1, -25], [13, -20], [-1, -14]]);
    facet(context, x, y, 1, "#4c3526", [[-2.2, 1], [-2.2, -27], [0, -27], [0, 1]]);
  },
};

/** Demi-côté du dessin d'un lieu, en unités du monde. */
export const LANDMARK_REACH = 64;

/** Un lieu seul, sur fond transparent, ou `null` s'il est déjà peint avec le sol. */
export function paintLandmark(kind: LandmarkKind): HTMLCanvasElement | null {
  const paint = PAINTERS[kind];
  if (!paint) return null;
  const { canvas, context } = createCanvas(256);
  context.scale(128 / LANDMARK_REACH, 128 / LANDMARK_REACH);
  paint(context, { position: { x: LANDMARK_REACH, y: LANDMARK_REACH } }, createRandom(kind.length * 31));
  return canvas;
}
