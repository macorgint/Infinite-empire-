import * as Phaser from "phaser";
import type { CultureId, Point, TransportId } from "@/core/types";
import { paintVehicle } from "./cityArt";
import type { ConvoyPlan } from "./civicPlan";

const MIN_ZOOM = 0.17;
/** En deçà, seule la voiture de tête reste : un point clair sur la route. */
const CONVOY_ZOOM = 0.42;
/** Largeur d'une case, pour traduire l'écart entre deux voitures en part de trajet. */
const STEP = 111;

interface Convoy {
  plan: ConvoyPlan;
  /** Place animée sur le tracé ; elle rejoint celle du jour pendant que le jour passe. */
  motion: { at: number };
  wagons: Phaser.GameObjects.Image[];
  mark: Phaser.GameObjects.Graphics;
}

/** Point et sens d'un tracé, à une place donnée. Le virage est arrondi comme la route peinte. */
function along(points: readonly Point[], at: number): { x: number; y: number; dx: number; dy: number } {
  const place = Phaser.Math.Clamp(at, 0, points.length - 1);
  const spot = (value: number): Point => {
    const near = Phaser.Math.Clamp(Math.round(value), 0, points.length - 1);
    const here = points[near]!;
    const [before, after] = [points[near - 1], points[near + 1]];
    const from = Math.floor(value);
    if (!before || !after) { const [a, b] = [points[Phaser.Math.Clamp(from, 0, points.length - 1)]!, points[Math.min(points.length - 1, from + 1)]!]; const share = value - from; return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }; }
    const t = value - near + 0.5;
    const [ax, ay, bx, by] = [(before.x + here.x) / 2, (before.y + here.y) / 2, (here.x + after.x) / 2, (here.y + after.y) / 2];
    return { x: (1 - t) ** 2 * ax + 2 * (1 - t) * t * here.x + t ** 2 * bx, y: (1 - t) ** 2 * ay + 2 * (1 - t) * t * here.y + t ** 2 * by };
  };
  const [point, a, b] = [spot(place), spot(Math.max(0, place - 0.08)), spot(Math.min(points.length - 1, place + 0.08))];
  return { ...point, dx: b.x - a.x, dy: b.y - a.y };
}

/** Convois de l'empire et des royaumes voisins : chaque voiture suit la route, celle de tête en premier. */
export class ConvoyLayer {
  private readonly convoys = new Map<string, Convoy>();
  private selected: string | null = null;
  private zoom = 1;

  constructor(private readonly scene: Phaser.Scene, private readonly reducedMotion: boolean) {}

  /** `pace` : durée d'un jour à l'écran, en millisecondes ; nulle quand le temps est arrêté. */
  show(plans: readonly ConvoyPlan[], pace: number | null): void {
    const alive = new Set(plans.map(({ id }) => id));
    for (const [id, convoy] of this.convoys) if (!alive.has(id)) this.drop(id, convoy);
    for (const plan of plans) {
      const known = this.convoys.get(plan.id);
      const isSame = known && known.plan.length === plan.length && known.plan.transport === plan.transport && known.plan.points.length === plan.points.length && known.plan.points[0]!.x === plan.points[0]!.x && known.plan.points.at(-1)!.x === plan.points.at(-1)!.x;
      if (known && !isSame) this.drop(plan.id, known);
      const convoy = known && isSame ? known : this.create(plan);
      convoy.plan = plan;
      this.scene.tweens.killTweensOf(convoy.motion);
      if (this.reducedMotion || pace === null || Math.abs(convoy.motion.at - plan.at) > 6) convoy.motion.at = plan.at;
      else if (convoy.motion.at !== plan.at) this.scene.tweens.add({ targets: convoy.motion, at: plan.at, duration: Math.min(1_600, pace * 1.08), ease: "Linear", onUpdate: () => this.place(convoy) });
      this.place(convoy);
    }
  }

  setZoom(zoom: number): void {
    this.zoom = zoom;
    for (const convoy of this.convoys.values()) this.place(convoy);
  }

  select(id: string | null): void {
    this.selected = id;
    for (const convoy of this.convoys.values()) this.place(convoy);
  }

