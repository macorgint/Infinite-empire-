import type { Province, World } from "@/core/types";
import { NO_PROVINCE } from "@/core/world";
import { tileAt } from "@/core/world/hex";
import { powerColor } from "../config/allegiance";
import { groundSource } from "./ground/fields";
import { GroundPainter } from "./ground/GroundPainter";
import type { MapPlan } from "./mapPlan";
import { createRealmTracer, createTerritories, type LivePlan, type Territories } from "./territories";
import { paintTerritories } from "./territoryArt";

interface Tools {
  ground: GroundPainter;
  territories: Territories;
  trace: (plan: MapPlan) => LivePlan;
}

/** Le même monde sert à toutes les fiches : son relief n'est préparé qu'une fois. */
const painters = new WeakMap<World, Tools>();

function toolsFor(world: World): Tools {
  let tools = painters.get(world);
  if (!tools) painters.set(world, (tools = { ground: new GroundPainter(groundSource(world)), territories: createTerritories(world), trace: createRealmTracer(world) }));
  return tools;
}

/** Dessine tout un monde sur un petit canvas, sans Phaser. */
export function paintThumbnail(canvas: HTMLCanvasElement, world: World): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { width, height } = canvas;
  const { tiles, provinces, powers, settlements } = world;
  const step = world.width / width;
  const pixels = toolsFor(world).ground.paint({ x: 0, y: 0, step, width, height });
  const colors = provinces.map(({ ownership: { status, powerId } }) => (status === "neutral" ? null : toRgb(powerColor(powers.find(({ id }) => id === powerId), status))));
  const ownerAt = (x: number, y: number) => {
    const tile = tileAt((x + 0.5) * step, (y + 0.5) * step);
    const province = tile === -1 ? NO_PROVINCE : tiles.province[tile]!;
    return province === NO_PROVINCE ? -1 : province;
  };
  const powerOf = (province: number) => provinces[province]?.ownership.powerId ?? null;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const province = ownerAt(x, y);
      const color = colors[province];
      if (!color) continue;
      const isEdge = [ownerAt(x + 1, y), ownerAt(x, y + 1), ownerAt(x - 1, y), ownerAt(x, y - 1)].some((other) => powerOf(other) !== powerOf(province));
      const strength = isEdge ? 0.95 : 0.26;
      for (let channel = 0; channel < 3; channel++) {
        const at = (y * width + x) * 4 + channel;
        pixels[at] = pixels[at]! + (color[channel]! - pixels[at]!) * strength;
      }
    }
  }
  context.putImageData(new ImageData(pixels, width, height), 0, 0);
  const capital = settlements.find(({ type }) => type === "capital");
  if (capital) drawPin(context, capital.position.x / step, capital.position.y / step, 5);
}

/** Carte rapprochée d'une province : vrai terrain, voisines, et la province mise en lumière. */
export function paintProvinceMap(canvas: HTMLCanvasElement, world: World, { id }: Province, plan: MapPlan): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  const tools = toolsFor(world);
  const outlines = tools.territories.provinces.get(id) ?? [];
  if (outlines.length === 0) return;
  const left = Math.min(...outlines.map((outline) => outline.left));
  const right = Math.max(...outlines.map((outline) => outline.right));
  const top = Math.min(...outlines.map((outline) => outline.top));
  const bottom = Math.max(...outlines.map((outline) => outline.bottom));
  const { width, height } = canvas;
  const step = Math.max((right - left) / width, (bottom - top) / height) * 1.35;
  const area = { x: (left + right - width * step) / 2, y: (top + bottom - height * step) / 2, width: width * step, height: height * step };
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

function toRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}
