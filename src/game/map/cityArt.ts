import type { CultureId, TransportId, WorkCategory, WorkId } from "@/core/types";
import type { CityLook } from "./civicPlan";
import { MASONRY, MONUMENTS, block, citadel, createArt, disc, door, energy, obelisk, sailTree, shape, stone, sunRing, withMasonry } from "./settlementArt";

type Context = CanvasRenderingContext2D;
type Pair = readonly [number, number];
const GOLD = "#e2ac3c";
const DARK = "#3b3242";
const GLOW = "#8ff5e6";
const SUMM = "#8b43d6";
const SUMM_LIGHT = "#c79bf2";

function ellipse(context: Context, color: string, x: number, y: number, rx: number, ry: number, outlined = true): void {
  context.beginPath();
  context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
  if (outlined) context.stroke();
}
/** Dôme bas : serre, étuve ou réservoir. */
function dome(context: Context, color: string, x: number, base: number, half: number, height: number): void {
  context.beginPath();
  context.ellipse(x, base, half, height, 0, Math.PI, 0);
  context.closePath();
  context.fillStyle = color;
  context.fill();
  context.stroke();
}
/** Tour effilée des grandes villes : pierre sombre, fil d'or et cœur d'énergie. */
function spire(context: Context, x: number, base: number, half: number, height: number): void {
  const { light, shade } = stone();
  shape(context, light, [[x - half, base], [x, base + 1.5], [x - 0.4, base - height], [x - half * 0.45, base - height * 0.9]]);
  shape(context, shade, [[x, base + 1.5], [x + half, base], [x + half * 0.5, base - height * 0.86], [x - 0.4, base - height]]);
  energy(context, [[x - half * 0.35, base - 3], [x - half * 0.25, base - height * 0.82]], 1.3);
  disc(context, GOLD, x - 0.4, base - height - 1.5, 1.7);
}

/** Un quartier par métier : c'est lui qui donne sa silhouette à une ville. */
const QUARTER_ART: Readonly<Record<WorkCategory, (context: Context, x: number, y: number) => void>> = {
  residential(context, x, y) { for (const [dx, dy, h] of [[-9, 0, 8], [-2, 2, 12], [5, 0, 9]] as const) block(context, x + dx, y + dy, 6, h, 2.4); },
  commercial(context, x, y) {
    const { accent, light } = stone();
    block(context, x - 9, y, 17, 6, 3);
    for (const [dx, color] of [[-7, accent], [-1, "#c9893a"], [5, light]] as const) shape(context, color, [[x + dx - 4, y - 6], [x + dx, y - 14], [x + dx + 4, y - 6]]);
  },
  industrial(context, x, y) {
    const { shade } = stone();
    block(context, x - 9, y, 17, 8, 3);
    for (const dx of [-6, 0, 6]) shape(context, shade, [[x + dx - 1.8, y - 8], [x + dx + 1.8, y - 8], [x + dx + 1.2, y - 20], [x + dx - 1.2, y - 20]]);
    disc(context, "#ff9a4a", x - 3, y - 4, 1.5); disc(context, "#ff9a4a", x + 3, y - 4, 1.5);
  },
  agricultural(context, x, y) { dome(context, "#9ed6b0", x - 5, y, 6, 8); dome(context, "#7dbf95", x + 5, y + 1, 5, 6); sailTree(context, x + 11, y, 13); },
  water(context, x, y) { ellipse(context, stone().shade, x, y, 10, 4.6); ellipse(context, "#2fb0ab", x, y - 1.4, 8.4, 3.4); energy(context, [[x, y - 1], [x, y - 13]], 1.4); },
  military(context, x, y) {
    block(context, x - 10, y, 19, 9, 3);
    for (const dx of [-10, 5]) block(context, x + dx, y + 1, 5, 15, 2);
    shape(context, "#a8442c", [[x - 7, y - 14], [x - 7, y - 23], [x + 1, y - 19]]);
  },
  scientific(context, x, y) { const { accent } = stone(); block(context, x - 7, y, 13, 6, 3); dome(context, accent, x, y - 6, 6.5, 8); energy(context, [[x, y - 12], [x + 7, y - 21]], 1.2); },
  religious(context, x, y) { const { light } = stone(); block(context, x - 8, y, 15, 9, 3); shape(context, light, [[x - 4, y - 9], [x + 4, y - 9], [x + 2, y - 22], [x - 2, y - 22]]); disc(context, GOLD, x, y - 24.5, 3); },
  administrative(context, x, y) { const { accent } = stone(); block(context, x - 9, y, 17, 10, 3); shape(context, accent, [[x - 10, y - 9], [x + 9, y - 9], [x + 12, y - 12.5], [x - 6, y - 12.5]]); obelisk(context, x + 13, y + 1, 15); },
  summ(context, x, y) { dome(context, SUMM_LIGHT, x - 4, y, 7, 8); dome(context, SUMM, x + 6, y + 1, 4.6, 5.4); },
  summat(context, x, y) { paintStill(context, x, y, 0.52); },
};

