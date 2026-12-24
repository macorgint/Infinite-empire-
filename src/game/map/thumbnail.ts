import type { Province, World } from "@/core/types";
import { NO_PROVINCE, TERRAIN_TYPES } from "@/core/world";
import { powerColor } from "../config/allegiance";
import { groundSource } from "./ground/fields";
import { GroundPainter } from "./ground/GroundPainter";
import { GROUND_COLORS } from "./ground/palette";
import type { MapPlan } from "./mapPlan";
import { createRealmTracer, createTerritories, type LivePlan, type Territories } from "./territories";
import { paintTerritories } from "./territoryArt";

/** Dessine tout un monde sur un petit canvas, sans Phaser. */
export function paintThumbnail(canvas: HTMLCanvasElement, { columns, rows, layers, provinces, powers, settlements, cellSize }: World): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  const image = context.createImageData(columns, rows);
  const owners = provinces.map(({ ownership }) => ownership);
  const tints = owners.map(({ status, powerId }) =>
    status === "neutral" ? null : toRgb(powerColor(powers.find(({ id }) => id === powerId), status)),
  );
  for (let cell = 0; cell < columns * rows; cell++) {
    const ground = GROUND_COLORS[TERRAIN_TYPES[layers.terrain[cell]!]!];
    const slope = (layers.elevation[cell]! - (layers.elevation[cell - columns - 1] ?? layers.elevation[cell]!)) / 65535;
    const province = layers.province[cell]!;
    const light = province === NO_PROVINCE ? 0 : Math.max(-45, Math.min(40, slope * 330));
    const tint = tints[province];
    const powerId = owners[province]?.powerId;
    const isEdge = [cell + 1, cell + columns].some(
      (other) => other < layers.province.length && owners[layers.province[other]!]?.powerId !== powerId,
    );
    const strength = tint ? (isEdge ? 1 : 0.3) : 0;
    for (let channel = 0; channel < 3; channel++) {
      const base = ground[channel]! + light;
      image.data[cell * 4 + channel] = base + ((tint?.[channel] ?? 0) - base) * strength;
    }
    image.data[cell * 4 + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  for (const { type, position } of settlements) {
    if (type !== "capital") continue;
    drawPin(context, position.x / cellSize, position.y / cellSize, 5);
  }
}

/** Le même monde sert à toutes les fiches : son relief n'est préparé qu'une fois. */
const painters = new WeakMap<World, { ground: GroundPainter; territories: Territories; trace: (plan: MapPlan) => LivePlan }>();

/** Carte rapprochée d'une province : vrai terrain, voisines, et la province mise en lumière. */
export function paintProvinceMap(canvas: HTMLCanvasElement, world: World, { id }: Province, plan: MapPlan): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  let tools = painters.get(world);
  if (!tools) painters.set(world, (tools = { ground: new GroundPainter(groundSource(world)), territories: createTerritories(world), trace: createRealmTracer(world) }));
  const outlines = tools.territories.provinces.get(id) ?? [];
  if (outlines.length === 0) return;
  const left = Math.min(...outlines.map((outline) => outline.left));
  const right = Math.max(...outlines.map((outline) => outline.right));
  const top = Math.min(...outlines.map((outline) => outline.top));
  const bottom = Math.max(...outlines.map((outline) => outline.bottom));
  const step = Math.max((right - left) / canvas.width, (bottom - top) / canvas.height) * 1.35;
  const area = {
    x: (left + right) / 2 - (canvas.width * step) / 2,
    y: (top + bottom) / 2 - (canvas.height * step) / 2,
    width: canvas.width * step,
    height: canvas.height * step,
  };
  const { width, height } = canvas;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.putImageData(new ImageData(tools.ground.paint({ x: area.x, y: area.y, step, width, height }), width, height), 0, 0);
  context.setTransform(1 / step, 0, 0, 1 / step, -area.x / step, -area.y / step);
  context.lineJoin = "round";
  paintTerritories(context, world, tools.territories, tools.trace(plan), area, step * 1.4);

  // Assombrit les alentours, puis souligne la province.
  const outside = new Path2D();
  outside.rect(area.x, area.y, area.width, area.height);
  const shape = new Path2D();
  for (const { path } of outlines) {
    outside.addPath(path);
    shape.addPath(path);
  }
  context.fillStyle = "rgba(20, 16, 34, 0.42)";
  context.fill(outside, "evenodd");
  context.strokeStyle = "#ffe7a6";
  context.lineWidth = 3 * step;
  context.stroke(shape);
  for (const { provinceId, position } of world.settlements) {
    if (provinceId === id) drawPin(context, position.x, position.y, 6 * step);
  }
}

function drawPin(context: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = "#ffe7a6";
  context.strokeStyle = "#101d38";
  context.lineWidth = radius / 2;
  context.fill();
  context.stroke();
}

const toRgb = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
