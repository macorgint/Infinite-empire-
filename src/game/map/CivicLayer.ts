import * as Phaser from "phaser";
import type { Point, WorkId } from "@/core/types";
import { cornersOf } from "@/core/world/hex";
import { COLORS } from "../config/constants";
import { paintWork } from "./cityArt";
import type { CellPlan, CivicMark, CivicPlan, WorkPlan } from "./civicPlan";

const SIZE = 104;
const MIN_ZOOM = 0.34;
const hex = (color: string) => Phaser.Display.Color.HexStringToColor(color).color;

/** Ouvrages posés sur leur case, cases colorées par une lecture, demande et filières du plan du Summat. */
export class CivicLayer {
  private readonly cells: Phaser.GameObjects.Graphics;
  private readonly signs: Phaser.GameObjects.Graphics;
  private works: { plan: WorkPlan; image: Phaser.GameObjects.Image; key: string }[] = [];
  private marks: readonly CivicMark[] = [];
  private networks: CivicPlan["networks"] = [];
  private selected: string | null = null;
  private zoom = 1;

  constructor(private readonly scene: Phaser.Scene) {
    this.cells = scene.add.graphics().setDepth(2.6);
    this.signs = scene.add.graphics().setDepth(6.05);
  }

  show({ works, marks, networks }: CivicPlan): void {
    for (const { image } of this.works) image.destroy();
    this.works = works.toSorted((a, b) => a.position.y - b.position.y).map((plan) => {
      const key = this.textureOf(plan.type, plan.isBuilding);
      const image = this.scene.add.image(plan.position.x, plan.position.y, key).setDepth(4.4).setAlpha(plan.isPaused ? 0.72 : 1);
      if (!plan.isOwn) image.setTint(0xe9dcd2);
      return { plan, image, key };
    });
    this.marks = marks;
    this.networks = networks;
    this.setZoom(this.zoom);
  }

  /** Cases colorées : valeur d'un site, ou terres à Summ. `chosen` : la case que le joueur étudie. */
  showCells(cells: readonly CellPlan[], chosen: number | null): void {
    this.cells.clear();
    for (const { tile, color, alpha } of cells) this.cells.fillStyle(hex(color), alpha).fillPoints(cornersOf(tile).map(({ x, y }) => new Phaser.Math.Vector2(x, y)), true).lineStyle(2, 0xffffff, 0.16).strokePoints(cornersOf(tile).map(({ x, y }) => new Phaser.Math.Vector2(x, y)), true, true);
    if (chosen !== null) this.cells.lineStyle(10, COLORS.navy, 0.8).strokePoints(cornersOf(chosen).map(({ x, y }) => new Phaser.Math.Vector2(x, y)), true, true).lineStyle(5, COLORS.goldBright, 1).strokePoints(cornersOf(chosen).map(({ x, y }) => new Phaser.Math.Vector2(x, y)), true, true);
  }

  select(id: string | null): void {
    if (id === this.selected) return;
    this.selected = id;
    this.drawSigns();
  }

  setZoom(zoom: number): void {
    this.zoom = zoom;
    const size = SIZE * Phaser.Math.Clamp(zoom ** -0.25, 0.85, 1.3);
    for (const { image, plan } of this.works) image.setDisplaySize(size, size).setPosition(plan.position.x, plan.position.y - size * 0.14).setVisible(zoom >= MIN_ZOOM);
    this.drawSigns();
  }

  positionOf(id: string): Point | undefined {
    return this.works.find(({ plan }) => plan.id === id)?.plan.position;
  }

  pick(point: Point): string | null {
    if (this.zoom < MIN_ZOOM) return null;
    const reach = Math.max(38, 16 / this.zoom);
    return this.works.find(({ plan: { position } }) => Math.hypot(point.x - position.x, (point.y - position.y) * 1.2) <= reach)?.plan.id ?? null;
  }

  private drawSigns(): void {
    const unit = 1 / this.zoom;
    const g = this.signs.clear();
    const chosen = this.selected ? this.positionOf(this.selected) : undefined;
    if (chosen) g.lineStyle(3 * unit, COLORS.goldBright, 1).strokeEllipse(chosen.x, chosen.y + 6, 108, 64, 48);
    for (const points of this.networks) for (let rank = 1; rank < points.length; rank++) {
      const [from, to] = [points[rank - 1]!, points[rank]!];
      for (const start of [0.05, 0.4, 0.75]) { const at = (share: number) => [from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share] as const; g.lineStyle(3 * unit, 0xb48ad8, 0.95).lineBetween(...at(start), ...at(start + 0.18)); }
    }
    for (const { kind, position: { x, y }, color, value } of this.marks) {
      if (kind === "network") { g.fillStyle(COLORS.navy, 0.95).fillCircle(x, y - 30 * unit, 10 * unit).lineStyle(2 * unit, hex(color)).strokeCircle(x, y - 30 * unit, 10 * unit).lineBetween(x - 4 * unit, y - 34 * unit, x + 4 * unit, y - 26 * unit).lineBetween(x + 4 * unit, y - 34 * unit, x - 4 * unit, y - 26 * unit); continue; }
      // Un halo pour la demande : plus il est large, plus on y cherche du Summat.
      const reach = (14 + value * 0.42) * unit;
      g.fillStyle(0x8b43d6, 0.2).fillCircle(x, y, reach).lineStyle(4.4 * unit, COLORS.navy, 0.7).strokeCircle(x, y, reach).lineStyle(2.4 * unit, hex(color), 1).strokeCircle(x, y, reach);
    }
  }

  private textureOf(type: WorkId, isBuilding: boolean): string {
    const key = isBuilding ? "work-yard" : `work-${type}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paintWork(type, isBuilding));
    return key;
  }
}