/**
 * Usine de Summat : un alambic de pierre noire. À gauche entre le Summ violet, à droite le Cristal
 * turquoise ; l'anneau d'or, au centre, les joint. Rien d'autre sur la carte n'a cette forme.
 */
function paintStill(context: Context, x: number, y: number, size: number): void {
  const at = (points: readonly Pair[]): Pair[] => points.map(([px, py]) => [x + px * size, y + py * size]);
  shape(context, "#241f33", at([[-30, 0], [30, 0], [24, -10], [-24, -10]]));
  shape(context, "#4a4160", at([[-24, -10], [24, -10], [18, -17], [-18, -17]]));
  for (const [px, color, core] of [[-19, SUMM, SUMM_LIGHT], [19, "#2aa79c", GLOW]] as const) {
    dome(context, color, x + px * size, y - 10 * size, 9 * size, 21 * size);
    disc(context, core, x + px * size, y - 19 * size, 3.2 * size);
  }
  shape(context, "#2e2740", at([[-8, -16], [8, -16], [5, -50], [-5, -50]]));
  energy(context, at([[-3.5, -18], [-2, -46]]), 1.8 * size + 0.4);
  context.save();
  context.strokeStyle = "#3f2a18"; context.lineWidth = 6.6 * size;
  context.beginPath(); context.arc(x, y - 40 * size, 13 * size, 0, Math.PI * 2); context.stroke();
  context.strokeStyle = GOLD; context.lineWidth = 4 * size;
  context.stroke();
  context.restore();
  disc(context, "#f3e6ff", x, y - 40 * size, 4.4 * size);
}

const HOUSES: readonly Pair[] = [
  [36, 80], [62, 80], [28, 74], [70, 74], [44, 86], [56, 87], [22, 80], [77, 80], [33, 68], [66, 68], [17, 74], [83, 74], [30, 87], [69, 87], [50, 91], [12, 79], [88, 79], [38, 92], [62, 92], [24, 91], [76, 91], [10, 72], [90, 71],
];
/** Places des quartiers autour du centre, de l'arrière vers l'avant. */
const PLACES: readonly Pair[] = [[25, 66], [75, 66], [17, 79], [83, 79], [33, 88], [67, 88], [50, 95]];

