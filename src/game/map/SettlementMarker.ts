import * as Phaser from "phaser";
import type { Point, Settlement } from "@/core/types";
import { COLORS, DETAIL, MAP_FONT } from "../config/constants";
import type { LabelBox } from "./labelLayout";

const SIZE: Partial<Record<Settlement["type"], number>> = { capital: 190, city: 92 };
const DEFAULT_SIZE = 72;
const MIN_TOUCH_RADIUS = 26;
const SIDES = [0, 1, 2, 3] as const;

export const CAPITAL_TEXTURE = "settlement-capital";
const SEAT_SIZE = 118;

/** Au-delà de la vue d'ensemble, l'illustration d'une petite ville serait illisible. */
const ART_MIN_ZOOM = 0.2;

/** Une ville sur la carte : illustration, plaque de nom et anneau de sélection. */
export class SettlementMarker {
  private readonly art: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly plate: Phaser.GameObjects.Container;
  private readonly plateBackground: Phaser.GameObjects.Graphics;
  private readonly flag: Phaser.GameObjects.Graphics;
  private size: number;
  private readonly plateWidth: number;
  private readonly plateHeight: number;
  /** Faux quand la ville est trop petite pour le zoom courant. */
  shown = true;
  /** Une ville que personne n'a encore vue ne se montre pas. */
  hidden = false;
  /** Côté de la ville où se lit son nom. */
  private side = 0;
  private selected = false;
  private hovered = false;

  constructor(
    scene: Phaser.Scene,
    readonly settlement: Settlement,
    texture: string,
    /** Couleur de la puissance qui tient la ville ; elle suit les conquêtes. */
    private color: string,
    /** Le siège d'une puissance reste visible à tous les zooms. */
    readonly isSeat: boolean,
    pixelRatio: number,
  ) {
    const { x, y } = settlement.position;
    const isCapital = settlement.type === "capital";
    this.size = isSeat && !isCapital ? SEAT_SIZE : (SIZE[settlement.type] ?? DEFAULT_SIZE);

    this.ring = scene.add.graphics({ x, y: y + this.size * 0.3 }).setDepth(4);
    this.art = scene.add.image(x, y, texture).setDepth(5);

    const text = scene.add
      .text(0, 0, settlement.name, {
        fontFamily: `${MAP_FONT}, serif`,
        fontSize: isCapital ? "19px" : "14px",
        color: isCapital ? "#f4d995" : "#f6ead0",
      })
      .setResolution(pixelRatio);
    this.plateWidth = Math.ceil(text.width) + 34;
    this.plateHeight = isCapital ? 32 : 24;
    text.setPosition(-this.plateWidth / 2 + 23, -text.height / 2);
    this.plateBackground = scene.add.graphics();
    this.flag = scene.add.graphics();
    this.plate = scene.add.container(x, y, [this.plateBackground, this.flag, text]).setDepth(20);

    this.drawFlag();

    this.drawPlate();
  }

  /** Une ville grandit : elle change d'image et prend plus de place. */
  setLook(texture: string, size: number): void {
    if (this.art.texture.key !== texture) this.art.setTexture(texture);
    this.size = size;
    this.drawRing();
  }

  destroy(): void {
    this.art.destroy();
    this.ring.destroy();
    this.plate.destroy();
  }

  setColor(color: string): void {
    if (color === this.color) return;
    this.color = color;
    this.drawFlag();
  }

  /** Garde les noms à taille constante ; les villes grandissent moins vite que le terrain. */
  setZoom(zoom: number): void {
    this.shown = !this.hidden && (this.isSeat || zoom >= DETAIL.settlement);
    this.art.setVisible(this.shown && (zoom >= ART_MIN_ZOOM || this.settlement.type === "capital"));
    this.ring.setVisible(this.shown);
    const artScale = this.artScale(zoom);
    const { y } = this.settlement.position;
    this.art.setDisplaySize(this.size * artScale, this.size * artScale);
    this.ring.setScale(artScale).setY(y + this.size * 0.3 * artScale);
    this.plate.setScale(1 / zoom);
    this.plate.setPosition(this.settlement.position.x + this.spot(zoom).x / zoom, y + this.spot(zoom).y / zoom);
  }

