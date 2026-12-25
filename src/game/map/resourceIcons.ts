import type { DepositKind, Rarity } from "@/core/types";
import { createCanvas, facet, type Context, type Pair } from "./brush";

/** Couleur du cadre d'un gisement, reprise par la légende. */
export const RARITY_COLORS: Readonly<Record<Rarity, string>> = { common: "#cdbb97", uncommon: "#55c9bd", rare: "#b98af0", legendary: "#ffd257" };

const INK = "#0d1730";
/** Côté de la texture d'un symbole, en pixels. */
export const ICON_SIZE = 96;

type Glyph = (context: Context) => void;
const poly = (context: Context, color: string, points: readonly Pair[]) => facet(context, 0, 0, 1, color, points);

function shard(context: Context, x: number, base: number, width: number, height: number, light: string, dark: string): void {
  poly(context, light, [[x - width, base], [x - width * 0.8, base - height * 0.72], [x, base - height], [x, base + width * 0.4]]);
  poly(context, dark, [[x, base + width * 0.4], [x, base - height], [x + width * 0.8, base - height * 0.66], [x + width, base]]);
}

function bar(context: Context, x: number, y: number): void {
  poly(context, "#ffe9a0", [[x - 9, y - 7], [x + 7, y - 7], [x + 11, y], [x - 13, y]]);
  poly(context, "#d8921c", [[x - 13, y], [x + 11, y], [x + 8, y + 7], [x - 10, y + 7]]);
}

function ellipse(context: Context, color: string, x: number, y: number, rx: number, ry: number, turn = 0): void {
  context.fillStyle = color;
  context.beginPath();
  context.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  context.fill();
}

/** Une silhouette par richesse, lisible sans sa couleur. Dessin dans un carré de −24 à 24. */
const GLYPHS: Readonly<Record<DepositKind, Glyph>> = {
  sandstone(context) {
    for (const [x, y] of [[-11, 8], [11, 8], [0, -7]] as const) {
      poly(context, "#f0cd98", [[x - 10, y - 5], [x + 10, y - 5], [x + 10, y + 7], [x - 10, y + 7]]);
      poly(context, "#fbe6c2", [[x - 10, y - 5], [x - 6, y - 9], [x + 12, y - 9], [x + 10, y - 5]]);
      poly(context, "#b17a4c", [[x - 10, y + 4], [x + 10, y + 4], [x + 10, y + 7], [x - 10, y + 7]]);
    }
  },
  gold(context) {
    bar(context, -8, 9);
    bar(context, 12, 9);
    bar(context, 2, -6);
  },
  crystals(context) {
    shard(context, -11, 12, 6, 20, "#b8fff2", "#1b9ea2");
    shard(context, 11, 13, 6, 17, "#b8fff2", "#1b9ea2");
    shard(context, 0, 14, 8, 34, "#e2fffa", "#23b3b2");
  },
  obsidian(context) {
    poly(context, "#8d7ba6", [[0, -21], [-13, 4], [-7, 18], [0, 9]]);
    poly(context, "#3a2d4c", [[0, -21], [13, 4], [7, 18], [0, 9]]);
    poly(context, "#e2d6f4", [[0, -21], [-5, -3], [0, 9]]);
  },
  salt(context) {
    poly(context, "#ffffff", [[0, -18], [17, -9], [0, 0], [-17, -9]]);
    poly(context, "#d9dbe6", [[-17, -9], [0, 0], [0, 19], [-17, 10]]);
    poly(context, "#a4a8bf", [[17, -9], [0, 0], [0, 19], [17, 10]]);
  },
  grain(context) {
    context.strokeStyle = "#d3a93f";
    context.lineWidth = 2.6;
    context.beginPath();
    context.moveTo(0, 21);
    context.lineTo(0, -10);
    context.stroke();
    ellipse(context, "#f7d772", 0, -15, 4, 7.5);
    for (const y of [-6, 3, 12]) {
      ellipse(context, "#f7d772", -8, y, 4, 7.5, -0.75);
      ellipse(context, "#e0b040", 8, y, 4, 7.5, 0.75);
    }
  },
  water(context) {
    context.fillStyle = "#4db4ec";
    context.beginPath();
    context.moveTo(0, -21);
    context.bezierCurveTo(7, -9, 14, -2, 14, 6);
    context.arc(0, 6, 14, 0, Math.PI);
    context.bezierCurveTo(-14, -2, -7, -9, 0, -21);
    context.fill();
    context.strokeStyle = "#dff5ff";
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 6, 8.5, Math.PI * 0.55, Math.PI * 0.95);
    context.stroke();
  },
  sanctum(context) {
    // Un pylône sous un soleil : un lieu qui donne de l'influence.
    ellipse(context, "#ffd98a", 0, -12, 7.5, 7.5);
    context.strokeStyle = "#ffd98a";
    context.lineWidth = 2.2;
    context.beginPath();
    for (const angle of [Math.PI, Math.PI * 1.25, Math.PI * 1.5, Math.PI * 1.75, Math.PI * 2]) {
      context.moveTo(Math.cos(angle) * 10.500, -12 + Math.sin(angle) * 10.500);
      context.lineTo(Math.cos(angle) * 14, -12 + Math.sin(angle) * 14);
    }
    context.stroke();
    poly(context, "#d9b3f5", [[-16, 18], [-5, 18], [-6, -1], [-12, -1]]);
    poly(context, "#a474cf", [[5, 18], [16, 18], [12, -1], [6, -1]]);
    poly(context, "#c79be8", [[-6, 7], [6, 7], [6, 2], [-6, 2]]);
  },
};