/** Une ville selon son âge : hameau, bourg, grande ville, métropole. Son peuple et ses quartiers la rendent unique. */
export function paintCity({ stage, culture, isSeat, quarters, isRising }: CityLook): HTMLCanvasElement {
  const { canvas, context } = createArt(stage >= 3 ? 512 : 320);
  withMasonry(culture, () => {
    const { light, mid, shade, accent } = stone();
    context.lineWidth = stage >= 3 ? 0.9 : 1.2;
    const reach = [30, 38, 45, 48][stage - 1]!;
    // Le socle : une dalle de grès qui s'élargit avec la ville.
    ellipse(context, shade, 50, 80, reach, reach * 0.4);
    ellipse(context, mid, 50, 78, reach, reach * 0.4);
    if (stage >= 2) ellipse(context, light, 50, 77.5, reach * 0.72, reach * 0.27, false);
    if (isRising) {
      // Le camp des fondateurs : tentes-voiles, obélisque de fondation et premier puits.
      for (const [x, y] of [[34, 80], [63, 79], [48, 88], [27, 74], [72, 73]] as const) { shape(context, accent, [[x - 7, y], [x, y - 11], [x + 1, y]]); shape(context, light, [[x + 1, y], [x, y - 11], [x + 8, y - 1]]); }
      obelisk(context, 50, 74, 24); energy(context, [[50, 72], [50, 54]], 1.6);
      return;
    }
    if (stage >= 3) for (let ray = 0; ray < 20; ray++) {
      const angle = (ray / 20) * Math.PI * 2;
      energyRay(context, angle, reach, stage === 4);
    }
    const [ring, houses] = [stage >= 2, [5, 10, 15, 21][stage - 1]!];
    if (ring) cityWall(context, false, reach, stage);
    if (stage === 4) { spire(context, 24, 68, 4.2, 44); spire(context, 77, 67, 4.2, 48); spire(context, 36, 62, 3.4, 40); spire(context, 65, 62, 3.4, 42); }
    else if (stage === 3) { spire(context, 31, 66, 3.8, 32); spire(context, 70, 66, 3.8, 34); }
    const back = HOUSES.slice(0, houses).filter(([, y]) => y < 78);
    const front = HOUSES.slice(0, houses).filter(([, y]) => y >= 78);
    for (const [x, y] of back) block(context, x - 3.5, y, 7, 5 + ((x * 7) % 4), 2.4);
    quarters.forEach((id, rank) => { const [x, y] = PLACES[rank]!; if (y < 78) QUARTER_ART[id](context, x, y); });
    if (isSeat) { context.save(); context.translate(50, 76); context.scale(0.82 + stage * 0.05, 0.82 + stage * 0.05); context.translate(-50, -76); MONUMENTS[culture](context); context.restore(); }
    else if (stage === 1) { ellipse(context, shade, 50, 76, 9, 4); ellipse(context, "#2fb0ab", 50, 75, 7, 3); energy(context, [[50, 75], [50, 57]], 1.5); block(context, 58, 72, 9, 12, 3); }
    else { citadel(context, 50, 77, 8 + stage * 3.2, 22 + stage * 9); if (stage >= 3) sunRing(context, 50, 71 - (22 + stage * 9), stage + 1.4); }
    for (const [x, y] of front) block(context, x - 3.5, y, 7, 4 + ((x * 5) % 4), 2.4);
    quarters.forEach((id, rank) => { const [x, y] = PLACES[rank]!; if (y >= 78) QUARTER_ART[id](context, x, y); });
    if (ring) cityWall(context, true, reach, stage);
    if (stage === 1) { sailTree(context, 26, 86, 16); door(context, 60, 72, 3.4, 5); }
  });
  return canvas;
}
function energyRay(context: Context, angle: number, reach: number, isBright: boolean): void {
  context.save();
  context.strokeStyle = isBright ? "rgba(60, 200, 188, 0.55)" : "rgba(125, 82, 44, 0.35)";
  context.lineWidth = 0.7;
  context.beginPath();
  context.moveTo(50 + Math.cos(angle) * reach * 0.5, 78 + Math.sin(angle) * reach * 0.2);
  context.lineTo(50 + Math.cos(angle) * reach * 0.94, 78 + Math.sin(angle) * reach * 0.376);
  context.stroke();
  context.restore();
}
function cityWall(context: Context, isFront: boolean, reach: number, stage: number): void {
  const { mid, shade } = stone();
  const height = 2.5 + stage * 1.3;
  const point = (ratio: number): Pair => { const angle = Math.PI * (isFront ? 0.04 + ratio * 0.92 : 1.02 + ratio * 0.96); return [50 + Math.cos(angle) * (reach - 1.5), 78 + Math.sin(angle) * (reach - 1.5) * 0.4]; };
  for (let part = 0; part < 14; part++) {
    if (isFront && (part === 6 || part === 7)) continue;
    const [a, b] = [point(part / 14), point((part + 1) / 14)];
    shape(context, part < 7 === isFront ? shade : mid, [a, b, [b[0], b[1] - height], [a[0], a[1] - height]]);
  }
}

