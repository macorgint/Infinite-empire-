import { BUILDING_ART } from "./buildings";
import { DARK, GLOW, GOLD, Kit, RISE, WATER, type Pair, type Point } from "./kit";
import { ZONES, ZONE_STEP, type CityModelPlan, type House, type PlacedStructure, type ZoneId } from "./plan";

/** Zone sensible d'un bâtiment dessiné, en points de l'écran. */
export interface HitBox { id: string; x: number; y: number; w: number; h: number; depth: number }
export interface PaintedCity { hits: readonly HitBox[]; /** Trajets où passent les convois. */ lanes: readonly (readonly [Pair, Pair])[] }
export interface PaintOptions { selected: string | null; district: string | null }

/** Teinte du sol de chaque quartier, une fois pavé. */
const PAVING: Readonly<Record<ZoneId, string>> = { royal: "#ecd6a4", religious: "#ead9b2", research: "#d8d2bd", commercial: "#e6c78e", residential: "#e3c795", industrial: "#c9a67c", agricultural: "#b9b271", military: "#cfa679", gardens: "#c4bd84" };
const HALF = ZONE_STEP / 2 - 0.42;

/** Dessine la ville entière. Rien n'est inventé : chaque volume vient du plan, donc de la partie. */
export function paintCityModel(context: CanvasRenderingContext2D, width: number, height: number, plan: CityModelPlan, { selected, district }: PaintOptions = { selected: null, district: null }): PaintedCity {
  const fields = plan.structures.filter(({ isOutlying }) => isOutlying);
  const far = Math.max(plan.reach + 1.4, ...fields.map(({ u, v }) => Math.max(Math.abs(u), Math.abs(v)) * 0.82 + 1.6));
  const scale = Math.min(width / (far * 2.75), height / (far * 1.86 + 3.4));
  const kit = new Kit(context, scale, width / 2, height * 0.47 + scale * (1.1 + plan.stage * 0.12), plan.culture);
  context.lineJoin = "round";
  context.lineCap = "round";
  desert(context, width, height, plan.stage);

  if (plan.isRising) { camp(kit); return { hits: [], lanes: [] }; }

  ground(kit, plan);
  const isActive = (zone: ZoneId) => zone === "royal" || (zone === "gardens" ? plan.stage >= 3 : plan.districts[zone] > 0) || plan.houses.some(({ u, v }) => zoneAt(u, v) === zone);
  const zones = (Object.keys(ZONES) as ZoneId[]).filter(isActive);
  for (const id of zones) paving(kit, id, plan, district === id);
  const lanes = roads(kit, zones, plan);
  if (plan.networks.walls > 0) wall(kit, plan, false);

  type Item = { depth: number; draw: () => void };
  const hits: HitBox[] = [];
  const items: Item[] = [
    ...plan.houses.map((house): Item => ({ depth: house.u + house.v, draw: () => home(kit, house, plan) })),
    ...plan.structures.map((structure): Item => ({ depth: structure.u + structure.v, draw: () => { build(kit, structure, structure.id === selected); dress(kit, structure, plan.age); hits.push(boxOf(kit, structure)); } })),
    ...trees(plan, zones).map(([u, v, size]): Item => ({ depth: u + v, draw: () => kit.palm(u, v, size) })),
  ];
  if (!plan.structures.some(({ type }) => type === "palace" || type === "governorResidence")) items.push({ depth: 0, draw: () => well(kit, plan) });
  for (const { draw } of items.sort((a, b) => a.depth - b.depth)) draw();
  if (plan.networks.walls > 0) wall(kit, plan, true);
  if (plan.stage >= 5) skyline(kit, plan);
  dusk(context, width, height);
  return { hits: hits.sort((a, b) => b.depth - a.depth), lanes };
}

const zoneAt = (u: number, v: number): ZoneId => (Object.keys(ZONES) as ZoneId[]).find((id) => ZONES[id][0] === Math.round(u / ZONE_STEP) && ZONES[id][1] === Math.round(v / ZONE_STEP)) ?? "gardens";

