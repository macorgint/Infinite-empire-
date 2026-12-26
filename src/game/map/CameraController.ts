import * as Phaser from "phaser";
import type { Point } from "@/core/types";
import { CAMERA } from "../config/constants";
import type { VisibleArea } from "./TileLayer";

interface View extends Point {
  zoom: number;
}

/**
 * Caméra de la carte : le point central et le zoom sont exprimés en unités du
 * monde et en pixels CSS. La densité de l'écran n'est appliquée qu'à la fin.
 */
export class CameraController {
  private readonly view: View = {
    x: 0,
    y: 0,
    zoom: CAMERA.initialZoom,
  };
  /** Largeur cachée à droite par l'interface, en pixels CSS. */
  private inset = 0;
  private tween?: Phaser.Tweens.Tween;

  constructor(
    private readonly scene: Phaser.Scene,
    /** Dimensions du monde, en unités. */
    private readonly world: { width: number; height: number },
    private readonly pixelRatio: number,
    private readonly reducedMotion: boolean,
    private readonly onChange: (zoom: number) => void,
  ) {}

  get zoom(): number {
    return this.view.zoom;
  }

  /** Partie du monde visible à l'écran. */
  get visibleArea(): VisibleArea {
    const { width, height } = this.scene.scale;
    const start = this.toWorld({ x: 0, y: 0 });
    const end = this.toWorld({ x: width, y: height });
    return { left: start.x, top: start.y, right: end.x, bottom: end.y };
  }

  /** Convertit une position de pointeur (pixels du canvas) en unités du monde. */
  toWorld(screen: Point): Point {
    const { width, height } = this.scene.scale;
    const factor = this.view.zoom * this.pixelRatio;
    return {
      x: this.view.x + (screen.x - width / 2) / factor,
      y: this.view.y + (screen.y - height / 2) / factor,
    };
  }

  moveTo(target: Partial<View>): void {
    this.tween?.stop();
    this.apply(target);
  }

  glideTo(target: Partial<View>, duration = 550): void {
    this.tween?.stop();
    if (this.reducedMotion) {
      this.apply(target);
      return;
    }
    const start = { ...this.view };
    const end = { ...start, ...target };
    this.tween = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      ease: "Cubic.easeOut",
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 1;
        this.apply({
          x: Phaser.Math.Linear(start.x, end.x, t),
          y: Phaser.Math.Linear(start.y, end.y, t),
          zoom: Phaser.Math.Linear(start.zoom, end.zoom, t),
        });
      },
    });
  }

  setInset(right: number): void {
    // Un panneau qui couvre presque tout ne laisse pas de zone visible à viser.
    const next = right > (this.scene.scale.width / this.pixelRatio) * 0.6 ? 0 : right;
    if (next === this.inset) return;
    this.inset = next;
    if (next === 0) this.glideTo({}, 250);
  }

  /** Cadre un tracé entier dans la place que le panneau laisse libre, sans jamais trop s'approcher. */
  frame(points: readonly { x: number; y: number }[], duration = 700): void {
    if (points.length === 0) return;
    const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const [width, height] = [this.scene.scale.width / this.pixelRatio, this.scene.scale.height / this.pixelRatio];
    // La légende et les commandes occupent les bords.
    const zoom = Math.min(CAMERA.focusZoom, (width - this.inset - 340) / Math.max(1, right - left), (height - 260) / Math.max(1, bottom - top));
    this.focusOn({ x: (left + right) / 2, y: (top + bottom) / 2 }, zoom, duration);
  }

  /** Place un lieu au centre de la zone restée visible. */
  focusOn({ x, y }: Point, zoom = this.view.zoom, duration?: number): void {
    this.glideTo({ x: x + this.inset / 2 / zoom, y, zoom }, duration);
  }

  /** Ne bouge la carte que si le lieu est caché par le panneau. */
  reveal(point: Point): void {
    const margin = 70;
    const halfWidth = this.scene.scale.width / 2 / this.pixelRatio;
    const fromCenter = (point.x - this.view.x) * this.view.zoom;
    if (this.inset > 0 && fromCenter > halfWidth - this.inset - margin) this.focusOn(point);
  }

  /** Déplace la carte d'une distance donnée en pixels du canvas. */
  panBy(dx: number, dy: number): void {
    const factor = this.view.zoom * this.pixelRatio;
    this.moveTo({ x: this.view.x - dx / factor, y: this.view.y - dy / factor });
  }

  /** Zoome en gardant le même point du monde sous le pointeur. */
  zoomAt(screen: Point, zoom: number): void {
    const before = this.toWorld(screen);
    const next = this.clampZoom(zoom);
    const { width, height } = this.scene.scale;
    const factor = next * this.pixelRatio;
    this.moveTo({
      x: before.x - (screen.x - width / 2) / factor,
      y: before.y - (screen.y - height / 2) / factor,
      zoom: next,
    });
  }

  zoomStep(direction: 1 | -1): void {
    this.glideTo({ zoom: this.clampZoom(this.view.zoom * CAMERA.zoomFactor ** direction) }, 180);
  }

  /** À appeler quand la zone de jeu change de taille. */
  refresh(): void {
    this.apply({});
  }

  /** Le zoom minimal couvre toujours la zone visible : le bord du monde reste caché. */
  private clampZoom(zoom: number): number {
    const cover = Math.max(
      this.scene.scale.width / this.pixelRatio / this.world.width,
      this.scene.scale.height / this.pixelRatio / this.world.height,
    );
    return Phaser.Math.Clamp(zoom, Math.max(CAMERA.minZoom, cover), Math.max(CAMERA.maxZoom, cover));
  }

  private apply(target: Partial<View>): void {
    const { view } = this;
    view.zoom = this.clampZoom(target.zoom ?? view.zoom);
    const factor = view.zoom * this.pixelRatio;
    const halfWidth = this.scene.scale.width / 2 / factor;
    const halfHeight = this.scene.scale.height / 2 / factor;
    view.x = Phaser.Math.Clamp(
      target.x ?? view.x,
      halfWidth,
      // Le bord droit du monde peut rester caché sous le panneau.
      this.world.width - halfWidth + this.inset / view.zoom,
    );
    view.y = Phaser.Math.Clamp(target.y ?? view.y, halfHeight, this.world.height - halfHeight);

    this.scene.cameras.main.setZoom(factor).centerOn(view.x, view.y);
    this.onChange(view.zoom);
  }
}
