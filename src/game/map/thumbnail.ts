import type { World } from "@/core/types";
import { NO_PROVINCE, TERRAIN_TYPES } from "@/core/world";
import { OWNERSHIP_COLORS } from "../config/constants";
import { GROUND_COLORS } from "./ground";

/** Dessine tout un monde sur un petit canvas, sans Phaser. */
export function paintThumbnail(canvas: HTMLCanvasElement, { columns, rows, layers, provinces, settlements, cellSize }: World): void {
  const context = canvas.getContext("2d");
  if (!context) return;
  const image = context.createImageData(columns, rows);
  const owners = provinces.map(({ ownership }) => ownership);
  const tints = owners.map(({ status }) => (status === "unclaimed" ? null : toRgb(OWNERSHIP_COLORS[status])));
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
    const strength = tint ? (isEdge ? 1 : 0.24) : 0;
    for (let channel = 0; channel < 3; channel++) {
      const base = ground[channel]! + light;
      image.data[cell * 4 + channel] = base + ((tint?.[channel] ?? 0) - base) * strength;
    }
    image.data[cell * 4 + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  for (const { type, position } of settlements) {
    if (type !== "capital") continue;
    context.beginPath();
    context.arc(position.x / cellSize, position.y / cellSize, 5, 0, Math.PI * 2);
    context.fillStyle = "#ffe7a6";
    context.strokeStyle = "#101d38";
    context.lineWidth = 2.5;
    context.fill();
    context.stroke();
  }
}

const toRgb = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
