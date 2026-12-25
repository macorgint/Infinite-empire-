import * as Phaser from "phaser";
import type { Point } from "@/core/types";
import { COLORS, MAP_FONT } from "../config/constants";
import type { LabelBox } from "./labelLayout";
import type { ArmyPlan } from "./mapPlan";

/** Écart sous le nom de la province, puis entre deux armées, en pixels CSS. */
const DROP = 30;
const STACK = 27;
const HEIGHT = 24;
/** De loin, seules les armées qui comptent pour le joueur restent visibles. */
const MIN_ZOOM = { own: 0.16, enemy: 0.2, other: 0.36 } as const;

const hex = (color: string) => Phaser.Display.Color.HexStringToColor(color).color;

/** Point d'attache d'une armée. Au pied d'une ville, `drop` la pose sous la plaque du nom. */
export interface Anchor {
  position: Point;
  drop: ((zoom: number) => number) | null;
}

/** Une armée sur la carte : une enseigne à la couleur de son royaume et le nombre d'hommes. */
export class ArmyToken {
  private readonly box: Phaser.GameObjects.Container;
  private readonly width: number;
  shown = false;

  constructor(
    scene: Phaser.Scene,
    readonly army: ArmyPlan,
    private readonly anchor: Anchor,
    pixelRatio: number,
  ) {
    const { position } = anchor;
    const { color, isOwn, isEnemy, men, weeks } = army;
    const label = scene.add
      .text(0, 0, weeks === null ? men : `${men}  ›  ${weeks}`, { fontFamily: `${MAP_FONT}, serif`, fontSize: "13px", color: isOwn ? "#fff0c4" : "#f6ead0" })
      .setResolution(pixelRatio);
    this.width = Math.ceil(label.width) + 34;
    const [left, half] = [-this.width / 2, HEIGHT / 2];
    label.setPosition(left + 26, -label.height / 2);
    const plate = scene.add.graphics();
    plate
      .fillStyle(isEnemy ? 0x3a0f16 : COLORS.navy, 0.95)
      .fillRect(left, -half, this.width, HEIGHT)
      .lineStyle(isOwn || isEnemy ? 2 : 1.25, isOwn ? COLORS.goldBright : isEnemy ? 0xe06a55 : COLORS.gold)
      .strokeRect(left, -half, this.width, HEIGHT);
    // L'enseigne : une hampe et une voile à la couleur du royaume.
    plate.lineStyle(1.5, COLORS.cream).lineBetween(left + 7, -half + 4, left + 7, half - 4);
    plate.fillStyle(hex(color)).fillTriangle(left + 8, -half + 4, left + 21, -half + 9, left + 8, half - 8);
    plate.lineStyle(1, COLORS.cream, 0.9).strokeTriangle(left + 8, -half + 4, left + 21, -half + 9, left + 8, half - 8);
    this.box = scene.add.container(position.x, position.y, [plate, label]).setDepth(21);
  }

  setZoom(zoom: number): void {
    const { isOwn, isEnemy } = this.army;
    this.shown = zoom >= MIN_ZOOM[isOwn ? "own" : isEnemy ? "enemy" : "other"];
    this.box.setVisible(this.shown).setScale(1 / zoom).setY(this.anchor.position.y + this.fall(zoom) / zoom);
  }

  private fall(zoom: number): number {
    return (this.anchor.drop?.(zoom) ?? DROP) + this.army.slot * STACK;
  }

  labelBox(zoom: number): LabelBox {
    const { x, y } = this.anchor.position;
    return { x: x * zoom, y: y * zoom + this.fall(zoom), width: this.width + 6, height: HEIGHT + 4 };
  }

  contains(point: Point, zoom: number): boolean {
    if (!this.shown) return false;
    const { x, y, width, height } = this.labelBox(zoom);
    return Math.abs(point.x * zoom - x) <= width / 2 + 4 && Math.abs(point.y * zoom - y) <= height / 2 + 4;
  }

  destroy(): void {
    this.box.destroy();
  }
}
