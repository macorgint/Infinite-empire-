import type { World, WorldPath } from "@/core/types";
import { CHUNK, OVERVIEW_TEXTURE, OWNERSHIP_COLORS } from "../config/constants";
import { createCanvas, trace, type Context } from "./brush";
import { FORMATIONS } from "./formations";
import { GroundPainter } from "./ground";
import { paintDeposit, paintLandmark } from "./landmarkArt";
import { createRandom } from "./noise";
import { SceneryPlanner, type Rect, type SceneryItem } from "./scenery";
import type { Outline, Territories } from "./territories";

/** Unités du monde par pixel de sol : grossier vu de loin, fin dans les tuiles. */
const OVERVIEW_STEP = 6;
const CHUNK_STEP = 2;
const GROUND_BLEED = 2;

/** Dessine le monde généré, en entier de loin ou par tuiles détaillées. Ne modifie jamais ses données. */
export class MapPainter {
  private readonly ground: GroundPainter;
  private readonly scenery: SceneryPlanner;

  constructor(
    private readonly world: World,
    private readonly territories: Territories,
  ) {
    this.ground = new GroundPainter(world);
    this.scenery = new SceneryPlanner(world);
  }

  /** Vue d'ensemble : grands reliefs, territoires et frontières épaisses. */
  *overview(): Generator<void, HTMLCanvasElement> {
    const area = {
      x: 0,
      y: 0,
      width: this.world.columns * this.world.cellSize,
      height: this.world.rows * this.world.cellSize,
    };
    const { canvas, context } = createCanvas(OVERVIEW_TEXTURE.width, OVERVIEW_TEXTURE.height);
    context.scale(canvas.width / area.width, canvas.height / area.height);
    yield* this.paintGround(context, area, OVERVIEW_STEP);
    this.paintWaterways(context, area, 1.8);
    paintItems(context, this.scenery.overview());
    for (const landmark of this.world.landmarks) {
      if (landmark.kind === "volcano") paintLandmark(context, landmark);
    }
    yield;
    this.paintTerritories(context, area, { tint: 0.2, glow: 62, power: 15, province: 4.5, region: 7 });
    return canvas;
  }

  /** Une tuile, avec routes, végétation, gisements et lieux remarquables. */
  *chunk(column: number, row: number): Generator<void, HTMLCanvasElement> {
    const size = CHUNK.size + CHUNK.overlap * 2;
    const area = {
      x: column * CHUNK.size - CHUNK.overlap,
      y: row * CHUNK.size - CHUNK.overlap,
      width: size,
      height: size,
    };
    const { canvas, context } = createCanvas(CHUNK.texture);
    const scale = CHUNK.texture / size;
    context.setTransform(scale, 0, 0, scale, -area.x * scale, -area.y * scale);
    yield* this.paintGround(context, area, CHUNK_STEP);
    this.paintWaterways(context, area, 1);
    this.paintTerritories(context, area, { tint: 0.1, glow: 34, power: 6, province: 2, region: 3 });
    this.paintRoads(context, area);
    yield;
    const items = this.scenery.detail(area);
    for (let start = 0; start < items.length; start += 120) {
      paintItems(context, items.slice(start, start + 120));
      yield;
    }
    for (const { mineral, position } of this.world.deposits) {
      if (contains(area, position.x, position.y, 30)) paintDeposit(context, mineral, position);
    }
    for (const landmark of this.world.landmarks) {
      if (contains(area, landmark.position.x, landmark.position.y, landmark.radius + 80)) paintLandmark(context, landmark);
    }
    return canvas;
  }

  private *paintGround(context: Context, area: Rect, step: number): Generator<void> {
    // Une bordure cachée évite que le lissage laisse une couture entre deux tuiles.
    const x = area.x - GROUND_BLEED * step;
    const y = area.y - GROUND_BLEED * step;
    const { canvas, context: groundContext } = createCanvas(
      area.width / step + GROUND_BLEED * 2,
      area.height / step + GROUND_BLEED * 2,
    );
    const image = groundContext.createImageData(canvas.width, canvas.height);
    yield* this.ground.paint({ x, y, step, width: canvas.width, height: canvas.height }, image);
    groundContext.putImageData(image, 0, 0);
    context.imageSmoothingQuality = "high";
    context.drawImage(canvas, x, y, canvas.width * step, canvas.height * step);
  }

