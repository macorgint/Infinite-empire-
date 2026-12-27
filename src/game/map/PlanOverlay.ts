import * as Phaser from "phaser";
import type { Point, ProvinceId } from "@/core/types";
import { COLORS } from "../config/constants";
import { ArmyToken, type Anchor } from "./ArmyToken";
import type { LabelBox } from "./labelLayout";
import { MILITARY_COLORS, type MapPlan, type MapSign } from "./mapPlan";

const SIGN_MIN_ZOOM = 0.2;
/** Hauteur des signes au-dessus du nom de la province, en pixels CSS. */
const SIGN_RISE = 34;

interface Places {
  province(id: ProvinceId): Point | undefined;
  camp(id: ProvinceId): Anchor | undefined;
  /** Cols entre deux montagnes : les portes d'une campagne. */
  passes: readonly Point[];
}

/** Armées, trajets et sièges : tout ce qui bouge d'une semaine à l'autre, au-dessus du terrain. */
export class PlanOverlay {
  private readonly lines: Phaser.GameObjects.Graphics;
  private readonly signs: Phaser.GameObjects.Graphics;
  private tokens: ArmyToken[] = [];
  private plan: MapPlan | null = null;
  private selected: string | null = null;
  /** Marche que le joueur étudie, étape par étape, avant de l'ordonner. */
  private planned: readonly ProvinceId[] | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly places: Places,
    private readonly pixelRatio: number,
  ) {
    this.lines = scene.add.graphics().setDepth(6);
    this.signs = scene.add.graphics().setDepth(19);
  }

  show(plan: MapPlan, zoom: number): void {
    this.plan = plan;
    this.tokens.forEach((token) => token.destroy());
    // Les plans de la richesse et du savoir ne gardent que les armées du joueur : il reste lisible.
    const armies = plan.mode === "economic" || plan.mode === "trade" || plan.mode === "technology" ? plan.armies.filter(({ isOwn }) => isOwn) : plan.armies;
    this.tokens = armies.flatMap((army) => {
      const camp = this.places.camp(army.landId);
      return camp ? [new ArmyToken(this.scene, army, camp, this.pixelRatio)] : [];
    });
    this.setZoom(zoom);
  }

  setZoom(zoom: number): void {
    this.tokens.forEach((token) => token.setZoom(zoom));
    this.draw(zoom);
  }

  /** Emprises que les noms doivent éviter. */
  obstacles(zoom: number): LabelBox[] {
    return this.tokens.filter(({ shown }) => shown).map((token) => token.labelBox(zoom));
  }

  /** Armée sous le pointeur. */
  armyAt(point: Point, zoom: number): string | null {
    return this.tokens.find((token) => token.contains(point, zoom))?.army.id ?? null;
  }

  positionOfArmy(id: string): Point | undefined {
    const army = this.plan?.armies.find((other) => other.id === id);
    return army && this.places.province(army.landId);
  }

  select(armyId: string | null, zoom: number): void {
    this.selected = armyId;
    this.draw(zoom);
  }

  preview(path: readonly ProvinceId[] | null, zoom: number): void {
    this.planned = path;
    this.draw(zoom);
  }

  private draw(zoom: number): void {
    const { plan } = this;
    this.lines.clear();
    this.signs.clear();
    if (!plan) return;
    const unit = 1 / zoom;
    if (this.planned) this.march(this.planned.flatMap((id) => this.places.province(id) ?? []), COLORS.cream, unit);
    for (const { id, landId, path, isOwn, isEnemy } of plan.armies) {
      if (id === this.selected) this.halo(landId, unit);
      if (path.length < 2 || !(isOwn || isEnemy)) continue;
      const points = path.flatMap((id) => this.places.province(id) ?? []);
      this.march(points, isOwn ? COLORS.goldBright : Phaser.Display.Color.HexStringToColor(MILITARY_COLORS.enemy).color, unit);
    }
    if (zoom < SIGN_MIN_ZOOM) return;
    if (plan.mode === "military") for (const pass of this.places.passes) this.pass(pass, unit);
    for (const sign of plan.signs) {
      const position = this.places.province(sign.landId);
      if (position) this.sign(sign, position, unit);
    }
  }

  /** L'armée choisie se tient sur un disque doré. */
  private halo(landId: ProvinceId, unit: number): void {
    const camp = this.places.camp(landId);
    if (!camp) return;
    const y = camp.position.y + (camp.drop?.(1 / unit) ?? 30) * unit;
    this.lines.fillStyle(COLORS.goldBright, 0.28).fillEllipse(camp.position.x, y, 130 * unit, 58 * unit).lineStyle(2 * unit, COLORS.goldBright, 0.9).strokeEllipse(camp.position.x, y, 130 * unit, 58 * unit);
  }

  private dashed(from: Point, to: Point, dash: number, gap: number, width: number, color: number, alpha: number): void {
    const length = Phaser.Math.Distance.BetweenPoints(from, to);
    if (length === 0) return;
    const [dx, dy] = [(to.x - from.x) / length, (to.y - from.y) / length];
    this.lines.lineStyle(width, color, alpha);
    for (let start = 0; start < length; start += dash + gap) {
      const end = Math.min(length, start + dash);
      this.lines.lineBetween(from.x + dx * start, from.y + dy * start, from.x + dx * end, from.y + dy * end);
    }
  }

  private march(points: readonly Point[], color: number, unit: number): void {
    for (let index = 1; index < points.length; index++) {
      const [from, to] = [points[index - 1]!, points[index]!];
      this.dashed(from, to, 15 * unit, 6 * unit, 7 * unit, COLORS.navy, 0.7);
      this.dashed(from, to, 15 * unit, 6 * unit, 3.5 * unit, color, 1);
    }
    const [end, previous] = [points.at(-1), points.at(-2)];
    if (!end || !previous) return;
    const angle = Math.atan2(end.y - previous.y, end.x - previous.x);
    const corner = (turn: number, reach: number) => new Phaser.Math.Vector2(end.x + Math.cos(angle + turn) * reach * unit, end.y + Math.sin(angle + turn) * reach * unit);
    const [tip, left, right] = [corner(0, 11), corner(2.5, 12), corner(-2.5, 12)];
    this.lines.fillStyle(color).fillTriangle(tip.x, tip.y, left.x, left.y, right.x, right.y).lineStyle(1.5 * unit, COLORS.navy).strokeTriangle(tip.x, tip.y, left.x, left.y, right.x, right.y);
  }

  /** Deux versants et le passage au milieu. */
  private pass({ x, y }: Point, unit: number): void {
    const { signs } = this;
    signs.fillStyle(COLORS.navy, 0.85).fillCircle(x, y, 9.5 * unit).lineStyle(1.4 * unit, COLORS.cream, 0.9).strokeCircle(x, y, 9.5 * unit);
    signs.fillStyle(COLORS.cream);
    for (const side of [-1, 1]) signs.fillTriangle(x + side * 7 * unit, y + 4 * unit, x + side * 4.4 * unit, y - 5 * unit, x + side * 1.6 * unit, y + 4 * unit);
  }

  private sign({ kind, level }: MapSign, { x, y }: Point, unit: number): void {
    const top = y - SIGN_RISE * unit;
    const { signs } = this;
    if (kind === "fort") {
      for (let index = 0; index < level; index++) {
        const left = x + (index - (level - 1) / 2) * 13 * unit;
        signs.fillStyle(COLORS.navy, 0.9).fillRect(left - 5.5 * unit, top - 5 * unit, 11 * unit, 11 * unit).fillStyle(COLORS.goldBright);
        signs.fillRect(left - 4 * unit, top - unit, 8 * unit, 5.5 * unit);
        for (const tooth of [-4, -1.2, 1.6]) signs.fillRect(left + tooth * unit, top - 3.6 * unit, 2.3 * unit, 3 * unit);
      }
      return;
    }
    if (kind === "monument") {
      // Un obélisque doré sur son socle.
      const ink = COLORS.navy;
      signs.fillStyle(ink, 0.92).fillCircle(x, top, 11 * unit).lineStyle(1.6 * unit, COLORS.goldBright).strokeCircle(x, top, 11 * unit);
      signs.fillStyle(COLORS.goldBright).fillTriangle(x, top - 8 * unit, x - 2.6 * unit, top - 4 * unit, x + 2.6 * unit, top - 4 * unit).fillRect(x - 2.2 * unit, top - 4 * unit, 4.4 * unit, 8 * unit).fillRect(x - 5 * unit, top + 4 * unit, 10 * unit, 2.4 * unit);
      return;
    }
    const isRevolt = kind === "revolt";
    signs.fillStyle(isRevolt ? 0x7a1420 : COLORS.navy, 0.95).fillCircle(x, top, 13 * unit).lineStyle(2 * unit, isRevolt ? 0xffb27a : 0xe06a55).strokeCircle(x, top, 13 * unit);
    if (isRevolt) {
      signs.fillStyle(0xffb27a).fillTriangle(x, top - 9 * unit, x - 6 * unit, top + 6 * unit, x + 6 * unit, top + 6 * unit).fillStyle(0x7a1420).fillTriangle(x, top - unit, x - 2.6 * unit, top + 6 * unit, x + 2.6 * unit, top + 6 * unit);
      return;
    }
    // Deux lames croisées : siège ou occupation.
    signs.lineStyle(2.4 * unit, COLORS.cream).lineBetween(x - 6 * unit, top - 6 * unit, x + 6 * unit, top + 6 * unit).lineBetween(x + 6 * unit, top - 6 * unit, x - 6 * unit, top + 6 * unit);
  }
}
