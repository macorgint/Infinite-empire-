import type { SettlementType } from "@/core/types";

/** Illustrations provisoires, dessinées dans un carré de 100 × 100 posé sur y = 80. */
export const ART_SIZE = 256;

type Context = CanvasRenderingContext2D;
type Pair = readonly [number, number];

const INK = "#3f2a18";
const LIGHT = "#f7e8c3";
const MID = "#e0c48d";
const SHADE = "#a8804f";
const GOLD = "#e2ac3c";
const TEAL = "#2c9a95";
const NAVY = "#1d3a63";
const DOOR = "#33241a";

function shape(context: Context, color: string, points: readonly Pair[]): void {
  context.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
  context.closePath();
  context.fillStyle = color;
  context.fill();
  context.stroke();
}

function disc(context: Context, color: string, x: number, y: number, radius: number): void {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
  context.stroke();
}

/** Bâtiment simple : façade éclairée et côté ombré. */
function block(context: Context, x: number, base: number, width: number, height: number, side = 6): void {
  shape(context, SHADE, [[x + width, base], [x + width + side, base - 4], [x + width + side, base - height - 1], [x + width, base - height + 2]]);
  shape(context, LIGHT, [[x, base], [x + width, base], [x + width, base - height + 2], [x, base - height + 2]]);
  shape(context, MID, [[x, base - height + 2], [x + width, base - height + 2], [x + width + side, base - height - 1], [x + side, base - height - 1]]);
}

function door(context: Context, x: number, base: number, width: number, height: number): void {
  shape(context, DOOR, [[x, base], [x + width, base], [x + width * 0.88, base - height], [x + width * 0.12, base - height]]);
}

function pyramid(context: Context, x: number, base: number, half: number, height: number): void {
  shape(context, LIGHT, [[x - half, base], [x + half * 0.25, base], [x, base - height]]);
  shape(context, SHADE, [[x + half * 0.25, base], [x + half, base], [x, base - height]]);
  const cap = 0.24;
  shape(context, GOLD, [
    [x - half * cap, base - height * (1 - cap)],
    [x + half * cap, base - height * (1 - cap)],
    [x, base - height],
  ]);
}

function obelisk(context: Context, x: number, base: number, height: number): void {
  shape(context, MID, [[x - 3, base], [x + 3, base], [x + 2, base - height], [x - 2, base - height]]);
  shape(context, GOLD, [[x - 2, base - height], [x + 2, base - height], [x, base - height - 5]]);
}

function palm(context: Context, x: number, base: number, height: number): void {
  context.save();
  context.strokeStyle = "#6e4d2b";
  context.lineWidth = 2.4;
  context.beginPath();
  context.moveTo(x, base);
  context.quadraticCurveTo(x + 1, base - height / 2, x + 3, base - height);
  context.stroke();
  context.strokeStyle = "#47712f";
  for (const angle of [-2.8, -2.1, -1.1, -0.3, 0.3, 2.9]) {
    context.beginPath();
    context.moveTo(x + 3, base - height);
    context.quadraticCurveTo(
      x + 3 + Math.cos(angle) * 6,
      base - height - 6,
      x + 3 + Math.cos(angle) * 12,
      base - height + 3 + Math.sin(angle) * 4,
    );
    context.stroke();
  }
  context.restore();
}

/** Pylône : la porte monumentale à deux tours inclinées. */
function pylon(context: Context, x: number, base: number, height: number): void {
  shape(context, LIGHT, [[x - 21, base], [x - 5, base], [x - 6, base - height], [x - 17, base - height]]);
  shape(context, MID, [[x + 5, base], [x + 21, base], [x + 17, base - height], [x + 6, base - height]]);
  shape(context, LIGHT, [[x - 6, base], [x + 6, base], [x + 6, base - height * 0.68], [x - 6, base - height * 0.68]]);
  door(context, x - 4, base, 8, height * 0.48);
  shape(context, TEAL, [[x - 18, base - height], [x - 5, base - height], [x - 5, base - height - 4], [x - 19, base - height - 4]]);
  shape(context, TEAL, [[x + 5, base - height], [x + 18, base - height], [x + 19, base - height - 4], [x + 5, base - height - 4]]);
}

