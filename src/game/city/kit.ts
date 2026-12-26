import type { CultureId } from "@/core/types";
import { MASONRY } from "@/game/map/settlementArt";

/** Volumes de la maquette, vus de biais. L'unité est une case ; `z` monte. */
export type Pair = readonly [number, number];
export type Point = readonly [number, number, number];
/** Face éclairée, face d'ombre, dessus. */
export type Faces = readonly [string, string, string];

export const GOLD = "#e2ac3c";
export const GLOW = "#8ff5e6";
export const WATER = "#2fb0ab";
export const DARK: Faces = ["#5a4f63", "#372f41", "#6f6279"];
export const RISE = 0.98;

export class Kit {
  readonly stone: Faces;
  readonly pale: Faces;
  readonly accent: string;
  constructor(readonly context: CanvasRenderingContext2D, readonly scale: number, readonly cx: number, readonly cy: number, culture: CultureId) {
    const [light, mid, shade, accent] = MASONRY[culture];
    this.stone = [mid, shade, light];
    this.pale = [light, mid, "#fff6dc"];
    this.accent = accent;
  }

  at([u, v, z]: Point): Pair { return [this.cx + (u - v) * this.scale, this.cy + (u + v) * this.scale * 0.5 - z * this.scale * RISE]; }

  face(color: string | CanvasGradient, points: readonly Point[]): void {
    const { context } = this;
    context.beginPath();
    points.forEach((point, index) => { const [x, y] = this.at(point); if (index === 0) context.moveTo(x, y); else context.lineTo(x, y); });
    context.closePath();
    context.fillStyle = color;
    context.fill();
  }
  edge(points: readonly Point[], color: string, width: number, closed = false): void {
    const { context } = this;
    context.beginPath();
    points.forEach((point, index) => { const [x, y] = this.at(point); if (index === 0) context.moveTo(x, y); else context.lineTo(x, y); });
    if (closed) context.closePath();
    context.strokeStyle = color;
    context.lineWidth = Math.max(0.5, width * this.scale);
    context.stroke();
  }
  /** Trait lumineux : un halo, puis un cœur clair. */
  beam(points: readonly Point[], color = GLOW, width = 0.06): void {
    const { context } = this;
    context.save();
    context.globalAlpha = 0.32; this.edge(points, color, width * 3.4);
    context.globalAlpha = 1; this.edge(points, color, width);
    context.restore();
  }
  shadow(u: number, v: number, w: number, d: number, h: number): void {
    const reach = Math.min(1.5, h * 0.42);
    this.context.save();
    this.context.globalAlpha = 0.24;
    this.face("#3a1f12", [[u + w / 2, v - d / 2, 0], [u + w / 2 + reach, v - d / 2 + reach * 0.15, 0], [u + w / 2 + reach, v + d / 2 + reach * 0.15, 0], [u + w / 2, v + d / 2, 0]]);
    this.context.restore();
  }
  /** Tronc de pyramide : un bloc quand le haut a la taille du bas. */
  taper(u: number, v: number, w: number, d: number, z: number, h: number, top: number, [left, right, roof]: Faces = this.stone): void {
    const [a, b] = [w / 2, d / 2];
    const [c, e] = [a * top, b * top];
    this.face(left, [[u - a, v + b, z], [u + a, v + b, z], [u + c, v + e, z + h], [u - c, v + e, z + h]]);
    this.face(right, [[u + a, v + b, z], [u + a, v - b, z], [u + c, v - e, z + h], [u + c, v + e, z + h]]);
    if (top > 0) this.face(roof, [[u - c, v - e, z + h], [u + c, v - e, z + h], [u + c, v + e, z + h], [u - c, v + e, z + h]]);
  }
  block(u: number, v: number, w: number, d: number, z: number, h: number, faces: Faces = this.stone): void { this.taper(u, v, w, d, z, h, 1, faces); }
  /** Bandeau qui fait le tour des deux faces visibles. */
  band(u: number, v: number, w: number, d: number, z: number, h: number, color: string): void {
    const [a, b] = [w / 2 + 0.012, d / 2 + 0.012];
    this.face(color, [[u - a, v + b, z], [u + a, v + b, z], [u + a, v + b, z + h], [u - a, v + b, z + h]]);
    this.face(color, [[u + a, v + b, z], [u + a, v - b, z], [u + a, v - b, z + h], [u + a, v + b, z + h]]);
  }
  /** Fentes de lumière sur les deux faces. */
  windows(u: number, v: number, w: number, d: number, z: number, h: number, rows: number, color = GLOW): void {
    const { context } = this;
    context.save();
    context.globalAlpha = 0.85;
    for (let row = 0; row < rows; row++) {
      const high = z + (h * (row + 0.55)) / rows;
      for (const part of [-0.26, 0.02, 0.28]) {
        this.edge([[u + part * w, v + d / 2 + 0.01, high], [u + (part + 0.1) * w, v + d / 2 + 0.01, high]], color, 0.045);
        this.edge([[u + w / 2 + 0.01, v - part * d, high], [u + w / 2 + 0.01, v - (part + 0.1) * d, high]], color, 0.045);
      }
    }
    context.restore();
  }
  disk(u: number, v: number, z: number, radius: number, color: string): void {
    const { context } = this;
    const [x, y] = this.at([u, v, z]);
    context.beginPath();
    context.ellipse(x, y, radius * this.scale * 1.414, radius * this.scale * 0.707, 0, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }
  /** Tour ronde, éclairée par la gauche. */
  drum(u: number, v: number, z: number, radius: number, h: number, [left, right, roof]: Faces = this.stone, top = 1): void {
    const { context } = this;
    const [x, y] = this.at([u, v, z]);
    const high = y - h * this.scale * RISE;
    const [rx, tx] = [radius * this.scale * 1.414, radius * top * this.scale * 1.414];
    const light = context.createLinearGradient(x - rx, 0, x + rx, 0);
    light.addColorStop(0, left); light.addColorStop(0.35, roof); light.addColorStop(1, right);
    context.beginPath();
    context.moveTo(x - rx, y);
    context.ellipse(x, y, rx, rx / 2, 0, Math.PI, 0, true);
    context.lineTo(x + tx, high);
    context.ellipse(x, high, tx, tx / 2, 0, 0, Math.PI, false);
    context.closePath();
    context.fillStyle = light;
    context.fill();
    this.disk(u, v, z + h, radius * top, roof);
  }
  dome(u: number, v: number, z: number, radius: number, h: number, color: string, shine = "rgba(255, 255, 255, 0.75)"): void {
    const { context } = this;
    const [x, y] = this.at([u, v, z]);
    const [rx, ry] = [radius * this.scale * 1.414, h * this.scale * RISE];
    context.beginPath();
    context.moveTo(x - rx, y);
    context.bezierCurveTo(x - rx, y - ry * 1.28, x + rx, y - ry * 1.28, x + rx, y);
    context.ellipse(x, y, rx, rx / 2, 0, 0, Math.PI);
    context.closePath();
    context.fillStyle = color;
    context.fill();
    const light = context.createRadialGradient(x - rx * 0.4, y - ry * 0.62, 0, x - rx * 0.4, y - ry * 0.6, rx * 1.25);
    light.addColorStop(0, shine); light.addColorStop(0.45, "rgba(255, 255, 255, 0)"); light.addColorStop(1, "rgba(30, 12, 20, 0.34)");
    context.fillStyle = light;
    context.fill();
  }
  /** Anneau solaire, dressé face au spectateur. */
  ring(u: number, v: number, z: number, radius: number, width: number, color = GOLD): void {
    const { context } = this;
    const [x, y] = this.at([u, v, z]);
    context.save();
    context.strokeStyle = GLOW; context.globalAlpha = 0.28; context.lineWidth = width * this.scale * 2.6;
    context.beginPath(); context.arc(x, y, radius * this.scale, 0, Math.PI * 2); context.stroke();
    context.globalAlpha = 1; context.strokeStyle = color; context.lineWidth = Math.max(1, width * this.scale);
    context.stroke();
    context.restore();
  }
  orb(u: number, v: number, z: number, radius: number, color: string): void {
    const { context } = this;
    const [x, y] = this.at([u, v, z]);
    const size = radius * this.scale;
    const halo = context.createRadialGradient(x, y, 0, x, y, size * 2.8);
    halo.addColorStop(0, "#ffffff"); halo.addColorStop(0.25, color); halo.addColorStop(1, "rgba(255, 255, 255, 0)");
    context.fillStyle = halo;
    context.beginPath(); context.arc(x, y, size * 2.8, 0, Math.PI * 2); context.fill();
  }
  /** Palmier-voile : un mât et trois lames. */
  palm(u: number, v: number, h: number, color = "#5c9a52"): void {
    this.edge([[u, v, 0], [u, v, h]], "#7a5231", 0.05);
    for (const [du, dv] of [[0.26, -0.05], [-0.05, 0.26], [-0.22, -0.16], [0.12, 0.18]] as const) this.face(color, [[u, v, h], [u + du, v + dv, h - 0.1], [u + du * 0.4, v + dv * 0.4, h + 0.1]]);
  }
}
