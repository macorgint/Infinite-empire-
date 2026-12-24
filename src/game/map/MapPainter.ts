import type { World, WorldPath } from "@/core/types";
import { TILES } from "../config/constants";
import { createCanvas, trace, type Context } from "./brush";
import { FORMATIONS } from "./formations";
import { paintDeposit, paintLandmark } from "./landmarkArt";
import { createRandom } from "./noise";
import { SceneryPlanner, type Rect } from "./scenery";
import type { MapPlan } from "./mapPlan";
import { createRealmTracer, type LivePlan, type Territories } from "./territories";
import { paintTerritories } from "./territoryArt";
import type { TileFrame } from "./TileLayer";

/** Objets dessinés entre deux pauses. */
const BATCH = 90;
/** Au-delà de ces finesses, en unités par pixel, un dessin serait illisible. */
const LANDMARK_MAX_STEP = 2.2;
const DEPOSIT_MAX_STEP = 1.2;
const ROAD_MAX_STEP = 2.2;

/**
 * Pose sur un sol déjà calculé tout ce qui est tracé : eaux, routes, végétation et lieux
 * remarquables. Le plan politique est peint à part : il change d'une semaine à l'autre, le
 * terrain jamais. Ne modifie jamais les données du monde.
 */
export class MapPainter {
  private readonly scenery: SceneryPlanner;
  private live: LivePlan | null = null;
  private readonly trace: (plan: MapPlan) => LivePlan;

  constructor(
    private readonly world: World,
    private readonly territories: Territories,
    private readonly pixelRatio: number,
  ) {
    this.scenery = new SceneryPlanner(world);
    this.trace = createRealmTracer(world);
  }

  setPlan(plan: MapPlan): void {
    this.live = this.trace(plan);
  }

  /** Limites et teintes d'une tuile, sur fond transparent. */
  plan({ x, y, step }: TileFrame): HTMLCanvasElement {
    const size = TILES.texture;
    const { canvas, context } = createCanvas(size);
    if (!this.live) return canvas;
    context.setTransform(1 / step, 0, 0, 1 / step, -x / step, -y / step);
    paintTerritories(context, this.world, this.territories, this.live, { x, y, width: size * step, height: size * step }, step * this.pixelRatio);
    return canvas;
  }

  /** Avance par étapes : l'appelant peut étaler le travail sur plusieurs images. */
  *tile({ x, y, step }: TileFrame, pixels: Uint8ClampedArray<ArrayBuffer>): Generator<void, HTMLCanvasElement> {
    const size = TILES.texture;
    const area = { x, y, width: size * step, height: size * step };
    const { canvas, context } = createCanvas(size);
    context.putImageData(new ImageData(pixels, size, size), 0, 0);
    context.setTransform(1 / step, 0, 0, 1 / step, -x / step, -y / step);
    yield;
    this.paintWaterways(context, area, step);
    if (step < ROAD_MAX_STEP) this.paintRoads(context, area, step);
    yield;
    const items = this.scenery.collectIn(area, step);
    for (let start = 0; start < items.length; start += BATCH) {
      for (const { kind, x: left, y: top, size: scale, seed } of items.slice(start, start + BATCH)) {
        FORMATIONS[kind](context, left, top, scale, createRandom(seed + 1));
      }
      yield;
    }
    if (step < DEPOSIT_MAX_STEP) {
      for (const { mineral, position } of this.world.deposits) {
        if (contains(area, position.x, position.y, 30)) paintDeposit(context, mineral, position);
      }
    }
    if (step < LANDMARK_MAX_STEP) {
      for (const landmark of this.world.landmarks) {
        if (contains(area, landmark.position.x, landmark.position.y, 80)) paintLandmark(context, landmark);
      }
    }
    return canvas;
  }

  /** Lits saisonniers à demi secs, puis conduites monumentales. */
  private paintWaterways(context: Context, area: Rect, step: number): void {
    // De loin, une conduite reste un trait visible sans grossir comme un fleuve.
    const scale = Math.max(0.8, step * 0.45);
    this.strokePaths(context, area, this.world.channels, scale, [
      ["rgba(96, 60, 42, 0.28)", 17, []],
      ["rgba(116, 78, 54, 0.4)", 11, []],
      ["rgba(238, 214, 168, 0.8)", 7.5, []],
      ["rgba(74, 172, 164, 0.8)", 2.6, [26, 22]],
    ]);
    context.lineCap = "butt";
    this.strokePaths(context, area, this.world.conduits, scale, [
      ["rgba(40, 24, 28, 0.45)", 9, []],
      ["#dcc08a", 6, []],
      ["#3a2a2a", 6, [2, 30]],
      ["#5fe6da", 2, []],
    ]);
    context.lineCap = "round";
  }

  private paintRoads(context: Context, area: Rect, step: number): void {
    this.strokePaths(context, area, this.world.roads, Math.max(1, step * 0.7), [
      ["rgba(120, 78, 50, 0.3)", 7, []],
      ["rgba(248, 228, 186, 0.62)", 4.6, []],
      ["rgba(84, 50, 38, 0.75)", 1.3, [7, 7]],
    ]);
  }

  private strokePaths(
    context: Context,
    area: Rect,
    paths: readonly WorldPath[],
    scale: number,
    strokes: readonly (readonly [color: string, width: number, dash: readonly number[]])[],
  ): void {
    const visible = paths.filter((path) => crosses(area, path));
    for (const [color, width, dash] of strokes) {
      context.strokeStyle = color;
      context.lineWidth = width * scale;
      context.setLineDash(dash.map((length) => length * scale));
      for (const path of visible) {
        trace(context, path);
        context.stroke();
      }
    }
    context.setLineDash([]);
  }
}

const contains = (area: Rect, x: number, y: number, margin: number) =>
  x >= area.x - margin && y >= area.y - margin && x <= area.x + area.width + margin && y <= area.y + area.height + margin;

/** Compare les emprises : un long segment peut traverser une tuile sans y avoir de point. */
function crosses(area: Rect, path: WorldPath): boolean {
  const margin = 40;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const { x, y } of path) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return right >= area.x - margin && bottom >= area.y - margin && left <= area.x + area.width + margin && top <= area.y + area.height + margin;
}