/* ---------- Ouvrages posés sur leur case ---------- */

/** Losange d'une case, vu de biais : les rangs d'une culture s'y alignent. */
function plot(context: Context, color: string, border: string, reach = 42): void { ellipse(context, border, 50, 71, reach + 2, reach * 0.52 + 1.6); ellipse(context, color, 50, 70, reach, reach * 0.52); }
function rows(context: Context, reach: number, count: number, paint: (x: number, y: number, rank: number) => void): void {
  for (let row = 0; row < count; row++) {
    const y = 70 - reach * 0.44 + (row / (count - 1)) * reach * 0.88;
    const half = Math.sqrt(Math.max(0, 1 - ((y - 70) / (reach * 0.52)) ** 2)) * reach * 0.9;
    for (let x = 50 - half, rank = 0; x <= 50 + half; x += 7.4, rank++) paint(x + (row % 2) * 3.2, y, rank);
  }
}
/** Le plant de Summ : une tige courbe, trois lames violettes et un bouton qui luit. */
function summPlant(context: Context, x: number, y: number, size: number): void {
  context.save(); context.lineWidth = 0.55;
  shape(context, "#5b2a94", [[x, y], [x - 3.4 * size, y - 4 * size], [x - 1 * size, y - 1.4 * size]]);
  shape(context, "#7436b8", [[x, y], [x + 3.6 * size, y - 4.4 * size], [x + 1 * size, y - 1.4 * size]]);
  shape(context, SUMM, [[x - 1 * size, y], [x, y - 7.4 * size], [x + 1 * size, y]]);
  context.restore();
  context.fillStyle = "#ecd2ff"; context.beginPath(); context.arc(x, y - 7.4 * size, 1.15 * size, 0, Math.PI * 2); context.fill();
}
const WORK_ART: Partial<Record<WorkId, (context: Context) => void>> = {
  summField(context) { plot(context, "#5a3b4c", "#c9a067"); rows(context, 40, 6, (x, y) => summPlant(context, x, y, 1.05)); obelisk(context, 13, 78, 14); obelisk(context, 87, 78, 14); },
  summEstate(context) {
    plot(context, "#523346", "#d9b67c", 45);
    rows(context, 43, 7, (x, y) => { if (Math.hypot(x - 50, (y - 66) * 1.8) > 17) summPlant(context, x, y, 1); });
    block(context, 39, 70, 20, 12, 5); dome(context, SUMM_LIGHT, 49, 58, 9, 11); energy(context, [[49, 48], [49, 37]], 1.5);
    energy(context, [[10, 72], [30, 68]], 1.2); energy(context, [[70, 68], [90, 72]], 1.2);
  },
  protectedSummEstate(context) {
    plot(context, "#523346", "#d9b67c", 45);
    rows(context, 38, 6, (x, y) => summPlant(context, x, y, 0.95));
    context.save(); context.globalAlpha = 0.34; dome(context, "#bff7ee", 50, 78, 41, 46); context.restore();
    context.save(); context.strokeStyle = GOLD; context.lineWidth = 1.4;
    for (const half of [41, 27, 11]) { context.beginPath(); context.ellipse(50, 78, half, 46, 0, Math.PI, 0); context.stroke(); }
    context.restore(); disc(context, GLOW, 50, 31, 3.2);
  },
  agriculturalEstate(context) {
    plot(context, "#b98b45", "#8a5c34");
    rows(context, 40, 7, (x, y, rank) => { context.save(); context.lineWidth = 0.5; shape(context, rank % 3 === 0 ? "#8fae4c" : "#eccd62", [[x - 2.6, y], [x, y - 5.4], [x + 2.6, y]]); context.restore(); });
    block(context, 40, 58, 15, 9, 4); dome(context, "#e0c48d", 64, 58, 5, 9); sailTree(context, 17, 80, 20);
  },
  greenhouse(context) { plot(context, "#cfae78", "#8a5c34", 40); for (const [x, y] of [[33, 66], [66, 66], [49, 80]] as const) { dome(context, "#a8e6c4", x, y, 15, 17); context.save(); context.strokeStyle = GOLD; context.lineWidth = 1; context.beginPath(); context.ellipse(x, y, 6, 17, 0, Math.PI, 0); context.stroke(); context.restore(); } },
  atmosphericHarvester(context) {
    ellipse(context, "#a8804f", 50, 80, 30, 11);
    for (const [x, base, height] of [[30, 78, 44], [70, 78, 48], [50, 84, 62]] as const) { obelisk(context, x, base, height); for (const y of [0.55, 0.78]) shape(context, "#7fd6e0", [[x, base - height * y - 7], [x + 13, base - height * y - 1], [x, base - height * y + 3]]); }
    ellipse(context, "#2fb0ab", 50, 86, 13, 4.4);
  },
  undergroundExtraction(context) {
    ellipse(context, "#a8804f", 50, 78, 36, 14); ellipse(context, "#8a5c34", 50, 76, 28, 10.5); ellipse(context, "#2b2433", 50, 74.5, 20, 7.5); ellipse(context, "#2fb0ab", 50, 76.5, 13, 4);
    for (const x of [24, 76]) obelisk(context, x, 80, 34); shape(context, GOLD, [[22, 47], [78, 47], [78, 43], [22, 43]]); energy(context, [[50, 47], [50, 76]], 2);
  },
  summatFacility(context) { ellipse(context, "#6b5a72", 50, 82, 42, 14); paintStill(context, 50, 86, 1.16); },
  summatRefinery(context) { ellipse(context, "#6b5a72", 50, 82, 47, 16); paintStill(context, 28, 78, 0.62); paintStill(context, 73, 78, 0.62); paintStill(context, 50, 92, 1.04); },
};