function desert(context: CanvasRenderingContext2D, width: number, height: number, stage: number): void {
  const sky = context.createLinearGradient(0, 0, 0, height);
  for (const [stop, color] of [[0, "#1b3a63"], [0.12, "#4b7f97"], [0.24, "#e6bf86"], [0.27, "#dba866"], [0.62, "#cf9a58"], [1, "#b67c41"]] as const) sky.addColorStop(stop, color);
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
  const sun = context.createRadialGradient(width * 0.78, height * 0.14, 0, width * 0.78, height * 0.14, height * 0.34);
  sun.addColorStop(0, "rgba(255, 246, 214, 0.95)"); sun.addColorStop(0.12, "rgba(255, 226, 158, 0.7)"); sun.addColorStop(1, "rgba(255, 214, 140, 0)");
  context.fillStyle = sun;
  context.fillRect(0, 0, width, height * 0.5);
  // Des dunes au loin, puis des rides de sable.
  for (let rank = 0; rank < 3; rank++) {
    const y = height * (0.235 + rank * 0.035);
    context.fillStyle = ["#d6a868", "#cc9858", "#c58d4c"][rank]!;
    context.beginPath(); context.moveTo(0, y + 14);
    for (let x = 0; x <= width; x += width / 24) context.lineTo(x, y + Math.sin(x * 0.006 + rank * 2.1) * 9 + Math.sin(x * 0.017 + rank) * 4);
    context.lineTo(width, height); context.lineTo(0, height); context.closePath(); context.fill();
  }
  context.strokeStyle = "rgba(122, 74, 34, 0.16)"; context.lineWidth = 1;
  for (let rank = 0; rank < 16; rank++) {
    const y = height * (0.36 + rank * 0.042);
    context.beginPath();
    for (let x = 0; x <= width; x += 26) { const place = y + Math.sin(x * 0.011 + rank * 1.7) * 5; if (x === 0) context.moveTo(x, place); else context.lineTo(x, place); }
    context.stroke();
  }
  void stage;
}
function dusk(context: CanvasRenderingContext2D, width: number, height: number): void {
  const shade = context.createRadialGradient(width / 2, height * 0.52, height * 0.3, width / 2, height * 0.52, width * 0.72);
  shade.addColorStop(0, "rgba(60, 26, 12, 0)"); shade.addColorStop(1, "rgba(60, 26, 12, 0.32)");
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);
}

const square = (reach: number, z: number, cut = 0.34): Point[] => { const [a, b] = [reach, reach * (1 - cut)]; return [[-b, -a, z], [b, -a, z], [a, -b, z], [a, b, z], [b, a, z], [-b, a, z], [-a, b, z], [-a, -b, z]]; };

/** La dalle de la ville : du sable tassé d'abord, puis de la pierre. */
function ground(kit: Kit, { reach, stage, networks }: CityModelPlan): void {
  kit.face("rgba(92, 50, 22, 0.28)", square(reach + 0.35, -0.12));
  kit.face(stage >= 3 ? "#d8b377" : "#d6ab6b", square(reach, 0));
  if (stage >= 2) kit.edge(square(reach, 0), stage >= 4 ? GOLD : "#a87843", 0.1, true);
  // Un canal ceinture les villes qui maîtrisent l'eau.
  if (networks.water > 0) { const ring = square(reach - 0.42, 0.01); kit.edge(ring, "#8a6640", 0.42, true); kit.edge(ring, WATER, 0.12 + Math.min(0.2, networks.water * 0.03), true); }
}
function paving(kit: Kit, id: ZoneId, plan: CityModelPlan, isLit: boolean): void {
  const [u, v] = [ZONES[id][0] * ZONE_STEP, ZONES[id][1] * ZONE_STEP];
  const weight = id === "gardens" ? plan.stage : id === "royal" ? Math.max(2, plan.districts.royal) : plan.districts[id];
  const half = Math.min(HALF, 1.7 + weight * 0.16);
  const reach = plan.reach - 0.3;
  const inside = (value: number) => Math.min(reach, Math.max(-reach, value));
  const corners: Point[] = [[inside(u - half), inside(v - half), 0.01], [inside(u + half), inside(v - half), 0.01], [inside(u + half), inside(v + half), 0.01], [inside(u - half), inside(v + half), 0.01]];
  kit.face(PAVING[id], corners);
  if (isLit) { kit.face("rgba(143, 245, 230, 0.35)", corners); kit.edge(corners, GLOW, 0.12, true); }
  else if (plan.stage >= 3) kit.edge(corners, "rgba(125, 82, 44, 0.45)", 0.05, true);
}
/** Avenues entre les quartiers : pistes de sable, puis dalles, puis lignes d'énergie. */
function roads(kit: Kit, zones: readonly ZoneId[], { reach, networks, stage }: CityModelPlan): (readonly [Pair, Pair])[] {
  const lanes: (readonly [Pair, Pair])[] = [];
  const edge = reach - 0.1;
  const width = 0.3 + Math.min(0.5, networks.roads * 0.09);
  for (const at of [-ZONE_STEP / 2, ZONE_STEP / 2]) for (const isAcross of [true, false]) {
    if (!zones.some((id) => Math.sign(ZONES[id][isAcross ? 1 : 0]) === Math.sign(at)) && stage < 2) continue;
    const [from, to]: [Point, Point] = isAcross ? [[-edge, at, 0.02], [edge, at, 0.02]] : [[at, -edge, 0.02], [at, edge, 0.02]];
    kit.edge([from, to], networks.roads > 0 ? "#b88a55" : "#c39355", width + 0.12);
    if (networks.roads > 0) kit.edge([from, to], "#f0dcae", width);
    if (networks.energy > 0) kit.beam([from, to], GLOW, 0.035 + Math.min(0.06, networks.energy * 0.01));
    lanes.push([kit.at(from), kit.at(to)]);
  }
  // La route du désert, quand une route de commerce part d'ici.
  if (networks.roads > 0) { const out: Point[] = [[edge, ZONE_STEP / 2, 0.02], [edge + 14, ZONE_STEP / 2 + 1.2, 0.02]]; kit.edge(out, "#b88a55", width + 0.1); kit.edge(out, "#ecd09a", width); lanes.push([kit.at(out[0]!), kit.at(out[1]!)]); }
  return lanes;
}
/** Enceinte : le côté du fond avant les maisons, le côté du spectateur après. */
function wall(kit: Kit, { reach, networks }: CityModelPlan, isFront: boolean): void {
  const h = 0.32 + Math.min(0.55, networks.walls * 0.07);
  const ring = square(reach + 0.05, 0);
  ring.forEach((from, rank) => {
    const to = ring[(rank + 1) % ring.length]!;
    if ((from[0] + from[1] + to[0] + to[1] > 0.1) !== isFront) return;
    const isLight = to[0] < from[0];
    const top = (point: Point): Point => [point[0], point[1], h];
    kit.face(isFront ? (isLight ? kit.stone[0] : kit.stone[1]) : kit.stone[1], [from, to, top(to), top(from)]);
    kit.edge([top(from), top(to)], GOLD, 0.07);
  });
  for (const [u, v] of ring) if ((u + v > 0) === isFront) { kit.taper(u, v, 0.55, 0.55, 0, h + 0.45, 0.8, kit.pale); kit.orb(u, v, h + 0.56, 0.06, GLOW); }
}