  /** Décalage de la plaque, en pixels CSS : sous la ville, puis au-dessus, puis de chaque côté. */
  private spot(zoom: number, choice = this.side): Point {
    const reach = this.size * this.artScale(zoom) * zoom;
    const beside = reach * 0.42 + this.plateWidth / 2 + 4;
    return [{ x: 0, y: reach * 0.4 + this.plateHeight / 2 + 2 }, { x: 0, y: -reach * 0.42 - this.plateHeight / 2 - 2 }, { x: beside, y: 0 }, { x: -beside, y: 0 }][choice]!;
  }

  /** Places possibles du nom à l'écran, de la meilleure à la moins bonne : une ville serrée contre une autre garde le sien. */
  labelBoxes(zoom: number): LabelBox[] {
    const { x, y } = this.settlement.position;
    return SIDES.map((choice) => {
      const spot = this.spot(zoom, choice);
      return { x: x * zoom + spot.x, y: y * zoom + spot.y, width: this.plateWidth + 6, height: this.plateHeight + 4 };
    });
  }

  /** Pose le nom à la place retenue, ou l'efface (-1). */
  placeLabel(choice: number, zoom: number): void {
    this.side = Math.max(0, choice);
    this.setLabelVisible(choice !== -1);
    this.setZoom(zoom);
  }

  /** Distance entre la ville et le bas de sa plaque, en pixels CSS. */
  foot(zoom: number): number {
    return this.shown ? this.size * 0.4 * this.artScale(zoom) * zoom + this.plateHeight + 2 : 0;
  }

  /** Emprise de l'illustration à l'écran. */
  artBox(zoom: number): LabelBox {
    const { x, y } = this.settlement.position;
    const size = this.size * this.artScale(zoom) * zoom;
    return { x: x * zoom, y: y * zoom, width: size * 0.8, height: size * 0.7 };
  }

  get isArtShown(): boolean {
    return this.art.visible;
  }

  /** Le nom s'efface quand un voisin plus important occupe déjà la place. */
  setLabelVisible(visible: boolean): void {
    this.plate.setVisible(visible);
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
    if (!this.shown) return null;
    const { x, y } = this.settlement.position;
    const dx = Math.abs(world.x - x) * zoom;
    const onPlate =
      this.plate.visible &&
      Math.abs(world.x - this.plate.x) * zoom <= this.plateWidth / 2 &&
      Math.abs(world.y - this.plate.y) * zoom <= this.plateHeight / 2 + 4;
    const distance = Math.hypot(dx, (world.y - y) * zoom);
    const radius = Math.max(MIN_TOUCH_RADIUS, this.size * 0.42 * this.artScale(zoom) * zoom);
    return onPlate || distance <= radius ? distance : null;
  }

  private artScale(zoom: number): number {
    return Phaser.Math.Clamp(Math.pow(zoom, -0.45), 0.75, 2);
  }

  private drawFlag(): void {
    const left = -this.plateWidth / 2 + 13;
    this.flag.clear().fillStyle(Phaser.Display.Color.HexStringToColor(this.color).color).lineStyle(1, COLORS.cream, 0.9).fillCircle(left, 0, 4.5).strokeCircle(left, 0, 4.5);
  }

  private drawPlate(): void {
    const { plateWidth: width, plateHeight: height } = this;
    const highlighted = this.selected || this.hovered;
    const isCapital = this.settlement.type === "capital";
    this.plateBackground
      .clear()
      .fillStyle(COLORS.navy, 0.94)
      .fillRoundedRect(-width / 2, -height / 2, width, height, height / 2)
      .lineStyle(highlighted || isCapital ? 2 : 1.25, highlighted || isCapital ? COLORS.goldBright : COLORS.gold)
      .strokeRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    if (isCapital) this.plateBackground.lineStyle(1, COLORS.gold, 0.8).strokeRoundedRect(-width / 2 - 4, -height / 2 - 4, width + 8, height + 8, height / 2 + 4);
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