const PAINTERS: Record<SettlementType, (context: Context) => void> = {
  capital(context) {
    disc(context, GOLD, 50, 13, 7);
    pyramid(context, 30, 72, 24, 40);
    pyramid(context, 66, 72, 29, 52);
    block(context, 8, 82, 16, 14);
    block(context, 74, 82, 14, 13);
    pylon(context, 48, 85, 27);
    obelisk(context, 21, 87, 32);
    obelisk(context, 76, 87, 32);
  },
  city(context) {
    block(context, 25, 66, 20, 26);
    block(context, 54, 66, 20, 20);
    disc(context, TEAL, 49, 40, 11);
    block(context, 38, 72, 22, 28);
    block(context, 14, 81, 70, 15);
    pylon(context, 49, 83, 21);
  },
  town(context) {
    block(context, 30, 66, 18, 16);
    block(context, 52, 70, 20, 22);
    block(context, 20, 80, 22, 17);
    door(context, 28, 80, 6, 9);
    block(context, 47, 82, 20, 13);
    palm(context, 79, 82, 26);
  },
  port(context) {
    block(context, 16, 68, 19, 20);
    block(context, 36, 73, 17, 27);
    block(context, 12, 81, 26, 13);
    door(context, 21, 81, 6, 8);
    shape(context, "#5d99a0", [[44, 80], [94, 76], [92, 90], [40, 91]]);
    shape(context, "#7a4b2a", [[57, 78], [88, 78], [81, 86], [63, 86]]);
    shape(context, LIGHT, [[72, 34], [72, 75], [89, 75]]);
    shape(context, MID, [[69, 43], [69, 75], [59, 75]]);
  },
  fortress(context) {
    block(context, 24, 72, 46, 22);
    for (const x of [13, 63]) {
      block(context, x, 83, 18, 40);
      for (const notch of [0, 7, 14]) block(context, x + notch, 45, 4, 6, 2);
    }
    block(context, 31, 84, 32, 20, 0);
    door(context, 41, 84, 12, 14);
    shape(context, "#a8442c", [[48, 34], [48, 22], [64, 28]]);
    shape(context, INK, [[47, 52], [48.5, 52], [48.5, 21], [47, 21]]);
  },
  mine(context) {
    shape(context, SHADE, [[10, 82], [24, 42], [42, 28], [62, 35], [84, 60], [90, 82]]);
    shape(context, LIGHT, [[10, 82], [24, 42], [42, 28], [46, 56], [40, 82]]);
    shape(context, MID, [[46, 56], [66, 58], [74, 82], [40, 82]]);
    door(context, 48, 82, 17, 18);
    block(context, 16, 88, 14, 10);
    block(context, 72, 89, 12, 9);
    block(context, 24, 80, 11, 8);
  },
  oasis(context) {
    context.beginPath();
    context.ellipse(50, 77, 34, 11, 0, 0, Math.PI * 2);
    context.fillStyle = "#4fb3ae";
    context.fill();
    context.stroke();
    palm(context, 22, 74, 34);
    palm(context, 34, 70, 44);
    palm(context, 82, 76, 32);
    shape(context, LIGHT, [[46, 74], [58, 52], [61, 74]]);
    shape(context, NAVY, [[61, 74], [58, 52], [75, 73]]);
  },
};

export function paintSettlement(type: SettlementType): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = ART_SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponible");
  context.scale(ART_SIZE / 100, ART_SIZE / 100);
  context.lineJoin = "round";
  context.lineCap = "round";
  context.strokeStyle = INK;
  context.lineWidth = 1.3;

  const shadow = context.createRadialGradient(50, 0, 10, 50, 0, 46);
  shadow.addColorStop(0, "rgba(52, 32, 14, 0.5)");
  shadow.addColorStop(1, "rgba(52, 32, 14, 0)");
  context.save();
  context.translate(0, 82);
  context.scale(1, 0.32);
  context.fillStyle = shadow;
  context.fillRect(0, -50, 100, 100);
  context.restore();

  PAINTERS[type](context);
  return canvas;
}

export function paintBoat(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponible");
  context.strokeStyle = INK;
  context.lineWidth = 2;
  context.lineJoin = "round";
  shape(context, "#7a4b2a", [[8, 44], [56, 44], [46, 56], [18, 56]]);
  shape(context, LIGHT, [[34, 6], [34, 40], [54, 40]]);
  shape(context, MID, [[29, 16], [29, 40], [13, 40]]);
  return canvas;
}
