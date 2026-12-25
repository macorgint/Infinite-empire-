import * as Phaser from "phaser";
import type { JournalLink, Point } from "@/core/types";
import { COLORS, MAP_FONT } from "../config/constants";
import type { PlacePlan, TravellerPlan } from "./livePlan";

const RADIUS = 14;
const COLOR = { expedition: 0x6ccac0, caravan: 0xf0d38a, covert: 0xb48ad8 } as const;
const PLACE = { mystery: 0x6ccac0, discovery: 0xf0d38a, post: 0xf6ead0 } as const;
const MIN_ZOOM = { traveller: 0.16, name: 0.5, mystery: 0.2, discovery: 0.55, post: 0.4 } as const;

interface Token {
  plan: TravellerPlan;
  box: Phaser.GameObjects.Container;
  name: Phaser.GameObjects.Text;
}

/** Expéditions et caravanes en route, leur trajet, et les lieux que l'empire a tirés de l'ombre. */
export class TravellerLayer {
  private readonly lines: Phaser.GameObjects.Graphics;
  private readonly tokens = new Map<string, Token>();
  private places: { plan: PlacePlan; box: Phaser.GameObjects.Container }[] = [];
  private placeSignature = "";
  private zoom = 1;

  constructor(private readonly scene: Phaser.Scene, private readonly pixelRatio: number, private readonly reducedMotion: boolean) {
    this.lines = scene.add.graphics().setDepth(6.2);
  }

  show(travellers: readonly TravellerPlan[], places: readonly PlacePlan[]): void {
    const alive = new Set(travellers.map(({ id }) => id));
    for (const [id, { box }] of this.tokens) {
      if (alive.has(id)) continue;
      box.destroy();
      this.tokens.delete(id);
    }
    for (const plan of travellers) {
      const token = this.tokens.get(plan.id);
      if (!token) {
        this.tokens.set(plan.id, this.createToken(plan));
        continue;
      }
      token.plan = plan;
      const { x, y } = plan.position;
      if (token.box.x === x && token.box.y === y) continue;
      this.scene.tweens.killTweensOf(token.box);
      if (this.reducedMotion) token.box.setPosition(x, y);
      else this.scene.tweens.add({ targets: token.box, x, y, duration: 700, ease: "Sine.easeInOut" });
    }
    const signature = places.map(({ id, kind }) => `${kind}${id}`).join();
    if (signature !== this.placeSignature) {
      this.placeSignature = signature;
      for (const { box } of this.places) box.destroy();
      this.places = places.map((plan) => ({ plan, box: this.createPlace(plan) }));
    }
    this.setZoom(this.zoom);
  }

  setZoom(zoom: number): void {
    this.zoom = zoom;
    for (const { box, name } of this.tokens.values()) {
      box.setScale(1 / zoom).setVisible(zoom >= MIN_ZOOM.traveller);
      name.setVisible(zoom >= MIN_ZOOM.name);
    }
    for (const { plan, box } of this.places) box.setScale(1 / zoom).setVisible(zoom >= MIN_ZOOM[plan.kind]);
    this.drawPaths();
  }

  /** Appui sur une caravane : sa route s'ouvre sur place. */
  pickRoute(point: Point): string | null {
    for (const { box, plan } of this.tokens.values()) if (plan.kind === "caravan" && box.visible && Math.hypot(point.x - box.x, point.y - box.y) * this.zoom <= RADIUS + 6) return plan.id;
    return null;
  }

  pick(point: Point): JournalLink | null {
    for (const { box, plan } of this.tokens.values()) if (box.visible && Math.hypot(point.x - box.x, point.y - box.y) * this.zoom <= RADIUS + 6) return plan.link;
    return null;
  }

  private drawPaths(): void {
    const unit = 1 / this.zoom;
    this.lines.clear();
    if (this.zoom < MIN_ZOOM.traveller) return;
    for (const { plan: { path, travelled, kind, isReturning } } of this.tokens.values()) {
      // Une caravane suit le tracé de sa route, déjà dessiné avec son état.
      if (kind === "caravan") continue;
      const color = COLOR[kind];
      path.slice(1).forEach((to, rank) => {
        const from = path[rank]!;
        const isDone = rank < travelled || isReturning;
        this.lines.lineStyle(5 * unit, COLORS.navy, isDone ? 0.5 : 0.35).lineBetween(from.x, from.y, to.x, to.y);
        if (isDone) this.lines.lineStyle(2.4 * unit, color, 0.95).lineBetween(from.x, from.y, to.x, to.y);
        // Le chemin à venir se lit en pointillés.
        else for (const share of [0.12, 0.45, 0.78]) this.lines.lineStyle(2.4 * unit, color, 0.8).lineBetween(from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share, from.x + (to.x - from.x) * (share + 0.14), from.y + (to.y - from.y) * (share + 0.14));
      });
      const end = path.at(-1);
      if (end) this.lines.lineStyle(2 * unit, color, 0.9).strokeCircle(end.x, end.y, 9 * unit).fillStyle(color, 0.8).fillCircle(end.x, end.y, 3 * unit);
    }
  }

  private text(value: string, y: number): Phaser.GameObjects.Text {
    return this.scene.add.text(0, y, value, { fontFamily: `${MAP_FONT}, serif`, fontSize: "13px", color: "#f6ead0", stroke: "#101d38", strokeThickness: 4 }).setOrigin(0.5, 0).setResolution(this.pixelRatio);
  }

  private createToken(plan: TravellerPlan): Token {
    const color = COLOR[plan.kind];
    const art = this.scene.add.graphics().fillStyle(COLORS.navy, 0.96).fillCircle(0, 0, RADIUS).lineStyle(2, color).strokeCircle(0, 0, RADIUS);
    if (plan.kind === "expedition") {
      // Une aiguille de boussole.
      art.fillStyle(color).fillTriangle(0, -9, 3.6, 0, -3.6, 0).fillStyle(COLORS.cream, 0.85).fillTriangle(0, 9, 3.6, 0, -3.6, 0);
    } else if (plan.kind === "caravan") {
      art.fillStyle(color).fillRect(-7, -4, 14, 7).fillStyle(COLORS.cream).fillCircle(-4, 5, 2.4).fillCircle(4, 5, 2.4);
    } else {
      art.fillStyle(color).fillEllipse(0, 0, 17, 9).fillStyle(COLORS.navy).fillCircle(0, 0, 3);
    }
    const name = this.text(plan.name, RADIUS + 2);
    const box = this.scene.add.container(plan.position.x, plan.position.y, [art, name]).setDepth(21.5);
    return { plan, box, name };
  }

  private createPlace({ kind, name, position }: PlacePlan): Phaser.GameObjects.Container {
    const color = PLACE[kind];
    const size = kind === "mystery" ? 13 : 9;
    const art = this.scene.add.graphics();
    const diamond = (reach: number) => [new Phaser.Math.Vector2(0, -reach), new Phaser.Math.Vector2(reach * 0.78, 0), new Phaser.Math.Vector2(0, reach), new Phaser.Math.Vector2(-reach * 0.78, 0)];
    if (kind === "mystery") art.fillStyle(color, 0.22).fillPoints(diamond(size + 9), true);
    art.fillStyle(COLORS.navy, 0.95).fillPoints(diamond(size + 3), true).lineStyle(1.8, color).strokePoints(diamond(size + 1), true, true).fillStyle(color).fillPoints(diamond(size - 6), true);
    return this.scene.add.container(position.x, position.y - 26, kind === "mystery" ? [art, this.text(name, size + 4)] : [art]).setDepth(18.5);
  }
}
