import * as Phaser from "phaser";
import type { World } from "@/core/types";
import { TILES } from "../config/constants";
import { GroundPool } from "./ground/GroundPool";
import type { MapPainter } from "./MapPainter";

export interface VisibleArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Emprise d'une tuile et finesse de sa texture. */
export interface TileFrame {
  level: number;
  /** Coin de la texture, bord caché compris, en unités du monde. */
  x: number;
  y: number;
  /** Unités du monde par pixel. */
  step: number;
}

interface TileId {
  key: string;
  level: number;
  column: number;
  row: number;
}

interface Tile extends TileId {
  image: Phaser.GameObjects.Image;
  /** Plan politique, posé sur le terrain et repeint seul quand il change. */
  plan: Phaser.GameObjects.Image;
  planVersion: number;
  lastSeen: number;
  shownAt: number;
}

type Pixels = Uint8ClampedArray<ArrayBuffer>;

let nextLayer = 1;

const tileSize = (level: number) => TILES.baseSize / 2 ** level;
const tileStep = (level: number) => tileSize(level) / (TILES.texture - TILES.gutter * 2);

/**
 * Le terrain de la carte, en tuiles de plusieurs finesses. Le niveau le plus grossier couvre
 * toujours le monde ; les tuiles fines s'y posent en fondu dès qu'elles sont prêtes, si bien
 * que la carte n'est jamais vide et redevient nette à chaque zoom.
 */
