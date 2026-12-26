import type * as Phaser from "phaser";
import type { DepositId, Point, ProvinceId, TileId } from "@/core/types";
import { tileAt, tileId } from "@/core/world/hex";
import { DETAIL } from "../config/constants";
import type { LabelBox } from "./labelLayout";
import type { DepositPlan, MapMode, MapPlan } from "./mapPlan";
import { iconKey, paintIcon, type IconLook } from "./resourceIcons";

/** Taille d'un symbole à l'écran, en pixels CSS : plus grand dans le plan des ressources. */
const SIZE = { resources: 34, other: 27, summary: 27 } as const;
/** Hors du plan des ressources, les gisements n'apparaissent que de près. */
const QUIET_ZOOM = 0.85;
const QUIET_MODES: ReadonlySet<MapMode> = new Set(["political", "terrain", "economic", "exploration", "trade"]);
/** Symboles au plus dans le résumé d'une province. */
const SUMMARY = 3;

interface Mark {
  image: Phaser.GameObjects.Image;
  position: Point;
  /** Écart à l'écran, en pixels CSS. */
  offset: Point;
  size: number;
  /** Gisement précis, ou province résumée. */
  target: { tile: TileId } | { province: ProvinceId };
}

/**
 * Gisements connus. De près, un symbole par gisement ; de loin, dans le plan des ressources,
 * les principales richesses de chaque province ; dans les autres plans, rien qui encombre.
 */
export class DepositLayer {
  private near: Mark[] = [];
  private far: Mark[] = [];
  private plan: MapPlan | null = null;
  private signature = "";

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly labelOf: (id: ProvinceId) => Point | undefined,
    /** Vrai si une ville occupe le centre de la case. */
    private readonly isSettled: (tile: TileId) => boolean,
  ) {}

  show(plan: MapPlan, zoom: number): void {
    this.plan = plan;
    const signature = [plan.mode, plan.showsDeposits, plan.unsurveyed.join(), ...plan.deposits.map(({ id, state, position }) => `${id}${state}${Number(this.isSettled(tileId(tileAt(position.x, position.y))))}`)].join("|");
    if (signature !== this.signature) {
      this.signature = signature;
      for (const { image } of [...this.near, ...this.far]) image.destroy();
      const isResources = plan.showsDeposits;
      this.near = isResources || QUIET_MODES.has(plan.mode) ? plan.deposits.map((deposit) => this.createMark(deposit, isResources)) : [];
      this.far = isResources ? this.summaries(plan) : [];
    }
    this.setZoom(zoom);
  }

  /** Un ouvrage vient de prendre une case : le symbole de son gisement se range à côté. */
  refresh(zoom: number): void {
    if (this.plan) this.show(this.plan, zoom);
  }

  setZoom(zoom: number): void {
    const isResources = this.plan?.showsDeposits ?? false;
    const showNear = zoom >= (isResources ? DETAIL.deposit : QUIET_ZOOM);
    for (const [marks, visible] of [[this.near, showNear], [this.far, !showNear]] as const) {
      for (const { image, position, offset, size } of marks) {
        image.setVisible(visible);
        if (visible) image.setDisplaySize(size / zoom, size / zoom).setPosition(position.x + offset.x / zoom, position.y + offset.y / zoom);
      }
    }
  }

  /** Emprises que les noms doivent éviter. */
  obstacles(zoom: number): LabelBox[] {
    if (!this.plan?.showsDeposits) return [];
    return this.shown().map(({ position, offset, size }) => ({ x: position.x * zoom + offset.x, y: position.y * zoom + offset.y, width: size, height: size }));
  }

  /** Case ou province du symbole sous le pointeur. */
  pick(point: Point, zoom: number): Mark["target"] | null {
    const mark = this.shown().find(({ position, offset, size }) =>
      Math.hypot((point.x - position.x) * zoom - offset.x, (point.y - position.y) * zoom - offset.y) <= size / 2);
    return mark?.target ?? null;
  }

  private shown(): Mark[] {
    return [this.near, this.far].filter((marks) => marks[0]?.image.visible).flat();
  }

  private createMark(deposit: DepositPlan, isResources: boolean): Mark {
    const tile = tileId(tileAt(deposit.position.x, deposit.position.y));
    const isShared = this.isSettled(tile);
    return {
      image: this.image(deposit, isResources ? 1 : 0.94),
      position: isShared ? { x: deposit.position.x + 34, y: deposit.position.y - 34 } : deposit.position,
      offset: { x: 0, y: 0 },
      size: isResources ? SIZE.resources : SIZE.other,
      target: { tile },
    };
  }

  /** Les trois plus belles richesses de chaque province, et un « ? » là où personne n'a cherché. */
  private summaries({ deposits, unsurveyed }: MapPlan): Mark[] {
    const byLand = new Map<ProvinceId, Map<DepositPlan["kind"], DepositPlan>>();
    for (const deposit of deposits) {
      const kinds = byLand.get(deposit.landId) ?? new Map<DepositPlan["kind"], DepositPlan>();
      const best = kinds.get(deposit.kind);
      if (!best || best.richness < deposit.richness) kinds.set(deposit.kind, deposit);
      byLand.set(deposit.landId, kinds);
    }
    for (const id of unsurveyed) if (!byLand.has(id)) byLand.set(id, new Map());
    const hidden = new Set(unsurveyed);
    const weight = { common: 0, uncommon: 25, rare: 60, legendary: 90 } as const;
    return [...byLand].flatMap(([province, kinds]) => {
      const position = this.labelOf(province);
      if (!position) return [];
      const best = [...kinds.values()].sort((a, b) => b.richness + weight[b.rarity] - a.richness - weight[a.rarity]).slice(0, hidden.has(province) ? SUMMARY - 1 : SUMMARY);
      const looks: IconLook[] = best.map(({ kind, rarity, state }) => ({ kind, rarity, state: state === "active" ? "discovered" : state, richness: null }));
      if (hidden.has(province)) looks.push({ kind: "unknown", rarity: "common", richness: null, state: "discovered" });
      return looks.map((look, rank): Mark => ({
        image: this.image(look, 1),
        position,
        offset: { x: (rank - (looks.length - 1) / 2) * (SIZE.summary - 3), y: 0 },
        size: SIZE.summary,
        target: { province },
      }));
    });
  }

  private image(look: IconLook & { id?: DepositId }, alpha: number): Phaser.GameObjects.Image {
    const key = iconKey(look);
    if (!this.scene.textures.exists(key)) this.scene.textures.addCanvas(key, paintIcon(look));
    return this.scene.add.image(0, 0, key).setDepth(this.plan?.showsDeposits ? 20.5 : 8).setAlpha(alpha);
  }
}