  /** Tracé suivi par une caravane ou par une route : le chemin entier s'éclaire quand on la choisit. */
  pathOf(id: string): readonly Point[] | null {
    for (const { plan } of this.convoys.values()) if (plan.id === id || plan.routeId === id) return plan.points;
    return null;
  }

  positionOf(id: string): Point | undefined {
    const convoy = this.convoys.get(id);
    return convoy && along(convoy.plan.points, convoy.motion.at);
  }

  pick(point: Point): ConvoyPlan | null {
    if (this.zoom < MIN_ZOOM) return null;
    let nearest: { plan: ConvoyPlan; distance: number } | null = null;
    for (const { plan, wagons } of this.convoys.values()) for (const { x, y, visible } of wagons) {
      const distance = visible ? Math.hypot(point.x - x, point.y - y) * this.zoom : Infinity;
      if (distance < 17 && distance < (nearest?.distance ?? Infinity)) nearest = { plan, distance };
    }
    return nearest?.plan ?? null;
  }

  private drop(id: string, { motion, wagons, mark }: Convoy): void {
    this.scene.tweens.killTweensOf(motion);
    for (const wagon of wagons) wagon.destroy();
    mark.destroy();
    this.convoys.delete(id);
  }

  private create(plan: ConvoyPlan): Convoy {
    const wagons = Array.from({ length: plan.length }, (_, rank) => this.scene.add.image(0, 0, this.textureOf(plan.transport, rank === 0, plan.owner === "foreign" ? plan.culture : null)).setDepth(18 - rank * 0.01));
    const convoy: Convoy = { plan, motion: { at: plan.at }, wagons, mark: this.scene.add.graphics().setDepth(17.8) };
    this.convoys.set(plan.id, convoy);
    return convoy;
  }

  private place({ plan, motion, wagons, mark }: Convoy): void {
    const isShown = this.zoom >= MIN_ZOOM && (plan.isMoving || this.zoom >= CONVOY_ZOOM);
    // La voiture garde une taille lisible de loin et grandit doucement de près.
    const width = Phaser.Math.Clamp(24 + this.zoom * 12, 26, 48) / this.zoom;
    const gap = (width * 0.86) / STEP;
    wagons.forEach((wagon, rank) => {
      wagon.setVisible(isShown && (rank === 0 || this.zoom >= CONVOY_ZOOM));
      if (!wagon.visible) return;
      // Au dépôt, le convoi attend le long de sa route.
      const at = plan.isMoving ? motion.at - plan.direction * gap * rank : 0.42 + gap * (wagons.length - 1 - rank);
      const { x, y, dx, dy } = along(plan.points, at);
      const isLeft = dx * plan.direction < 0;
      const slope = dx === 0 ? 0 : Math.atan2(dy, Math.abs(dx)) * (dx < 0 ? -1 : 1);
      wagon.setPosition(x, y - (plan.transport === "air" ? 26 : 8)).setDisplaySize(width, width * 0.75).setFlipX(isLeft).setRotation(Phaser.Math.Clamp(slope, -0.5, 0.5) * 0.6);
    });
    mark.clear();
    const lead = wagons[0];
    if (!lead?.visible) return;
    const unit = 1 / this.zoom;
    if (plan.id === this.selected || plan.routeId === this.selected) mark.fillStyle(0xf0d38a, 0.35).fillEllipse(lead.x, lead.y + width * 0.24, width * 1.5, width * 0.62).lineStyle(2 * unit, 0xf0d38a).strokeEllipse(lead.x, lead.y + width * 0.24, width * 1.5, width * 0.62);
    // Une pastille dit à qui appartient le convoi ; elle vire au rouge s'il est retenu.
    const [px, py] = [lead.x, lead.y - width * 0.46];
    mark.fillStyle(0x101d38, 0.95).fillCircle(px, py, 4.6 * unit).fillStyle(plan.isTroubled ? 0xf0604a : Phaser.Display.Color.HexStringToColor(plan.color).color).fillCircle(px, py, 3.1 * unit);
  }

  private textureOf(transport: TransportId, isLead: boolean, foreign: CultureId | null): string {
    const key = `convoy-${foreign ?? transport}-${isLead ? "lead" : "wagon"}`;
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paintVehicle(transport, isLead, foreign));
    return key;
  }
}