export class TileLayer {
  private readonly prefix = `tiles-${nextLayer++}`;
  private readonly tiles = new Map<string, Tile>();
  private readonly pending = new Set<string>();
  /** Sols calculés, en attente de leur décor. */
  private readonly grounds: { tile: TileId; pixels: Pixels }[] = [];
  private readonly pool: GroundPool;
  private readonly baseCount: number;
  private painting: { tile: TileId; steps: Generator<void, HTMLCanvasElement> } | null = null;
  private clock = 0;
  private isReady = false;
  private planVersion = 1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly painter: MapPainter,
    private readonly world: World,
    private readonly pixelRatio: number,
    private readonly reducedMotion: boolean,
    /** Appelé quand le monde entier est couvert une première fois. */
    private readonly onReady: () => void,
  ) {
    this.pool = new GroundPool(world);
    this.baseCount = this.count(0).columns * this.count(0).rows;
  }

  /** Le plan politique a changé : chaque tuile visible reprend le sien, sans toucher au terrain. */
  refreshPlan(): void {
    this.planVersion++;
  }

  /** À appeler à chaque image. */
  update(area: VisibleArea, zoom: number): void {
    this.clock++;
    const target = this.levelFor(zoom);
    const wanted = this.wantedTiles(area, target);
    this.request(wanted);
    this.paintNext(wanted);

    const targetTiles = this.tilesIn(area, target);
    const now = this.scene.time.now;
    const isCovered = targetTiles.every(({ key }) => {
      const tile = this.tiles.get(key);
      return tile !== undefined && now - tile.shownAt >= TILES.fade;
    });
    let visible = 0;
    for (const tile of this.tiles.values()) {
      const { image, plan, level } = tile;
      // Tant que le niveau voulu n'est pas complet, les autres comblent les vides.
      const isShown = level === target || !isCovered;
      image.setVisible(isShown);
      plan.setVisible(isShown);
      if (!isShown) continue;
      if (level > 0) {
        const alpha = this.reducedMotion ? 1 : Phaser.Math.Clamp((now - tile.shownAt) / TILES.fade, 0, 1);
        image.setAlpha(alpha);
        plan.setAlpha(alpha);
      }
      if (tile.lastSeen === this.clock) visible++;
    }
    this.repaintPlans(target);
    this.evict(this.baseCount + visible + TILES.spare);
  }

  /** Quelques tuiles par image : un plan entier change en un instant sans figer la carte. */
  private repaintPlans(target: number): void {
    const deadline = performance.now() + TILES.budget;
    const stale = [...this.tiles.values()].filter(({ planVersion, image }) => image.visible && planVersion !== this.planVersion);
    stale.sort((a, b) => Number(b.level === target) - Number(a.level === target) || b.lastSeen - a.lastSeen);
    for (const tile of stale) {
      this.paintPlan(tile);
      if (performance.now() > deadline) return;
    }
  }

  private paintPlan(tile: Tile): void {
    const key = `${tile.key}-plan`;
    const canvas = this.painter.plan(this.frame(tile));
    const next = this.placeImage(tile, `${key}-${this.planVersion}`, canvas, 0.1).setAlpha(tile.plan.alpha).setVisible(tile.plan.visible);
    this.dropImage(tile.plan);
    tile.plan = next;
    tile.planVersion = this.planVersion;
  }

  destroy(): void {
    this.pool.destroy();
    this.painting = null;
    this.grounds.length = 0;
    for (const tile of [...this.tiles.values()]) this.release(tile);
  }

  private count(level: number): { columns: number; rows: number } {
    const { columns, rows, cellSize } = this.world;
    return {
      columns: Math.ceil((columns * cellSize) / tileSize(level)),
      rows: Math.ceil((rows * cellSize) / tileSize(level)),
    };
  }

  /** Niveau le plus grossier qui reste net sur cet écran. */
  private levelFor(zoom: number): number {
    const { standard, dense } = TILES.sharpness;
    const density = zoom * this.pixelRatio * (this.pixelRatio > 1.25 ? dense : standard);
    for (let level = 0; level < TILES.levels - 1; level++) {
      // Une faible marge évite de charger un niveau entier pour un écart invisible.
      if (1.04 / tileStep(level) >= density) return level;
    }
    return TILES.levels - 1;
  }

  private tilesIn(area: VisibleArea, level: number): TileId[] {
    const size = tileSize(level);
    const { columns, rows } = this.count(level);
    const middle = { x: (area.left + area.right) / 2 / size - 0.5, y: (area.top + area.bottom) / 2 / size - 0.5 };
    const tiles: TileId[] = [];
    const lastRow = Math.min(rows - 1, Math.floor(area.bottom / size));
    const lastColumn = Math.min(columns - 1, Math.floor(area.right / size));
    for (let row = Math.max(0, Math.floor(area.top / size)); row <= lastRow; row++) {
      for (let column = Math.max(0, Math.floor(area.left / size)); column <= lastColumn; column++) {
        tiles.push({ key: `${this.prefix}-${level}-${column}-${row}`, level, column, row });
      }
    }
    const distance = ({ column, row }: TileId) => Math.hypot(column - middle.x, row - middle.y);
    return tiles.sort((a, b) => distance(a) - distance(b));
  }

  /** Tuiles manquantes par ordre de priorité : le fond, un aperçu à mi-finesse, puis le niveau voulu. */
  private wantedTiles(area: VisibleArea, target: number): TileId[] {
    const world = { left: 0, top: 0, right: this.world.columns * this.world.cellSize - 1, bottom: this.world.rows * this.world.cellSize - 1 };
    const wanted = this.isReady ? [] : this.tilesIn(world, 0);
    const goal = this.tilesIn(area, target);
    const isMissing = ({ key }: TileId) => !this.tiles.has(key);
    if (target > 1 && goal.filter(isMissing).length > goal.length / 2) wanted.push(...this.tilesIn(area, target - 1));
    wanted.push(...goal);
    return wanted.filter((tile) => {
      const known = this.tiles.get(tile.key);
      if (known) known.lastSeen = this.clock;
      return !known;
    });
  }

  private request(wanted: readonly TileId[]): void {
    for (const tile of wanted) {
      if (!this.pool.isIdle) return;
      if (this.pending.has(tile.key)) continue;
      this.pending.add(tile.key);
      const { x, y, step } = this.frame(tile);
      this.pool.paint({ x, y, step, width: TILES.texture, height: TILES.texture }, (pixels) =>
        this.grounds.push({ tile, pixels }),
      );
    }
  }

  private frame({ level, column, row }: TileId): TileFrame {
    const size = tileSize(level);
    const step = tileStep(level);
    return { level, step, x: column * size - TILES.gutter * step, y: row * size - TILES.gutter * step };
  }

  /** Ajoute le décor des sols reçus, par petites étapes réparties sur plusieurs images. */
  private paintNext(wanted: readonly TileId[]): void {
    const deadline = performance.now() + TILES.budget;
    do {
      if (!this.painting) {
        const next = this.grounds.shift();
        if (!next) return;
        // Une tuile sortie de l'écran entre-temps ne vaut plus la peine d'être finie.
        if (!wanted.some(({ key }) => key === next.tile.key)) {
          this.pending.delete(next.tile.key);
          continue;
        }
        this.painting = { tile: next.tile, steps: this.painter.tile(this.frame(next.tile), next.pixels) };
      }
      const step = this.painting.steps.next();
      if (step.done) {
        this.show(this.painting.tile, step.value);
        this.painting = null;
      }
    } while (performance.now() < deadline);
  }

  private show(tile: TileId, canvas: HTMLCanvasElement): void {
    const { key, level } = tile;
    const image = this.placeImage(tile, key, canvas, 0);
    // Une tuile plus fine couvre le terrain et le plan de celle qu'elle remplace.
    const plan = this.placeImage(tile, `${key}-plan-${this.planVersion}`, this.painter.plan(this.frame(tile)), 0.1);
    this.tiles.set(key, { ...tile, image, plan, planVersion: this.planVersion, lastSeen: this.clock, shownAt: this.scene.time.now });
    this.pending.delete(key);
    if (this.isReady || level > 0) return;
    const bases = [...this.tiles.values()].filter((other) => other.level === 0);
    if (bases.length < this.baseCount) return;
    this.isReady = true;
    this.onReady();
  }

  private placeImage(tile: TileId, key: string, canvas: HTMLCanvasElement, rise: number): Phaser.GameObjects.Image {
    const { x, y, step } = this.frame(tile);
    const { gutter, texture } = TILES;
    // `addCanvas` relirait toute la texture : trop lent. Phaser accepte un canvas comme image.
    this.scene.textures.addImage(key, canvas as unknown as HTMLImageElement);
    return this.scene.add
      .image(x, y, key)
      .setOrigin(0)
      .setDisplaySize(texture * step, texture * step)
      .setCrop(gutter, gutter, texture - gutter * 2, texture - gutter * 2)
      .setDepth((tile.level + rise) / TILES.levels);
  }

  private dropImage(image: Phaser.GameObjects.Image): void {
    const { key } = image.texture;
    image.destroy();
    this.scene.textures.remove(key);
  }

  /** Libère les tuiles vues il y a le plus longtemps, jamais le fond. */
  private evict(limit: number): void {
    if (this.tiles.size <= limit) return;
    const oldest = [...this.tiles.values()]
      .filter(({ level, lastSeen }) => level > 0 && lastSeen !== this.clock)
      .sort((a, b) => a.lastSeen - b.lastSeen);
    for (const tile of oldest.slice(0, this.tiles.size - limit)) this.release(tile);
  }

  private release({ key, image, plan }: Tile): void {
    this.dropImage(image);
    this.dropImage(plan);
    this.tiles.delete(key);
  }
}
