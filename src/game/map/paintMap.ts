import type { Point, Province, Settlement } from "@/core/types";
import { MAP_FONT, MAP_TEXTURE_SCALE, OWNERSHIP_COLORS, WORLD } from "../config/constants";
import { RIVERS, ROADS } from "./geography";
import { createRandom, fractalNoise } from "./noise";
import type { Terrain, TerrainSample } from "./terrain";
import type { Territories } from "./territories";

type Context = CanvasRenderingContext2D;

interface MapSources {
  terrain: Terrain;
  territories: Territories;
  provinces: readonly Province[];
  settlements: readonly Settlement[];
}

/** Dessine tout le décor fixe de la carte dans un seul canvas. */
export function paintMap(sources: MapSources): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = WORLD.width * MAP_TEXTURE_SCALE;
  canvas.height = WORLD.height * MAP_TEXTURE_SCALE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D indisponible");
  context.scale(MAP_TEXTURE_SCALE, MAP_TEXTURE_SCALE);
  context.lineCap = "round";
  context.lineJoin = "round";

  paintGroundLayer(context, sources.terrain);
  paintRivers(context);
  paintTerritories(context, sources);
  paintRoads(context);
  paintScenery(context, sources);
  paintProvinceNames(context, sources.provinces);
  paintEdgeShade(context);
  return canvas;
}

