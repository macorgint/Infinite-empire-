import type { Point, RoadKind } from "@/core/types";
import { trace, type Context } from "./brush";
import type { RoadPlan } from "./civicPlan";
import type { Rect } from "./scenery";

/*
 * Les routes commerciales font partie du paysage : elles sont peintes avec le sol. De loin, un trait ;
 * de près, la matière, puis les balises, les stations et les postes. Jamais d'asphalte.
 */

type Stroke = readonly [color: string, width: number, dash?: readonly number[]];
const ENERGY = "#5fe6da";
const GOLD = "#e2ac3c";
const LOOKS: Readonly<Record<RoadKind, readonly Stroke[]>> = {
  // Sable tassé et deux ornières.
  track: [["rgba(94, 58, 36, 0.38)", 15], ["#e2bd83", 11.5], ["rgba(140, 92, 54, 0.75)", 7.6], ["#e9c890", 4.4]],
  // Dalles de grès fondues dans la dune.
  reinforced: [["rgba(70, 42, 28, 0.6)", 17], ["#c89d64", 14], ["#f3dfb4", 11], ["rgba(133, 92, 54, 0.8)", 11, [1.6, 13]], ["#c89d64", 1.4]],
  // Un ruban clair, porté par des pylônes.
  elevated: [["rgba(40, 24, 34, 0.32)", 20], ["#54465e", 9], ["#e8d9b8", 6], [ENERGY, 1.8]],
  // Pas de chaussée : un sillage de lumière.
  hover: [["rgba(70, 208, 196, 0.2)", 22], ["rgba(26, 78, 84, 0.42)", 13], [ENERGY, 1.8, [12, 9]]],
  // Pierre noire et deux rails d'or.
  cargo: [["rgba(30, 20, 26, 0.6)", 20], ["#4a3f4c", 16], [GOLD, 10.6], ["#4a3f4c", 7.6], ["#81715f", 16, [2, 10]], [ENERGY, 1.6]],
  // Chaussée d'apparat : or, pierre claire et cœur turquoise.
  express: [["rgba(40, 24, 34, 0.55)", 25], [GOLD, 21], ["#f7ecd2", 16.5], ["#33506b", 7.5], [ENERGY, 3.4]],
};
/** Couleur de loin, quand la matière ne se lit plus. */
const FAR: Readonly<Record<RoadKind, string>> = { track: "#b07f49", reinforced: "#f3dfb4", elevated: "#cdbfe0", hover: ENERGY, cargo: "#4a3f4c", express: GOLD };

