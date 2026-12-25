import * as Phaser from "phaser";
import type { Visibility, World } from "@/core/types";
import { CORNERS, TILE_COUNT, xOf, yOf } from "@/core/world/hex";
import { createCanvas, type Context } from "./brush";
import { createRandom } from "./noise";

const TEXTURE = "fog";
/** Unités du monde par pixel : le lissage de la carte adoucit les bords du brouillard. */
const STEP = 4;
const FADE = 700;

/**
 * Brouillard sur les terres inconnues : une carte encore vierge, à l'encre de nuit. Une terre connue
 * mais hors de vue ne porte qu'un voile. Redessiné seulement quand une case change d'état.
 */
export class FogLayer {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: Context;
  private readonly blank: HTMLCanvasElement;
  private readonly image: Phaser.GameObjects.Image;
  private signature = "";
  private snapshots = 0;

  constructor(private readonly scene: Phaser.Scene, { width, height }: World, private readonly reducedMotion: boolean) {
    const [columns, rows] = [Math.ceil(width / STEP), Math.ceil(height / STEP)];
    ({ canvas: this.canvas, context: this.context } = createCanvas(columns, rows));
    this.blank = paintUncharted(columns, rows);
    if (scene.textures.exists(TEXTURE)) scene.textures.remove(TEXTURE);
    scene.textures.addCanvas(TEXTURE, this.canvas);
    this.image = scene.add.image(0, 0, TEXTURE).setOrigin(0).setDisplaySize(width, height).setDepth(5.5);
  }

  show(sight: readonly Visibility[]): void {
    const signature = sight.map((state) => state[0]).join("");
    if (signature === this.signature) return;
    const isFirst = this.signature === "";
    const previous = isFirst || this.reducedMotion ? null : this.snapshot();
    this.signature = signature;
    const { context, canvas } = this;
    context.globalCompositeOperation = "source-over";
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(this.blank, 0, 0);
    // Une case connue perce la feuille ; son voisinage immédiat s'estompe.
    const known = Array.from({ length: TILE_COUNT }, (_, tile) => tile).filter((tile) => sight[tile] !== "unknown");
    context.globalCompositeOperation = "destination-out";
    context.lineJoin = "round";
    for (const [width, alpha] of [[26, 0.18], [17, 0.25], [8, 0.4]] as const) {
      hexes(context, known);
      context.strokeStyle = `rgba(0,0,0,${alpha})`;
      context.lineWidth = width;
      context.stroke();
    }
    hexes(context, known);
    context.fillStyle = "#000";
    context.fill();
    context.strokeStyle = "#000";
    context.lineWidth = 1.5;
    context.stroke();
    context.globalCompositeOperation = "source-over";
    hexes(context, known.filter((tile) => sight[tile] === "discovered"));
    context.fillStyle = "rgba(22, 27, 58, 0.34)";
    context.fill();
    (this.scene.textures.get(TEXTURE) as Phaser.Textures.CanvasTexture).refresh();
    if (previous) this.fadeOut(previous);
  }

  /** L'ancien brouillard se retire en fondu au lieu de disparaître d'un coup. */
  private snapshot(): Phaser.GameObjects.Image {
    const key = `${TEXTURE}-${++this.snapshots}`;
    const { canvas, context } = createCanvas(this.canvas.width, this.canvas.height);
    context.drawImage(this.canvas, 0, 0);
    this.scene.textures.addCanvas(key, canvas);
    return this.scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(this.image.displayWidth, this.image.displayHeight).setDepth(5.51);
  }

  private fadeOut(old: Phaser.GameObjects.Image): void {
    const { key } = old.texture;
    this.scene.tweens.add({
      targets: old, alpha: 0, duration: FADE,
      onComplete: () => {
        old.destroy();
        this.scene.textures.remove(key);
      },
    });
  }
}

function hexes(context: Context, tiles: readonly number[]): void {
  context.beginPath();
  for (const tile of tiles) {
    const [x, y] = [xOf(tile), yOf(tile)];
    CORNERS.forEach((corner, rank) => (rank === 0 ? context.moveTo((x + corner.x) / STEP, (y + corner.y) / STEP) : context.lineTo((x + corner.x) / STEP, (y + corner.y) / STEP)));
    context.closePath();
  }
}

/** Parchemin de nuit : dunes à peine tracées, roses des vents et constellations d'un cartographe qui n'est pas encore passé. */
function paintUncharted(width: number, height: number): HTMLCanvasElement {
  const { canvas, context } = createCanvas(width, height);
  const random = createRandom(7);
  const ground = context.createRadialGradient(width / 2, height / 2, height * 0.1, width / 2, height / 2, width * 0.62);
  ground.addColorStop(0, "#232c52");
  ground.addColorStop(1, "#151b38");
  context.fillStyle = ground;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "rgba(214, 186, 128, 0.075)";
  context.lineWidth = 1;
  hexes(context, Array.from({ length: TILE_COUNT }, (_, tile) => tile));
  context.stroke();
  context.strokeStyle = "rgba(214, 186, 128, 0.17)";
  for (let rank = 0; rank < 230; rank++) {
    const [x, y, size] = [random() * width, random() * height, 9 + random() * 16];
    context.lineWidth = 1.1;
    context.beginPath();
    context.moveTo(x - size, y);
    context.quadraticCurveTo(x - size * 0.3, y - size * 0.55, x + size * 0.2, y - size * 0.1);
    context.quadraticCurveTo(x + size * 0.5, y - size * 0.4, x + size, y);
    context.stroke();
  }
  for (let rank = 0; rank < 420; rank++) {
    context.fillStyle = `rgba(240, 218, 160, ${0.12 + random() * 0.3})`;
    context.fillRect(random() * width, random() * height, 1.3, 1.3);
  }
  return canvas;
}
