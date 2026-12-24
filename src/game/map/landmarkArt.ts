import type { Landmark, LandmarkKind, MineralId, Point } from "@/core/types";
import { facet, glow, pool, type Context } from "./brush";
import { crystals } from "./formations";
import { createRandom } from "./noise";

type LandmarkPainter = (context: Context, landmark: Landmark, random: () => number) => void;

/** Dessins des lieux remarquables. Chaînes, canyons, mers de dunes et lacs sont peints avec le sol. */
const PAINTERS: Partial<Record<LandmarkKind, LandmarkPainter>> = {
  volcano(context, { position: { x, y }, radius }) {
    const size = radius * 0.62;
    pool(context, x + size * 0.4, y + size * 0.32, size * 1.5, "rgba(10, 6, 14, 0.45)", 0.36);
    facet(context, x, y, size, "#857683", [[-1.35, 0.42], [-0.42, -0.72], [-0.1, -0.6], [-0.05, 0.55]]);
    facet(context, x, y, size, "#2a222d", [[-0.05, 0.55], [-0.1, -0.6], [0.4, -0.74], [1.4, 0.38]]);
    glow(context, x, y - size * 0.72, size * 0.95, "255, 122, 48", 0.6);
    pool(context, x, y - size * 0.7, size * 0.43, "#3a1b1d", 0.34);
    pool(context, x, y - size * 0.68, size * 0.31, "#ff8a3c", 0.34);
    context.strokeStyle = "#ff9a4a";
    context.lineWidth = size * 0.035;
    context.beginPath();
    context.moveTo(x - size * 0.18, y - size * 0.62);
    context.lineTo(x - size * 0.3, y - size * 0.2);
    context.lineTo(x - size * 0.22, y + size * 0.02);
    context.lineTo(x - size * 0.42, y + size * 0.4);
    context.moveTo(x + size * 0.22, y - size * 0.6);
    context.lineTo(x + size * 0.42, y - size * 0.1);
    context.stroke();
  },
  oasis(context, { position: { x, y } }) {
    glow(context, x, y, 44, "94, 226, 210", 0.35);
    pool(context, x, y, 21, "#e9dcb8", 0.55);
    pool(context, x, y, 17, "#2ba3a2", 0.55);
    pool(context, x - 3, y - 2, 9, "#8ee6d8", 0.5);
  },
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

export function paintLandmark(context: Context, landmark: Landmark): void {
  const { x, y } = landmark.position;
  PAINTERS[landmark.kind]?.(context, landmark, createRandom(x * 31 + y));
}

const MINERAL_COLORS: Record<MineralId, readonly [string, string]> = {
  sandstone: ["#f2c795", "#8a5136"],
  gold: ["#ffe08a", "#b57a1d"],
  crystals: ["#b9fff2", "#14858c"],
  obsidian: ["#a99bb8", "#17111d"],
  salt: ["#ffffff", "#b7b3b0"],
};

/** Gisement : trois éclats de la couleur du minerai. */
export function paintDeposit(context: Context, mineral: MineralId, { x, y }: Point): void {
  const [light, dark] = MINERAL_COLORS[mineral];
  pool(context, x + 1, y + 2, 13, "rgba(34, 18, 22, 0.35)", 0.42);
  for (const [dx, dy, size] of [[-7, 0, 6], [6, -1, 6.5], [0, 3, 8]] as const) {
    facet(context, x + dx, y + dy, size, light, [[-0.7, 0], [0, -1.1], [0.1, 0.35]]);
    facet(context, x + dx, y + dy, size, dark, [[0.1, 0.35], [0, -1.1], [0.75, 0]]);
  }
}
