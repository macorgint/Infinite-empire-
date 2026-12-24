import * as Phaser from "phaser";
import { CHUNK } from "../config/constants";
import type { MapPainter } from "./MapPainter";

interface Chunk {
  key: string;
  image: Phaser.GameObjects.Image;
  lastSeen: number;
}

export interface VisibleArea {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const DEPTH = 1;
/**
 * Pixels cachés au bord de chaque texture, pris sur le débord : Phaser répète les textures
 * de 1024 pixels, et leur bord se mélangerait avec le côté opposé.
 */
const HIDDEN_EDGE = 3;
let nextLayer = 1;

/**
 * Niveau de détail de la carte : seules les tuiles proches de la vue sont peintes,
 * une à la fois et par petites étapes, puis les plus anciennes sont libérées.
 */
export class ChunkLayer {
  private readonly prefix = `chunk-${nextLayer++}`;
  private readonly chunks = new Map<string, Chunk>();
  private readonly columns: number;
  private readonly rows: number;
  private job: { key: string; column: number; row: number; steps: Generator<void, HTMLCanvasElement> } | null = null;
  private clock = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly painter: MapPainter,
    width: number,
    height: number,
  ) {
    this.columns = Math.ceil(width / CHUNK.size);
    this.rows = Math.ceil(height / CHUNK.size);
  }

  /** À appeler à chaque image. */
  update(area: VisibleArea, zoom: number): void {
    this.clock++;
    const detailed = zoom >= CHUNK.minZoom;
    // Les tuiles apparaissent en fondu pour ne pas trancher avec le décor d'ensemble.
    const opacity = Phaser.Math.Clamp((zoom - CHUNK.minZoom) / 0.05, 0, 1);
    for (const { image } of this.chunks.values()) image.setVisible(detailed).setAlpha(opacity);
    if (!detailed) return;

    const wanted: { key: string; column: number; row: number; distance: number }[] = [];
    const middle = { x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2 };
    const first = { column: Math.max(0, Math.floor(area.left / CHUNK.size)), row: Math.max(0, Math.floor(area.top / CHUNK.size)) };
    const last = {
      column: Math.min(this.columns - 1, Math.floor(area.right / CHUNK.size)),
      row: Math.min(this.rows - 1, Math.floor(area.bottom / CHUNK.size)),
    };
    let visible = 0;
    for (let row = first.row; row <= last.row; row++) {
      for (let column = first.column; column <= last.column; column++) {
        visible++;
        const key = `${this.prefix}-${column}-${row}`;
        const chunk = this.chunks.get(key);
        if (chunk) {
          chunk.lastSeen = this.clock;
          continue;
        }
        const distance = Math.hypot((column + 0.5) * CHUNK.size - middle.x, (row + 0.5) * CHUNK.size - middle.y);
        wanted.push({ key, column, row, distance });
      }
    }
    this.evict(visible + CHUNK.spare);

    // Une tuile commencée puis sortie de l'écran est abandonnée.
    if (this.job && !wanted.some(({ key }) => key === this.job?.key)) this.job = null;
    if (!this.job) {
      const next = wanted.sort((a, b) => a.distance - b.distance)[0];
      if (!next) return;
      this.job = { ...next, steps: this.painter.chunk(next.column, next.row) };
    }
    const deadline = performance.now() + CHUNK.budget;
    do {
      const step = this.job.steps.next();
      if (step.done) {
        this.show(this.job, step.value, opacity);
        this.job = null;
        return;
      }
    } while (performance.now() < deadline);
  }

  destroy(): void {
    this.job = null;
    for (const chunk of [...this.chunks.values()]) this.release(chunk);
  }

  private show({ key, column, row }: { key: string; column: number; row: number }, canvas: HTMLCanvasElement, opacity: number): void {
    this.scene.textures.addCanvas(key, canvas);
    const image = this.scene.add
      .image(column * CHUNK.size - CHUNK.overlap, row * CHUNK.size - CHUNK.overlap, key)
      .setOrigin(0)
      .setDisplaySize(CHUNK.size + CHUNK.overlap * 2, CHUNK.size + CHUNK.overlap * 2)
      .setCrop(HIDDEN_EDGE, HIDDEN_EDGE, canvas.width - HIDDEN_EDGE * 2, canvas.height - HIDDEN_EDGE * 2)
      .setDepth(DEPTH)
      .setAlpha(opacity);
    this.chunks.set(key, { key, image, lastSeen: this.clock });
  }

  private evict(limit: number): void {
    if (this.chunks.size <= limit) return;
    const oldest = [...this.chunks.values()].sort((a, b) => a.lastSeen - b.lastSeen);
    for (const chunk of oldest.slice(0, this.chunks.size - limit)) this.release(chunk);
  }

  private release(chunk: Chunk): void {
    chunk.image.destroy();
    this.scene.textures.remove(chunk.key);
    this.chunks.delete(chunk.key);
  }
}
