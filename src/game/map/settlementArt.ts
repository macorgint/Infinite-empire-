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

/** Citadelle en gradins, coupée par une fente d'énergie. */
function citadel(context: Context, x: number, base: number, half: number, height: number): void {
  const tiers = 4;
  for (let tier = 0; tier < tiers; tier++) {
    const low = base - (height * tier) / tiers;
    const high = base - (height * (tier + 1)) / tiers;
    const wide = half * (1 - tier * 0.23);
    const narrow = wide - half * 0.08;
    shape(context, LIGHT, [[x - wide, low], [x + wide * 0.2, low], [x + narrow * 0.2, high], [x - narrow, high]]);
    shape(context, SHADE, [[x + wide * 0.2, low], [x + wide, low - 2], [x + narrow, high], [x + narrow * 0.2, high]]);
  }
  energy(context, [[x - half * 0.16, base - 2], [x - half * 0.1, base - height + 3]], 2.6);
}

/** Ligne turquoise : l'énergie qui circule dans l'architecture népharienne. */
function energy(context: Context, points: readonly Pair[], width: number): void {
  context.save();
  for (const [color, scale] of [["rgba(80, 230, 216, 0.4)", 2.4], ["#8ff5e6", 1]] as const) {
    context.strokeStyle = color;
    context.lineWidth = width * scale;
    context.beginPath();
    points.forEach(([px, py], index) => (index === 0 ? context.moveTo(px, py) : context.lineTo(px, py)));
    context.stroke();
  }
  context.restore();
}

/** Anneau solaire en suspension au-dessus des grandes villes. */
function sunRing(context: Context, x: number, y: number, radius: number): void {
  context.save();
  for (const [color, width] of [[INK, 5.4], [GOLD, 3.2]] as const) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
  }
  context.restore();
  disc(context, "#9df5e8", x, y, radius * 0.32);
}

function obelisk(context: Context, x: number, base: number, height: number): void {
  shape(context, MID, [[x - 3, base], [x + 3, base], [x + 2, base - height], [x - 2, base - height]]);
  shape(context, GOLD, [[x - 2, base - height], [x + 2, base - height], [x, base - height - 5]]);
}

/** Arbre-voile, la végétation des oasis de Nephar. */
function sailTree(context: Context, x: number, base: number, height: number): void {
  shape(context, "#6a4a4a", [[x - 1.2, base], [x + 1.2, base], [x + 0.8, base - height], [x - 0.8, base - height]]);
  const top = base - height;
  shape(context, "#2b7a68", [[x - 10, top + 4], [x, top - 7], [x + 11, top + 3], [x + 1, top + 7]]);
  shape(context, "#6fae72", [[x - 10, top + 4], [x, top - 7], [x + 2, top + 1], [x - 2, top + 5]]);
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
    sunRing(context, 50, 15, 9);
    citadel(context, 24, 76, 17, 34);
    citadel(context, 77, 76, 17, 34);
    citadel(context, 50, 78, 27, 52);
    block(context, 5, 84, 16, 12);
    block(context, 76, 84, 15, 12);
    pylon(context, 50, 88, 24);
    obelisk(context, 25, 89, 32);
    obelisk(context, 75, 89, 32);
  },
  city(context) {
    block(context, 25, 66, 20, 26);
    block(context, 54, 66, 20, 20);
    citadel(context, 49, 74, 18, 44);
    sunRing(context, 49, 21, 6);
    block(context, 14, 81, 70, 15);
    pylon(context, 49, 83, 21);
  },
  town(context) {
    block(context, 30, 66, 18, 16);
    block(context, 52, 70, 20, 22);
    block(context, 20, 80, 22, 17);
    door(context, 28, 80, 6, 9);
    block(context, 47, 82, 20, 13);
    sailTree(context, 79, 82, 26);
  },
  cistern(context) {
    block(context, 60, 66, 18, 24);
    block(context, 24, 64, 16, 16);
    shape(context, SHADE, [[10, 74], [26, 65], [72, 65], [90, 74], [76, 88], [24, 88]]);
    shape(context, LIGHT, [[10, 71], [26, 62], [72, 62], [90, 71], [76, 85], [24, 85]]);
    shape(context, "#2fb0ab", [[20, 72], [31, 66], [68, 66], [80, 72], [70, 81], [30, 81]]);
    energy(context, [[69, 64], [69, 44]], 2.2);
    obelisk(context, 18, 86, 26);
    obelisk(context, 82, 86, 26);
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
    sailTree(context, 22, 74, 34);
    sailTree(context, 34, 70, 44);
    sailTree(context, 82, 76, 32);
    shape(context, LIGHT, [[44, 76], [58, 54], [61, 76]]);
    shape(context, NAVY, [[61, 76], [58, 54], [75, 75]]);
    energy(context, [[58, 54], [58, 44]], 1.8);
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

/** Glisseur des caravanes : une coque en lévitation sous une voile solaire. */
export function paintSkiff(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponible");
  context.fillStyle = "rgba(40, 20, 16, 0.35)";
  context.beginPath();
  context.ellipse(32, 58, 22, 4, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = INK;
  context.lineWidth = 2;
  context.lineJoin = "round";
  energy(context, [[17, 50], [47, 50]], 2.5);
  shape(context, "#8a5636", [[4, 38], [58, 38], [48, 47], [16, 47]]);
  shape(context, GOLD, [[4, 38], [58, 38], [62, 33], [2, 34]]);
  shape(context, TEAL, [[30, 6], [34, 33], [54, 30]]);
  shape(context, LIGHT, [[30, 6], [30, 33], [12, 31]]);
  return canvas;
}
