import * as Phaser from "phaser";
import type { OwnershipStatus, Point, Settlement } from "@/core/types";
import { COLORS, MAP_FONT, OWNERSHIP_COLORS } from "../config/constants";
import { ART_SIZE } from "./settlementArt";

const SIZE: Partial<Record<Settlement["type"], number>> = { capital: 128, city: 88 };
const DEFAULT_SIZE = 72;
const MIN_TOUCH_RADIUS = 26;

export const settlementTexture = (type: Settlement["type"]) => `settlement-${type}`;

/** Une ville sur la carte : illustration, plaque de nom et anneau de sélection. */
export class SettlementMarker {
  private readonly art: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly plate: Phaser.GameObjects.Container;
  private readonly plateBackground: Phaser.GameObjects.Graphics;
  private readonly size: number;
  private readonly plateWidth: number;
  private readonly plateHeight: number;
  private selected = false;
  private hovered = false;

  constructor(
    scene: Phaser.Scene,
    readonly settlement: Settlement,
    ownership: OwnershipStatus,
    pixelRatio: number,
  ) {
    const { x, y } = settlement.position;
    const isCapital = settlement.type === "capital";
    this.size = SIZE[settlement.type] ?? DEFAULT_SIZE;

    this.ring = scene.add.graphics({ x, y: y + this.size * 0.3 });
    this.art = scene.add.image(x, y, settlementTexture(settlement.type));

    const text = scene.add
      .text(0, 0, settlement.name, {
        fontFamily: `${MAP_FONT}, serif`,
        fontSize: isCapital ? "17px" : "14px",
        color: isCapital ? "#f4d995" : "#f6ead0",
      })
      .setResolution(pixelRatio);
    this.plateWidth = Math.ceil(text.width) + 34;
    this.plateHeight = isCapital ? 28 : 24;
    text.setPosition(-this.plateWidth / 2 + 23, -text.height / 2);
    this.plateBackground = scene.add.graphics();
    const flag = scene.add.graphics();
    flag.fillStyle(Phaser.Display.Color.HexStringToColor(OWNERSHIP_COLORS[ownership]).color);
    flag.lineStyle(1, COLORS.cream, 0.9);
    flag.fillCircle(-this.plateWidth / 2 + 13, 0, 4.5).strokeCircle(-this.plateWidth / 2 + 13, 0, 4.5);
    this.plate = scene.add.container(x, y, [this.plateBackground, flag, text]).setDepth(10);

    this.drawPlate();
  }

  /** Garde les noms à taille constante ; les villes grandissent moins vite que le terrain. */
  setZoom(zoom: number): void {
    const artScale = this.artScale(zoom);
    const { y } = this.settlement.position;
    this.art.setScale((this.size * artScale) / ART_SIZE);
    this.ring.setScale(artScale).setY(y + this.size * 0.3 * artScale);
    this.plate.setScale(1 / zoom);
    this.plate.setY(y + this.size * 0.4 * artScale + (this.plateHeight / 2 + 2) / zoom);
  }

  setState(state: { selected?: boolean; hovered?: boolean }): void {
    const selected = state.selected ?? this.selected;
    const hovered = state.hovered ?? this.hovered;
    if (selected === this.selected && hovered === this.hovered) return;
    this.selected = selected;
    this.hovered = hovered;
    this.drawPlate();
    this.drawRing();
  }

  /** Distance au pointeur en pixels CSS, ou `null` si le pointeur est trop loin. */
  hitDistance(world: Point, zoom: number): number | null {
    const { x, y } = this.settlement.position;
    const dx = Math.abs(world.x - x) * zoom;
    const onPlate =
      dx <= this.plateWidth / 2 &&
      Math.abs(world.y - this.plate.y) * zoom <= this.plateHeight / 2 + 4;
    const distance = Math.hypot(dx, (world.y - y) * zoom);
    const radius = Math.max(MIN_TOUCH_RADIUS, this.size * 0.42 * this.artScale(zoom) * zoom);
    return onPlate || distance <= radius ? distance : null;
  }

  private artScale(zoom: number): number {
    return Phaser.Math.Clamp(Math.pow(zoom, -0.45), 0.75, 1.35);
  }

  private drawPlate(): void {
    const { plateWidth: width, plateHeight: height } = this;
    const highlighted = this.selected || this.hovered;
    this.plateBackground
      .clear()
      .fillStyle(COLORS.navy, 0.94)
      .fillRoundedRect(-width / 2, -height / 2, width, height, height / 2)
      .lineStyle(highlighted ? 2 : 1.25, highlighted ? COLORS.goldBright : COLORS.gold)
      .strokeRoundedRect(-width / 2, -height / 2, width, height, height / 2);
  }

  private drawRing(): void {
    this.ring.clear();
    if (!this.selected && !this.hovered) return;
    const width = this.size * 1.12;
    this.ring
      .fillStyle(COLORS.goldBright, this.selected ? 0.34 : 0.16)
      .fillEllipse(0, 0, width, width * 0.42, 48)
      .lineStyle(this.selected ? 3.5 : 2, COLORS.goldBright, this.selected ? 1 : 0.7)
      .strokeEllipse(0, 0, width, width * 0.42, 48);
  }
}
