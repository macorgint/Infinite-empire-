import * as Phaser from "phaser";
import type { Point } from "@/core/types";
import { MAP_FONT } from "../config/constants";
import type { LabelBox } from "./labelLayout";

export type LabelStyle = "region" | "power" | "province" | "major" | "water" | "minor";

const STYLES: Record<LabelStyle, { size: number; color: string; stroke: string; width: number; spacing: number; upper: boolean }> = {
  region: { size: 19, color: "#fff1cf", stroke: "#2c1620", width: 5, spacing: 3, upper: false },
  power: { size: 16, color: "#ffeab6", stroke: "#101d38", width: 5, spacing: 2, upper: true },
  province: { size: 15, color: "#fff4da", stroke: "#3a1f1c", width: 4, spacing: 3, upper: true },
  major: { size: 15, color: "#f8d9b0", stroke: "#3a1f1c", width: 4, spacing: 1, upper: false },
  water: { size: 15, color: "#c4fff3", stroke: "#0b4150", width: 4, spacing: 1, upper: false },
  minor: { size: 13.5, color: "#fff4da", stroke: "#3a1f1c", width: 4, spacing: 0, upper: false },
};

/** Positions de repli, en pixels CSS autour du centre. */
const OFFSETS: readonly Point[] = [
  { x: 0, y: 0 }, { x: 0, y: -48 }, { x: 0, y: 48 }, { x: 0, y: -84 }, { x: 0, y: 84 },
  { x: -95, y: 0 }, { x: 95, y: 0 }, { x: -80, y: -60 }, { x: 80, y: 60 },
];

export interface LabelOptions {
  text: string;
  style: LabelStyle;
  position: Point;
  priority: number;
  /** Le nom n'est montré que dans cet intervalle de zoom. */
  minZoom: number;
  maxZoom: number;
  /** Décalage vers le bas, en unités du monde, pour dégager un dessin. */
  below?: number;
}

/** Nom posé sur la carte, de taille constante à l'écran. */
export class MapLabel {
  private readonly text: Phaser.GameObjects.Text;
  private width: number;
  private height: number;
  private offset: Point = OFFSETS[0]!;

  constructor(
    scene: Phaser.Scene,
    private readonly options: LabelOptions,
    pixelRatio: number,
  ) {
    const { size, color, stroke, width, spacing, upper } = STYLES[options.style];
    this.text = scene.add
      .text(options.position.x, options.position.y + (options.below ?? 0), upper ? options.text.toUpperCase() : options.text, {
        fontFamily: `${MAP_FONT}, serif`,
        fontSize: `${size}px`,
        color,
        stroke,
        strokeThickness: width,
        align: "center",
      })
      .setResolution(pixelRatio)
      .setLetterSpacing(spacing)
      .setOrigin(0.5, options.below ? 0 : 0.5)
      .setDepth(10)
      .setVisible(false);
    this.width = this.text.width;
    this.height = this.text.height;
  }

  get priority(): number {
    return this.options.priority;
  }

  /** Le même lieu, dit dans une autre langue. */
  rename(name: string): void {
    this.text.setText(STYLES[this.options.style].upper ? name.toUpperCase() : name);
    this.width = this.text.width;
    this.height = this.text.height;
  }

  isInRange(zoom: number): boolean {
    return zoom >= this.options.minZoom && zoom < this.options.maxZoom;
  }

  setZoom(zoom: number): void {
    const { position, below = 0 } = this.options;
    this.text
      .setScale(1 / zoom)
      .setPosition(position.x + this.offset.x / zoom, position.y + below + this.offset.y / zoom);
  }

  destroy(): void {
    this.text.destroy();
  }

  hide(): void {
    this.text.setVisible(false);
  }

  /** Montre le nom à l'une des positions renvoyées par `boxes`, ou le cache (-1). */
  place(choice: number, zoom: number): void {
    this.offset = OFFSETS[choice] ?? OFFSETS[0]!;
    this.text.setVisible(choice !== -1);
    this.setZoom(zoom);
  }

  /** Un nom de province peut s'écarter de son centre ; les autres sont fixes. */
  boxes(zoom: number): LabelBox[] {
    const offsets = this.options.style === "province" || this.options.style === "power" ? OFFSETS : OFFSETS.slice(0, 1);
    return offsets.map((offset) => this.box(zoom, offset));
  }

  /** Vrai si un point du monde tombe sur le nom affiché. */
  contains(point: Point, zoom: number): boolean {
    if (!this.text.visible) return false;
    const box = this.box(zoom, this.offset);
    return Math.abs(point.x * zoom - box.x) <= box.width / 2 && Math.abs(point.y * zoom - box.y) <= box.height / 2;
  }

  private box(zoom: number, offset: Point): LabelBox {
    const { position, below } = this.options;
    return {
      x: position.x * zoom + offset.x,
      y: (position.y + (below ?? 0)) * zoom + (below ? this.height / 2 : 0) + offset.y,
      width: this.width + 4,
      height: this.height * 0.85,
    };
  }
}