function trace(context: Context, points: readonly Point[], close = false): void {
  context.beginPath();
  points.forEach(({ x, y }, index) => (index === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
  if (close) context.closePath();
}

function paintGroundLayer(context: Context, terrain: Terrain): void {
  const ground = document.createElement("canvas");
  ground.width = terrain.ground.width;
  ground.height = terrain.ground.height;
  ground.getContext("2d")?.putImageData(terrain.ground, 0, 0);
  context.imageSmoothingQuality = "high";
  context.drawImage(ground, 0, 0, WORLD.width, WORLD.height);
}

function paintRivers(context: Context): void {
  const passes = [
    { color: "#5d6b3b", extra: 7 },
    { color: "#2c6f83", extra: 2 },
    { color: "#3f9aa0", extra: -2 },
    { color: "#6cbcb4", extra: -9 },
  ];
  for (const { color, extra } of passes) {
    context.strokeStyle = color;
    for (const river of RIVERS) {
      river.line.forEach((point, index) => {
        const previous = river.line[index - 1];
        if (!previous) return;
        // Le lit fluvial se fond dans la mer.
        context.globalAlpha = Math.min(1, Math.max(0, (point.y - 130) / 70));
        const width = river.from + ((river.to - river.from) * index) / river.line.length + extra;
        if (width < 1 || context.globalAlpha === 0) return;
        context.lineWidth = width;
        trace(context, [previous, point]);
        context.stroke();
      });
    }
  }
  context.globalAlpha = 1;
}

/** Chaque province garde sa bordure à l'intérieur de son tracé. */
function paintTerritories(context: Context, { provinces, territories }: MapSources): void {
  for (const province of provinces) {
    const color = OWNERSHIP_COLORS[province.ownership.status];
    for (const outline of territories.outlines.get(province.id) ?? []) {
      context.save();
      trace(context, outline, true);
      context.clip();
      context.strokeStyle = color;
      context.globalAlpha = 0.2;
      context.lineWidth = 40;
      context.stroke();
      context.globalAlpha = 0.25;
      context.lineWidth = 20;
      context.stroke();
      context.globalAlpha = 0.95;
      context.lineWidth = 6;
      context.stroke();
      context.restore();
      trace(context, outline, true);
      context.strokeStyle = "rgba(58, 38, 20, 0.75)";
      context.lineWidth = 1.3;
      context.stroke();
    }
  }
}

function paintRoads(context: Context): void {
  context.save();
  for (const road of ROADS) {
    trace(context, road);
    context.setLineDash([]);
    context.strokeStyle = "rgba(247, 230, 190, 0.6)";
    context.lineWidth = 5;
    context.stroke();
    context.setLineDash([7, 7]);
    context.strokeStyle = "rgba(94, 62, 34, 0.85)";
    context.lineWidth = 2;
    context.stroke();
  }
  context.restore();
}

/** Parcourt la carte sur une grille irrégulière, du nord au sud. */
function scatter(
  step: number,
  seed: number,
  visit: (point: Point, random: () => number) => void,
): void {
  const random = createRandom(seed);
  const points: Point[] = [];
  for (let y = step / 2; y < WORLD.height; y += step) {
    for (let x = step / 2; x < WORLD.width; x += step) {
      points.push({ x: x + (random() - 0.5) * step * 0.9, y: y + (random() - 0.5) * step * 0.9 });
    }
  }
  points.sort((a, b) => a.y - b.y);
  points.forEach((point) => visit(point, random));
}

function paintScenery(context: Context, sources: MapSources): void {
  const { terrain, provinces, settlements } = sources;
  const roadPoints = ROADS.flat();
  const isFree = (point: Point, margin: number) =>
    settlements.every(
      ({ position }) =>
        Math.abs(position.x - point.x) > 62 + margin || Math.abs(position.y - point.y) > 50 + margin,
    ) &&
    provinces.every(
      ({ label, name }) =>
        Math.abs(label.x - point.x) > name.length * 10 + margin ||
        Math.abs(label.y - point.y) > 20 + margin,
    ) &&
    roadPoints.every((road) => Math.hypot(road.x - point.x, road.y - point.y) > 8 + margin / 2);
  const isLand = (sample: TerrainSample) => sample.shore > 20;

  scatter(34, 101, (point, random) => {
    const sample = terrain.sample(point.x, point.y);
    if (!isLand(sample) || sample.river < 26 || sample.river > 100 || !isFree(point, 6)) return;
    if (sample.fertility > 0.62 && random() < 0.62) paintField(context, point, random);
  });
  scatter(62, 113, (point, random) => {
    const sample = terrain.sample(point.x, point.y);
    if (!isLand(sample) || sample.fertility > 0.12 || sample.mountain > 0.1) return;
    if (isFree(point, 8) && random() < 0.55) paintDune(context, point, 16 + random() * 18);
  });
  scatter(21, 127, (point, random) => {
    const sample = terrain.sample(point.x, point.y);
    if (!isLand(sample) || sample.river < 20 || sample.mountain > 0.25 || !isFree(point, 3)) return;
    const grove = fractalNoise(point.x / 60, point.y / 60, 131, 2);
    const density = sample.fertility * smoothGrove(grove);
    if (random() > density) return;
    if (sample.river < 60 || random() < 0.35) paintPalm(context, point, 8 + random() * 4);
    else paintBush(context, point, 4 + random() * 3);
  });
  scatter(36, 149, (point, random) => {
    const sample = terrain.sample(point.x, point.y);
    if (!isLand(sample) || sample.river < 34 || !isFree(point, 16)) return;
    if (sample.mountain < 0.3) return;
    paintPeak(context, point, 15 + sample.mountain * 34 + random() * 10, random);
  });
}

const smoothGrove = (value: number) => Math.min(0.85, Math.max(0, (value - 0.38) * 3));

function paintField(context: Context, { x, y }: Point, random: () => number): void {
  const colors = ["#b9b05a", "#8fa04c", "#cdbb66", "#76924a"];
  context.save();
  context.translate(x, y);
  context.rotate((random() - 0.5) * 0.9);
  context.fillStyle = colors[Math.floor(random() * colors.length)] ?? "#8fa04c";
  context.globalAlpha = 0.85;
  context.fillRect(-12, -8, 24, 16);
  context.strokeStyle = "rgba(70, 72, 32, 0.45)";
  context.lineWidth = 0.9;
  context.strokeRect(-12, -8, 24, 16);
  for (let row = -4; row <= 4; row += 4) {
    trace(context, [{ x: -11, y: row }, { x: 11, y: row }]);
    context.stroke();
  }
  context.restore();
}

function paintDune(context: Context, { x, y }: Point, size: number): void {
  context.lineWidth = 1.6;
  context.strokeStyle = "rgba(122, 78, 38, 0.42)";
  context.beginPath();
  context.moveTo(x - size, y + 3);
  context.quadraticCurveTo(x - size * 0.2, y - size * 0.55, x + size, y + 2);
  context.stroke();
  context.strokeStyle = "rgba(255, 241, 205, 0.5)";
  context.beginPath();
  context.moveTo(x - size * 0.9, y);
  context.quadraticCurveTo(x - size * 0.25, y - size * 0.68, x + size * 0.6, y - 2);
  context.stroke();
}

function paintPalm(context: Context, { x, y }: Point, size: number): void {
  context.strokeStyle = "#6e4d2b";
  context.lineWidth = 1.7;
  context.beginPath();
  context.moveTo(x, y);
  context.quadraticCurveTo(x + 1, y - size * 0.6, x + 2, y - size);
  context.stroke();
  for (const [color, offset] of [["#2f4a2a", 0.8], ["#5c7f3d", 0]] as const) {
    context.strokeStyle = color;
    context.lineWidth = 1.7;
    for (const angle of [-2.9, -2.2, -1.2, -0.4, 0.25, 2.8]) {
      const tipX = x + 2 + Math.cos(angle) * size * 0.75;
      const tipY = y - size + offset + Math.sin(angle) * size * 0.4 + size * 0.22;
      context.beginPath();
      context.moveTo(x + 2, y - size + offset);
      context.quadraticCurveTo((x + 2 + tipX) / 2, y - size * 1.25 + offset, tipX, tipY);
      context.stroke();
    }
  }
}

function paintBush(context: Context, { x, y }: Point, size: number): void {
  context.fillStyle = "rgba(48, 56, 26, 0.35)";
  context.beginPath();
  context.ellipse(x + 2, y + 1, size * 1.1, size * 0.5, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#4d6a35";
  context.beginPath();
  context.arc(x, y - size * 0.5, size, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#7f9a4d";
  context.beginPath();
  context.arc(x - size * 0.3, y - size * 0.8, size * 0.55, 0, Math.PI * 2);
  context.fill();
}

function paintPeak(context: Context, { x, y }: Point, size: number, random: () => number): void {
  const height = size * (0.95 + random() * 0.35);
  const lean = (random() - 0.5) * size * 0.3;
  const top = { x: x + lean, y: y - height };
  const left = { x: x - size * 0.85, y: y + 3 };
  const right = { x: x + size * 0.85, y: y + 3 };
  const base = { x: x + size * 0.12, y: y + 6 };
  const ridge = { x: x + lean * 0.4 + size * 0.13, y: y - height * 0.45 };

  const lit = context.createLinearGradient(0, top.y, 0, y);
  lit.addColorStop(0, "#f1dcb4");
  lit.addColorStop(1, "#bb9a6c");
  context.fillStyle = lit;
  trace(context, [top, ridge, base, left], true);
  context.fill();
  const shade = context.createLinearGradient(0, top.y, 0, y);
  shade.addColorStop(0, "#80623f");
  shade.addColorStop(1, "#9c7a51");
  context.fillStyle = shade;
  trace(context, [top, right, base, ridge], true);
  context.fill();

  context.strokeStyle = "rgba(74, 48, 25, 0.8)";
  context.lineWidth = 1.1;
  trace(context, [left, top, right]);
  context.stroke();
  context.strokeStyle = "rgba(74, 48, 25, 0.35)";
  trace(context, [
    { x: x - size * 0.3, y: y - height * 0.35 },
    { x: x - size * 0.42, y: y - 3 },
  ]);
  context.stroke();
}

function paintProvinceNames(context: Context, provinces: readonly Province[]): void {
  context.font = `23px ${MAP_FONT}, serif`;
  context.textBaseline = "middle";
  const spacing = 6;
  for (const { name, label } of provinces) {
    // Espacement manuel : `letterSpacing` n'existe pas dans tous les navigateurs.
    const letters = [...name.toUpperCase()].map((letter) => ({
      letter,
      width: context.measureText(letter).width + spacing,
    }));
    let x = label.x - (letters.reduce((total, { width }) => total + width, 0) - spacing) / 2;
    for (const { letter, width } of letters) {
      context.strokeStyle = "rgba(247, 232, 198, 0.75)";
      context.lineWidth = 5;
      context.strokeText(letter, x, label.y);
      context.fillStyle = "#3a2716";
      context.fillText(letter, x, label.y);
      x += width;
    }
  }
}

function paintEdgeShade(context: Context): void {
  const { width, height } = WORLD;
  const depth = 130;
  const sides = [
    [0, 0, 0, depth],
    [0, height, 0, height - depth],
    [0, 0, depth, 0],
    [width, 0, width - depth, 0],
  ] as const;
  for (const [x0, y0, x1, y1] of sides) {
    const gradient = context.createLinearGradient(x0, y0, x1, y1);
    gradient.addColorStop(0, "rgba(20, 24, 44, 0.6)");
    gradient.addColorStop(1, "rgba(20, 24, 44, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  }
}