function home(kit: Kit, { u, v, size, height, tone, isTower }: House, { stage }: CityModelPlan): void {
  const faces = tone < 0.55 ? kit.pale : kit.stone;
  kit.shadow(u, v, size, size, height);
  if (isTower) {
    kit.taper(u, v, size, size, 0, height, 0.74, faces);
    kit.windows(u, v, size * 0.88, size * 0.88, 0.1, height, Math.round(2 + height), GLOW);
    kit.orb(u, v, height + 0.12, 0.06, stage === 6 ? GLOW : GOLD);
    return;
  }
  kit.taper(u, v, size, size * 0.9, 0, height, 0.93, faces);
  if (tone > 0.72) kit.dome(u, v, height, size * 0.26, size * 0.3, kit.accent);
  else if (tone > 0.4) kit.band(u, v, size * 0.94, size * 0.84, height - 0.07, 0.07, tone > 0.56 ? "#b8683f" : kit.accent);
}
/** Le centre d'une ville sans palais : le puits de lumière de ses fondateurs. */
function well(kit: Kit, { stage }: CityModelPlan): void {
  kit.disk(0, 0, 0.02, 1.1, kit.stone[1]); kit.disk(0, 0, 0.05, 0.95, kit.stone[2]); kit.disk(0, 0, 0.06, 0.62, WATER);
  kit.beam([[0, 0, 0.1], [0, 0, 1.2 + stage * 0.3]], GLOW, 0.08); kit.orb(0, 0, 1.3 + stage * 0.3, 0.12, GLOW);
}
function trees({ stage, reach, networks }: CityModelPlan, zones: readonly ZoneId[]): (readonly [number, number, number])[] {
  const list: (readonly [number, number, number])[] = [];
  const water = Math.min(4, networks.water);
  for (let at = -reach + 1; at < reach - 0.6; at += 5.2 - water * 0.7) list.push([at, ZONE_STEP / 2 + 0.55, 0.55], [ZONE_STEP / 2 + 0.55, at, 0.55]);
  if (zones.includes("gardens")) for (let rank = 0; rank < 3 + stage + water * 2; rank++) list.push([-ZONE_STEP + Math.cos(rank * 2.4) * (0.6 + rank * 0.14), -ZONE_STEP + Math.sin(rank * 2.4) * (0.6 + rank * 0.14), 0.45 + (rank % 3) * 0.12]);
  return list.filter(([u, v]) => Math.abs(u) < reach - 0.7 && Math.abs(v) < reach - 0.7);
}

