import * as Phaser from "phaser";
import type { Point, Selection } from "@/core/types";
import { COLORS } from "../config/constants";
import { ROUTE_COLORS, type RouteLine } from "./routePlan";

const TOUCH = 9;
const MIN_ZOOM = 0.12;
const hex = (color: string) => Phaser.Display.Color.HexStringToColor(color).color;

/** Trait et vide en pixels CSS ; nul pour un trait plein. */
const DASHES: Readonly<Record<RouteLine["status"], readonly [number, number] | null>> = {
  active: null, construction: [5, 7], proposed: [2, 7], disrupted: [12, 7], blockaded: [9, 5], suspended: [3, 6],
};

/** Distance d'un point à un segment. */
function distanceTo({ x, y }: Point, from: Point, to: Point): number {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const share = Phaser.Math.Clamp(((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - from.x - dx * share, y - from.y - dy * share);
}

/** Routes commerciales sur la carte : leur couleur et leur trait disent leur état. */
export class RouteLayer {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private lines: readonly RouteLine[] = [];
  private draft: readonly Point[] | null = null;
  private selected: string | null = null;
  private lit: readonly Point[] | null = null;
  private isBold = false;
  private zoom = 1;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(4.2);
  }

  show(lines: readonly RouteLine[], isBold: boolean): void {
    this.lines = lines;
    this.isBold = isBold;
    this.draw();
  }

  /** Trajet que le joueur étudie, avant de confirmer. */
  preview(points: readonly Point[] | null): void {
    this.draft = points;
    this.draw();
  }

  /** `lit` : tracé entier d'une route au sol ou du convoi choisi. */
  select(selection: Selection | null, lit: readonly Point[] | null = null): void {
    this.selected = selection && (selection.kind === "route" || selection.kind === "lane") ? selection.id : null;
    this.lit = lit;
    this.draw();
  }

  setZoom(zoom: number): void {
    if (zoom === this.zoom) return;
    this.zoom = zoom;
    this.draw();
  }

  middleOf(id: string): Point | undefined {
    const points = this.lines.find((line) => line.id === id)?.points;
    return points?.[Math.floor(points.length / 2)];
  }

  pick(point: Point): Selection | null {
    // Hors du plan du commerce, un appui désigne la route au sol, qui mène à ses caravanes.
    if (this.zoom < MIN_ZOOM || !this.isBold) return null;
    let nearest: { line: RouteLine; distance: number } | null = null;
    for (const line of this.lines) {
      for (let rank = 1; rank < line.points.length; rank++) {
        const distance = distanceTo(point, line.points[rank - 1]!, line.points[rank]!) * this.zoom;
        if (distance <= TOUCH && distance < (nearest?.distance ?? Infinity)) nearest = { line, distance };
      }
    }
    return nearest ? { kind: nearest.line.kind === "foreign" ? "lane" : "route", id: nearest.line.id } : null;
  }

  private draw(): void {
    this.graphics.clear();
    if (this.zoom < MIN_ZOOM) return;
    for (const line of this.lines) this.route(line);
    if (this.lit) {
      this.trace(this.lit, 13, COLORS.goldBright, 0.4, null);
      this.trace(this.lit, 3, COLORS.goldBright, 1, null);
      this.ends(this.lit, COLORS.goldBright, 8);
    }
    if (this.draft) {
      this.trace(this.draft, 9, COLORS.navy, 0.6, null);
      this.trace(this.draft, 4, COLORS.goldBright, 1, [10, 5]);
      this.ends(this.draft, COLORS.goldBright, 8);
    }
  }

  private route({ id, kind, status, isDangerous, points }: RouteLine): void {
    const isSelected = id === this.selected;
    const isForeign = kind === "foreign";
    // La route est peinte au sol et ses convois y roulent : ailleurs que sur le plan du commerce, seul un blocus se dit encore.
    if (!this.isBold && !isSelected && status !== "blockaded") return;
    const color = hex(isForeign && status === "active" ? ROUTE_COLORS.foreign : ROUTE_COLORS[status]);
    // La route elle-même est peinte au sol : hors du plan du commerce, un fil suffit à dire son état.
    const width = (isForeign ? 2 : this.isBold ? 3.2 : 1.3) + (isSelected ? 1.6 : 0);
    const alpha = this.isBold || isSelected ? 1 : status === "active" ? 0.55 : 0.9;
    if (isSelected) this.trace(points, width + 8, COLORS.goldBright, 0.45, null);
    this.trace(points, width + 3, COLORS.navy, 0.55 * alpha, null);
    if (isDangerous) this.trace(points, width + 3.4, hex(ROUTE_COLORS.dangerous), 0.95, [3, 9]);
    this.trace(points, width, color, alpha, DASHES[status]);
    if (status === "blockaded") this.crosses(points, color);
    if (this.isBold || isSelected) this.ends(points, color, isForeign ? 4 : 6);
  }

  /** Suit le tracé sans repartir de zéro à chaque case : les tirets restent réguliers dans les virages. */
  private trace(points: readonly Point[], width: number, color: number, alpha: number, dash: readonly [number, number] | null): void {
    const unit = 1 / this.zoom;
    this.graphics.lineStyle(width * unit, color, alpha);
    if (!dash) {
      this.graphics.strokePoints(points.map(({ x, y }) => new Phaser.Math.Vector2(x, y)));
      return;
    }
    const period = (dash[0] + dash[1]) * unit;
    let walked = 0;
    for (let rank = 1; rank < points.length; rank++) {
      const [from, to] = [points[rank - 1]!, points[rank]!];
      const length = Phaser.Math.Distance.BetweenPoints(from, to);
      const at = (distance: number) => ({ x: from.x + ((to.x - from.x) * distance) / length, y: from.y + ((to.y - from.y) * distance) / length });
      for (let start = -(walked % period); start < length; start += period) {
        const [a, b] = [at(Math.max(0, start)), at(Math.min(length, start + dash[0] * unit))];
        if (start + dash[0] * unit > 0) this.graphics.lineBetween(a.x, a.y, b.x, b.y);
      }
      walked += length;
    }
  }

  private ends(points: readonly Point[], color: number, radius: number): void {
    const unit = 1 / this.zoom;
    for (const point of [points[0], points.at(-1)]) if (point) this.graphics.fillStyle(COLORS.navy, 0.9).fillCircle(point.x, point.y, (radius + 2) * unit).fillStyle(color).fillCircle(point.x, point.y, radius * 0.7 * unit);
  }

  private crosses(points: readonly Point[], color: number): void {
    const [unit, point] = [1 / this.zoom, points[Math.floor(points.length / 2)]];
    if (!point) return;
    const reach = 6 * unit;
    this.graphics.fillStyle(COLORS.navy, 0.95).fillCircle(point.x, point.y, 11 * unit).lineStyle(3 * unit, color).lineBetween(point.x - reach, point.y - reach, point.x + reach, point.y + reach).lineBetween(point.x + reach, point.y - reach, point.x - reach, point.y + reach);
  }
}