function hexagon(context: Context, radius: number): void {
  context.beginPath();
  for (let corner = 0; corner < 6; corner++) context.lineTo(Math.sin((corner * Math.PI) / 3) * radius, -Math.cos((corner * Math.PI) / 3) * radius);
  context.closePath();
}

export interface IconLook {
  kind: DepositKind | "unknown";
  rarity: Rarity;
  /** De 1 à 100 ; nul pour un symbole sans mesure, comme dans la légende. */
  richness: number | null;
  state: "discovered" | "active" | "exhausted";
}

export const iconKey = ({ kind, rarity, richness, state }: IconLook): string => `deposit-${kind}-${rarity}-${pipsOf(richness)}-${state}`;

const pipsOf = (richness: number | null) => (richness === null ? 0 : richness >= 70 ? 3 : richness >= 40 ? 2 : 1);

/** Symbole d'un gisement : silhouette de la richesse, cadre de sa rareté, points de son abondance. */
export function paintIcon({ kind, rarity, richness, state }: IconLook): HTMLCanvasElement {
  const { canvas, context } = createCanvas(ICON_SIZE);
  context.translate(ICON_SIZE / 2, ICON_SIZE / 2);
  hexagon(context, 45);
  context.fillStyle = "rgba(10, 14, 30, 0.45)";
  context.fill();
  hexagon(context, 41);
  context.fillStyle = kind === "unknown" ? "#3a3d5c" : "#1a2a4c";
  context.fill();
  context.strokeStyle = kind === "unknown" ? "#a9a7bd" : RARITY_COLORS[rarity];
  context.lineWidth = 5;
  if (state === "exhausted" || kind === "unknown") context.setLineDash([8, 7]);
  context.stroke();
  context.setLineDash([]);

  const pips = pipsOf(richness);
  context.save();
  if (state === "exhausted") context.globalAlpha = 0.38;
  if (kind === "unknown") {
    context.fillStyle = "#e6e3f2";
    context.font = "700 46px Georgia, serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("?", 0, 3);
  } else {
    context.translate(0, pips > 0 ? -5 : 0);
    context.scale(1.12, 1.12);
    GLYPHS[kind](context);
  }
  context.restore();

  for (let pip = 0; pip < pips; pip++) {
    const x = (pip - (pips - 1) / 2) * 11;
    ellipse(context, INK, x, 29, 5, 5);
    ellipse(context, RARITY_COLORS[rarity], x, 29, 3.6, 3.6);
  }
  if (state === "active") {
    // Une pioche dans un disque vert : la mine tourne.
    ellipse(context, INK, 29, -27, 15, 15);
    ellipse(context, "#3f9c58", 29, -27, 12.5, 12.5);
    context.strokeStyle = "#ffffff";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(23, -20);
    context.lineTo(33, -31);
    context.moveTo(26, -34);
    context.quadraticCurveTo(35, -34, 36.500, -24);
    context.stroke();
  }
  if (state === "exhausted") {
    context.strokeStyle = "#e58c74";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-22, 22);
    context.lineTo(22, -22);
    context.stroke();
  }
  return canvas;
}