  /** Lits saisonniers à demi secs, puis conduites monumentales. */
  private paintWaterways(context: Context, area: Rect, scale: number): void {
    const channels = this.world.channels.filter((path) => crosses(area, path));
    for (const [color, width, dash] of [
      ["rgba(86, 54, 40, 0.45)", 13, []],
      ["rgba(240, 218, 176, 0.85)", 9, []],
      ["rgba(66, 170, 166, 0.85)", 3, [26, 22]],
    ] as const) {
      context.strokeStyle = color;
      context.lineWidth = width * scale;
      context.setLineDash([...dash]);
      for (const path of channels) {
        trace(context, path);
        context.stroke();
      }
    }
    const conduits = this.world.conduits.filter((path) => crosses(area, path));
    for (const [color, width, dash] of [
      ["rgba(40, 24, 28, 0.5)", 10, []],
      ["#dcc08a", 7, []],
      ["#3a2a2a", 7, [2, 30]],
      ["#5fe6da", 2.4, []],
    ] as const) {
      context.strokeStyle = color;
      context.lineWidth = width * scale;
      context.lineCap = "butt";
      context.setLineDash([...dash]);
      for (const path of conduits) {
        trace(context, path);
        context.stroke();
      }
    }
    context.lineCap = "round";
    context.setLineDash([]);
  }

  private paintRoads(context: Context, area: Rect): void {
    const roads = this.world.roads.filter((path) => crosses(area, path));
    for (const [color, width, dash] of [
      ["rgba(250, 232, 194, 0.55)", 5.5, []],
      ["rgba(74, 42, 34, 0.9)", 2, [8, 7]],
    ] as const) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.setLineDash([...dash]);
      for (const path of roads) {
        trace(context, path);
        context.stroke();
      }
    }
    context.setLineDash([]);
  }

  /** Teinte et liseré de chaque puissance, puis limites des régions et des provinces. */
  private paintTerritories(
    context: Context,
    area: Rect,
    widths: { tint: number; glow: number; power: number; province: number; region: number },
  ): void {
    const visible = (outlines: readonly Outline[] | undefined) =>
      (outlines ?? []).filter(
        ({ left, top, right, bottom }) =>
          right >= area.x && bottom >= area.y && left <= area.x + area.width && top <= area.y + area.height,
      );
    const { provinces, powers, regions } = this.territories;

    context.setLineDash([widths.region * 0.1, widths.region * 2.4]);
    context.strokeStyle = "rgba(255, 240, 208, 0.75)";
    context.lineWidth = widths.region;
    for (const region of this.world.regions) for (const { path } of visible(regions.get(region.id))) context.stroke(path);
    context.setLineDash([]);

    context.strokeStyle = "rgba(48, 26, 26, 0.55)";
    context.lineWidth = widths.province;
    for (const { id } of this.world.provinces) for (const { path } of visible(provinces.get(id))) context.stroke(path);

    for (const { id } of this.world.powers) {
      const status = this.world.provinces.find(({ ownership }) => ownership.powerId === id)?.ownership.status;
      if (!status) continue;
      const outlines = visible(powers.get(id));
      if (outlines.length === 0) continue;
      // Une enclave est un contour intérieur : la règle « evenodd » la laisse vide.
      const realm = new Path2D();
      for (const { path } of outlines) realm.addPath(path);
      context.save();
      context.clip(realm, "evenodd");
      context.fillStyle = context.strokeStyle = OWNERSHIP_COLORS[status];
      context.globalAlpha = widths.tint;
      context.fill(realm, "evenodd");
      context.globalAlpha = 0.3;
      context.lineWidth = widths.glow;
      context.stroke(realm);
      context.globalAlpha = 1;
      context.lineWidth = widths.power * 2;
      context.stroke(realm);
      context.restore();
      context.strokeStyle = "rgba(26, 14, 20, 0.85)";
      context.lineWidth = widths.power * 0.32;
      context.stroke(realm);
    }
  }
}

function paintItems(context: Context, items: readonly SceneryItem[]): void {
  for (const { kind, x, y, size, seed } of items) FORMATIONS[kind](context, x, y, size, createRandom(seed + 1));
}

const contains = (area: Rect, x: number, y: number, margin: number) =>
  x >= area.x - margin && y >= area.y - margin && x <= area.x + area.width + margin && y <= area.y + area.height + margin;

const crosses = (area: Rect, path: WorldPath) => path.some(({ x, y }) => contains(area, x, y, 40));