/** Distances le long du tracé où planter une balise ou un pylône. */
function* along(points: readonly Point[], spacing: number, offset = spacing / 2): Generator<{ x: number; y: number; nx: number; ny: number }> {
  let next = offset;
  let walked = 0;
  for (let rank = 1; rank < points.length; rank++) {
    const [from, to] = [points[rank - 1]!, points[rank]!];
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const [dx, dy] = [(to.x - from.x) / length, (to.y - from.y) / length];
    for (; next <= walked + length; next += spacing) yield { x: from.x + dx * (next - walked), y: from.y + dy * (next - walked), nx: -dy, ny: dx };
    walked += length;
  }
}
const fill = (context: Context, color: string, points: readonly (readonly [number, number])[]) => {
  context.fillStyle = color; context.beginPath();
  points.forEach(([x, y], rank) => (rank === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
  context.closePath(); context.fill();
};
function beacon(context: Context, x: number, y: number, height: number, light: string): void {
  fill(context, "#4d3524", [[x - 2.4, y], [x + 2.4, y], [x + 1.3, y - height], [x - 1.3, y - height]]);
  context.fillStyle = light; context.beginPath(); context.arc(x, y - height - 1.6, 2.5, 0, Math.PI * 2); context.fill();
}
/** Station gardée : un pavillon bas, un toit-voile et sa lampe. */
function station(context: Context, x: number, y: number): void {
  fill(context, "rgba(40, 24, 14, 0.35)", [[x - 17, y + 3], [x + 19, y + 3], [x + 15, y - 3], [x - 13, y - 3]]);
  fill(context, "#a8804f", [[x + 8, y], [x + 14, y - 3], [x + 14, y - 13], [x + 8, y - 11]]); fill(context, "#f3dfb4", [[x - 13, y], [x + 8, y], [x + 8, y - 11], [x - 13, y - 11]]);
  fill(context, "#2c9a95", [[x - 16, y - 10], [x - 2, y - 21], [x + 17, y - 11]]); fill(context, "#33241a", [[x - 5, y], [x + 1, y], [x, y - 7], [x - 4, y - 7]]); beacon(context, x + 18, y + 2, 18, ENERGY);
}
/** Poste de garde : deux tours basses et une barrière d'énergie. */
function checkpoint(context: Context, { x, y, nx, ny }: { x: number; y: number; nx: number; ny: number }): void {
  context.strokeStyle = "#f0a04a"; context.lineWidth = 2; context.beginPath(); context.moveTo(x - nx * 14, y - ny * 14 - 8); context.lineTo(x + nx * 14, y + ny * 14 - 8); context.stroke();
  for (const side of [-1, 1]) { const [px, py] = [x + nx * 16 * side, y + ny * 16 * side]; fill(context, "#7d5c3c", [[px - 5, py + 3], [px + 5, py + 3], [px + 3.6, py - 15], [px - 3.6, py - 15]]); fill(context, GOLD, [[px - 5, py - 15], [px + 5, py - 15], [px, py - 20]]); }
}

const isIn = (area: Rect, points: readonly Point[]) => {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return Math.max(...xs) >= area.x - 50 && Math.min(...xs) <= area.x + area.width + 50 && Math.max(...ys) >= area.y - 50 && Math.min(...ys) <= area.y + area.height + 50;
};

/** Peint les routes d'une tuile. `unit` : unités du monde par pixel CSS. */
export function paintRoads(context: Context, roads: readonly RoadPlan[], area: Rect, unit: number): void {
  const isFar = unit > 2.4;
  const isNear = unit < 1.3;
  context.save();
  for (const { points, kind, state, isOwn, upgrades } of roads) {
    if (points.length < 2 || !isIn(area, points)) continue;
    const isLost = state === "abandoned";
    context.lineCap = "butt"; context.lineJoin = "round"; context.setLineDash([]);
    context.globalAlpha = isLost ? 0.42 : isOwn ? 1 : 0.86;
    const draw = (color: string, width: number, dash: readonly number[] = []) => { context.strokeStyle = color; context.lineWidth = width; context.setLineDash([...dash]); trace(context, points); context.stroke(); };
    if (state === "building") {
      // Le tracé se jalonne avant d'exister.
      draw("rgba(70, 42, 28, 0.4)", Math.max(9, unit * 2.4)); draw("#f0d38a", Math.max(5, unit * 1.6), [10, 14]);
      if (isNear) for (const { x, y } of along(points, 70)) beacon(context, x, y, 13, GOLD);
      continue;
    }
    if (isFar) {
      // Un trait net qui garde sa largeur à l'écran.
      draw("rgba(48, 30, 26, 0.6)", unit * 3.4); draw(FAR[kind], unit * (kind === "express" ? 2.4 : 1.8), isLost ? [unit * 3, unit * 5] : []);
      continue;
    }
    // Le sable reprend les routes abandonnées, morceau par morceau.
    const eaten = isLost ? [34, 26] : state === "damaged" ? [58, 9] : null;
    for (const [color, width, dash] of LOOKS[kind]) draw(state === "blockaded" && color === ENERGY ? "#f0604a" : color, Math.max(width, unit * width * 0.12), dash ?? eaten ?? []);
    context.setLineDash([]);
    if (!isNear) continue;
    const lamp = state === "blockaded" ? "#f0604a" : state === "active" ? ENERGY : "#d9c08a";
    if (kind === "elevated") for (const { x, y } of along(points, 64)) { fill(context, "#54465e", [[x - 4, y + 9], [x + 4, y + 9], [x + 2.6, y - 7], [x - 2.6, y - 7]]); fill(context, GOLD, [[x - 9, y - 6], [x + 9, y - 6], [x + 6, y - 9], [x - 6, y - 9]]); }
    else if (kind === "hover") for (const { x, y } of along(points, 38)) { context.strokeStyle = GOLD; context.lineWidth = 1.8; context.beginPath(); context.ellipse(x, y, 8, 5, 0, 0, Math.PI * 2); context.stroke(); context.fillStyle = lamp; context.beginPath(); context.arc(x, y, 2.4, 0, Math.PI * 2); context.fill(); }
    else if (!isLost) for (const { x, y, nx, ny } of along(points, upgrades.includes("beacons") ? 56 : 150, 50)) { const side = 12; beacon(context, x + nx * side, y + ny * side, upgrades.includes("beacons") ? 15 : 8, lamp); if (kind === "express") beacon(context, x - nx * side, y - ny * side, 15, lamp); }
    if (upgrades.includes("stations")) for (const { x, y, nx, ny } of along(points, 430, 190)) station(context, x + nx * 30, y + ny * 30);
    if (upgrades.includes("checkpoints")) for (const spot of along(points, 520, 260)) checkpoint(context, spot);
    if (state === "damaged") for (const { x, y } of along(points, 92, 30)) { fill(context, "rgba(233, 200, 144, 0.95)", [[x - 12, y + 4], [x - 4, y - 7], [x + 9, y - 5], [x + 13, y + 5]]); fill(context, "#6d5140", [[x + 2, y + 2], [x + 5, y - 3], [x + 8, y + 2]]); }
  }
  context.restore();
}