function build(kit: Kit, structure: PlacedStructure, isSelected: boolean): void {
  const { type, u, v, size, level, rising, paused } = structure;
  const { context } = kit;
  const lot = { u, v, s: size, level: Math.max(1, level) };
  const outline: Point[] = [[u - size * 0.56, v - size * 0.56, 0.03], [u + size * 0.56, v - size * 0.56, 0.03], [u + size * 0.56, v + size * 0.56, 0.03], [u - size * 0.56, v + size * 0.56, 0.03]];
  if (isSelected) { kit.face("rgba(143, 245, 230, 0.5)", outline); kit.edge(outline, "#ffffff", 0.09, true); }
  context.save();
  if (level === 0) context.globalAlpha = 0.4;
  else if (paused) context.globalAlpha = 0.72;
  BUILDING_ART[type](kit, lot);
  context.restore();
  if (rising === null) return;
  // Un chantier : des bornes d'or, des échafauds et une grue.
  const h = 0.9 + rising * 0.2;
  for (const [a, b] of [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]] as const) kit.edge([[u + a * size, v + b * size, 0], [u + a * size, v + b * size, h]], "#7a4b22", 0.06);
  for (const z of [h * 0.4, h * 0.8]) kit.edge([[u - size / 2, v + size / 2, z], [u + size / 2, v + size / 2, z], [u + size / 2, v - size / 2, z]], "#b98342", 0.05);
  kit.edge([[u, v, 0], [u, v, h + 0.8]], DARK[0], 0.08); kit.edge([[u, v, h + 0.8], [u + 0.9, v - 0.2, h + 0.7]], GOLD, 0.07); kit.edge([[u + 0.8, v - 0.18, h + 0.7], [u + 0.8, v - 0.18, h * 0.5]], "#3b2a1c", 0.025);
}
/** Ce que l'âge ajoute aux façades. Un ouvrage dépassé garde son allure ; un monument reçoit son socle d'or. */
function dress(kit: Kit, { u, v, size, level, era, isOutlying }: PlacedStructure, age: number): void {
  if (level === 0 || era === "dated") return;
  const half = size * 0.52;
  if (era === "monument") {
    for (const [a, b] of [[-half, half], [half, -half]] as const) { kit.taper(u + a, v + b, 0.2, 0.2, 0, 1.15, 0.45, [GOLD, "#a87420", "#f4d684"]); kit.orb(u + a, v + b, 1.24, 0.07, "#fff0bf"); }
    kit.edge([[u - half, v + half, 0.04], [u + half, v + half, 0.04], [u + half, v - half, 0.04]], GOLD, 0.09);
    return;
  }
  if (isOutlying || size < 1.2 || age < 3) return;
  const front = [[-half, half], [half, half], [half, -half]] as const;
  // Bornes sculptées, puis lampes de science, puis lumière de crystal d'une borne à l'autre.
  for (const [a, b] of front) { kit.taper(u + a, v + b, 0.12, 0.12, 0, 0.5, 0.7); kit.orb(u + a, v + b, 0.58, 0.05, age >= 5 ? GLOW : GOLD); }
  if (age === 7) kit.beam(front.map(([a, b]): Point => [u + a, v + b, 0.58]), GLOW, 0.03);
}
function boxOf(kit: Kit, { id, u, v, size, level }: PlacedStructure): HitBox {
  const [x, y] = kit.at([u, v, 0]);
  const half = size * kit.scale;
  const tall = (1.1 + level * 0.32) * kit.scale * RISE;
  return { id, x: x - half * 0.85, y: y - tall, w: half * 1.7, h: tall + half * 0.42, depth: u + v };
}

/** Les plus grandes villes portent leur soleil : un anneau au-dessus du palais, et des lueurs qui passent. */
function skyline(kit: Kit, { stage, reach }: CityModelPlan): void {
  const z = 7.2;
  kit.ring(0, 0, z, stage === 6 ? 1.9 : 1.4, 0.12);
  kit.orb(0, 0, z, stage === 6 ? 0.34 : 0.22, "#ffe6a0");
  if (stage < 6) return;
  kit.context.save(); kit.context.globalAlpha = 0.6;
  kit.beam([[-reach, 0, 4.2], [0, 0, z], [reach, 0, 4.2]], GLOW, 0.025); kit.beam([[0, -reach, 4.2], [0, 0, z], [0, reach, 4.2]], GLOW, 0.025);
  kit.context.restore();
}
/** Les tentes-voiles des fondateurs. */
function camp(kit: Kit): void {
  kit.disk(0, 0, 0, 2.6, "rgba(120, 72, 32, 0.25)");
  for (const [u, v, size] of [[-1.6, -0.4, 1.1], [0.2, -1.8, 1], [1.7, 0.1, 1.2], [-0.2, 1.8, 1.1], [1.4, 1.7, 0.9]] as const) { kit.shadow(u, v, size, size, 0.7); kit.taper(u, v, size, size, 0, 0.85, 0, ["#2c9a95", "#155f5e", GOLD]); }
  well(kit, { stage: 1 } as CityModelPlan);
}