/** Un chantier : une dalle, quatre bornes et la silhouette à venir. */
function paintYard(context: Context): void {
  ellipse(context, "#c9a067", 50, 74, 36, 17);
  for (const [x, y] of [[20, 74], [80, 74], [38, 62], [64, 88]] as const) obelisk(context, x, y, 14);
  shape(context, "#a8442c", [[50, 70], [50, 46], [64, 52], [51, 58]]); energy(context, [[36, 78], [64, 70]], 1.4);
}
export function paintWork(type: WorkId, isBuilding: boolean): HTMLCanvasElement {
  const { canvas, context } = createArt(256);
  if (isBuilding) paintYard(context); else (WORK_ART[type] ?? WORK_ART.agriculturalEstate!)(context);
  return canvas;
}

/* ---------- Convois ---------- */

/** Trois silhouettes étrangères : chaque peuple a la sienne. Celle de Memphis n'appartient qu'à elle. */
const FOREIGN_SHAPE: Readonly<Record<CultureId, "sail" | "crawler" | "barge">> = { sunthrone: "sail", duneborn: "sail", stormwalkers: "sail", terracers: "crawler", ashforged: "crawler", riftclans: "crawler", lakekeepers: "barge", grovetenders: "barge" };

/** Une voiture de convoi, tournée vers la droite, dans un cadre de 64 × 48. `isLead` : la voiture de tête. */
export function paintVehicle(transport: TransportId, isLead: boolean, foreign: CultureId | null): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [128, 96];
  const context = canvas.getContext("2d")!;
  context.scale(2, 2);
  context.lineJoin = "round"; context.lineCap = "round"; context.strokeStyle = "#2a1c14"; context.lineWidth = 1.3;
  context.fillStyle = "rgba(40, 24, 14, 0.34)"; context.beginPath(); context.ellipse(32, 41, 25, 4.6, 0, 0, Math.PI * 2); context.fill();
  if (foreign) {
    const [light, mid, shade, accent] = MASONRY[foreign];
    const kind = FOREIGN_SHAPE[foreign];
    if (kind === "sail") {
      shape(context, shade, [[10, 38], [54, 38], [49, 30], [14, 30]]); shape(context, mid, [[14, 30], [49, 30], [44, 24], [19, 24]]);
      if (isLead) { shape(context, accent, [[31, 24], [31, 3], [50, 21]]); shape(context, light, [[30, 24], [30, 7], [17, 22]]); } else shape(context, accent, [[18, 24], [31, 15], [45, 24]]);
    } else if (kind === "crawler") {
      for (const x of [15, 26, 37, 48]) shape(context, "#241a1c", [[x - 3, 32], [x + 2, 32], [x + 4, 41], [x - 1, 41]]);
      shape(context, shade, [[8, 34], [56, 34], [48, 20], [15, 20]]); shape(context, mid, [[15, 20], [48, 20], [40, 13], [22, 13]]); shape(context, accent, [[24, 34], [30, 34], [30, 15], [26, 15]]);
      if (isLead) disc(context, "#ffb35a", 51, 28, 2.6);
    } else {
      shape(context, shade, [[6, 30], [58, 30], [47, 39], [16, 39]]); shape(context, light, [[6, 30], [58, 30], [52, 25], [12, 25]]);
      dome(context, accent, isLead ? 40 : 32, 25, 9, 11); if (isLead) shape(context, mid, [[16, 25], [26, 25], [25, 12], [18, 12]]);
    }
    return canvas;
  }
  const [light, mid, shade] = MASONRY.sunthrone;
  switch (transport) {
    case "caravan":
      // Transporteur blindé du désert : coque d'or basse, voile solaire et patins d'énergie.
      energy(context, [[12, 39], [52, 39]], 2.2);
      shape(context, DARK, [[9, 37], [55, 37], [58, 31], [6, 31]]); shape(context, isLead ? GOLD : light, [[7, 31], [57, 31], [47, 21], [13, 21]]); shape(context, shade, [[34, 31], [57, 31], [47, 21], [34, 21]]);
      if (isLead) { shape(context, "#2c9a95", [[25, 21], [27, 2], [48, 19]]); shape(context, "#7fe0d4", [[25, 21], [27, 2], [12, 18]]); disc(context, GLOW, 53, 28, 2.2); }
      else { shape(context, mid, [[17, 21], [43, 21], [40, 13], [20, 13]]); energy(context, [[21, 17], [39, 17]], 1.2); }
      break;
    case "rail":
      shape(context, "#2b2433", [[4, 38], [60, 38], [60, 32], [4, 32]]); shape(context, isLead ? DARK : "#6b5a48", isLead ? [[4, 32], [61, 32], [48, 16], [4, 16]] : [[5, 32], [59, 32], [59, 17], [5, 17]]);
      shape(context, GOLD, [[4, 26], [isLead ? 56 : 59, 26], [isLead ? 54 : 59, 23], [4, 23]]); energy(context, [[6, 36], [58, 36]], 1.8); if (isLead) disc(context, GLOW, 53, 28.5, 2.2);
      break;
    case "hover":
      energy(context, [[14, 41], [50, 41]], 2.8); shape(context, shade, [[7, 31], [57, 31], [46, 37], [18, 37]]); shape(context, light, [[7, 31], [57, 31], [49, 24], [14, 24]]);
      if (isLead) { shape(context, "#2c9a95", [[34, 24], [52, 24], [45, 14], [36, 14]]); disc(context, GOLD, 20, 20, 5); } else for (const x of [16, 27, 38]) block(context, x, 24, 8, 8, 2);
      break;
    case "air":
      shape(context, "#2c9a95", [[4, 20], [32, 10], [60, 20], [32, 24]]); shape(context, GOLD, [[24, 22], [42, 22], [38, 29], [27, 29]]); shape(context, light, [[4, 20], [32, 10], [32, 17]]); energy(context, [[32, 30], [32, 36]], 1.6);
      break;
  }
  return canvas;
}
