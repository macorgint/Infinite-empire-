import type { BuildingType, WorkId } from "@/core/types";
import { DARK, GLOW, GOLD, WATER, type Faces, type Kit } from "./kit";

/** Une place où bâtir : son centre, son côté, et le niveau de ce qui s'y dresse. */
export interface Lot { u: number; v: number; s: number; level: number }
type Draw = (kit: Kit, lot: Lot) => void;

const SUMM: Faces = ["#8b43d6", "#5b2a94", "#c79bf2"];
const GLASS: Faces = ["#a8e6c4", "#5fae8e", "#d8fbe6"];
const NAVY: Faces = ["#33568c", "#1d3a63", "#4e77b4"];
const RUST: Faces = ["#c46a42", "#8a3f29", "#df8c5c"];

/* ---------- Silhouettes ---------- */

const plinth = (kit: Kit, { u, v, s }: Lot, h = 0.1, faces?: Faces) => kit.block(u, v, s, s, 0, h, faces);

/** Terrasses : le corps de l'architecture de Nephar. */
const terraces = (accent: "teal" | "gold", tiers = 3): Draw => (kit, lot) => {
  const { u, v, s, level } = lot;
  kit.shadow(u, v, s, s, 1 + level * 0.3);
  const count = Math.min(6, tiers + Math.floor(level / 2));
  let z = 0;
  for (let tier = 0; tier < count; tier++) {
    const [w, h] = [s * (1 - tier * (0.72 / count)), 0.34 + level * 0.05];
    kit.taper(u, v, w, w, z, h, 0.94, tier % 2 ? kit.pale : kit.stone);
    kit.band(u, v, w * 0.95, w * 0.95, z + h - 0.07, 0.07, accent === "teal" ? kit.accent : GOLD);
    z += h;
  }
  kit.beam([[u, v + s / 2, 0.05], [u, v + s * 0.16, z]], GLOW, 0.05);
  kit.orb(u, v, z + 0.12, 0.1, GLOW);
};
const hall = (accent: string, faces?: Faces): Draw => (kit, { u, v, s, level }) => {
  const h = 0.5 + level * 0.14;
  kit.shadow(u, v, s, s * 0.8, h);
  kit.block(u, v, s, s * 0.86, 0, 0.1);
  kit.taper(u, v, s * 0.88, s * 0.7, 0.1, h, 0.92, faces ?? kit.pale);
  kit.band(u, v, s * 0.84, s * 0.66, h - 0.02, 0.1, accent);
  kit.windows(u, v, s * 0.88, s * 0.7, 0.1, h, 1 + Math.floor(level / 2), "#4a3222");
};
const domes = (color: string, count = 1): Draw => (kit, { u, v, s, level }) => {
  const h = 0.36 + level * 0.07;
  kit.shadow(u, v, s, s, h + 0.5);
  kit.block(u, v, s, s, 0, h, kit.pale);
  kit.band(u, v, s, s, h - 0.08, 0.08, GOLD);
  if (count === 1) { kit.dome(u, v, h, s * 0.33, s * 0.5, color); kit.orb(u, v, h + s * 0.5, 0.07, GOLD); }
  else for (const [du, dv] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]] as const) kit.dome(u + du * s, v + dv * s, h, s * 0.19, s * 0.3, color);
};
const spire = (faces: Faces | null, crown: string, tall = 1): Draw => (kit, { u, v, s, level }) => {
  const h = (1.5 + level * 0.42) * tall;
  kit.shadow(u, v, s, s, h);
  plinth(kit, { u, v, s, level }, 0.16);
  kit.taper(u, v, s * 0.66, s * 0.66, 0.16, h, 0.42, faces ?? kit.pale);
  kit.windows(u, v, s * 0.5, s * 0.5, 0.3, h * 0.8, 2 + level, GLOW);
  kit.beam([[u + s * 0.33, v + s * 0.33, 0.2], [u + s * 0.14, v + s * 0.14, h]], GLOW, 0.045);
  kit.orb(u, v, h + 0.3, 0.1, crown);
};
const stacks = (glow: string, faces: Faces = DARK): Draw => (kit, { u, v, s, level }) => {
  kit.shadow(u, v, s, s, 1);
  kit.block(u, v, s, s * 0.9, 0, 0.42, faces);
  kit.band(u, v, s, s * 0.9, 0.16, 0.09, glow);
  for (let rank = 0; rank < Math.min(4, 1 + level); rank++) {
    const [du, dv] = ([[-0.25, -0.2], [0.22, -0.2], [-0.25, 0.2], [0.22, 0.2]] as const)[rank]!;
    kit.drum(u + du * s, v + dv * s, 0.42, s * 0.1, 0.6 + level * 0.12, kit.stone, 0.72);
    kit.orb(u + du * s, v + dv * s, 1.06 + level * 0.12, 0.06, glow);
  }
};
const silos = (color: string): Draw => (kit, { u, v, s, level }) => {
  kit.shadow(u, v, s, s, 0.9);
  plinth(kit, { u, v, s, level });
  for (const [du, dv] of ([[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]] as const).slice(0, Math.min(4, 1 + level))) {
    kit.drum(u + du * s, v + dv * s, 0.1, s * 0.17, 0.55 + level * 0.08, kit.pale);
    kit.dome(u + du * s, v + dv * s, 0.65 + level * 0.08, s * 0.17, 0.22, color);
  }
};
const basin: Draw = (kit, { u, v, s, level }) => {
  kit.block(u, v, s, s, 0, 0.2 + level * 0.03);
  const z = 0.2 + level * 0.03;
  kit.disk(u, v, z, s * 0.42, "#8a6640");
  kit.disk(u, v, z + 0.005, s * 0.37, WATER);
  kit.disk(u - 0.05, v - 0.05, z + 0.01, s * 0.2, "#7fe0d4");
  kit.beam([[u, v, z], [u, v, z + 0.5 + level * 0.12]], GLOW, 0.05);
};
const sails = (colors: readonly string[]): Draw => (kit, { u, v, s, level }) => {
  kit.shadow(u, v, s, s, 0.6);
  plinth(kit, { u, v, s, level }, 0.12, kit.pale);
  const spots = ([[-0.27, -0.27], [0.25, -0.25], [-0.25, 0.25], [0.27, 0.27], [0, 0]] as const).slice(0, Math.min(5, 2 + level));
  spots.forEach(([du, dv], rank) => {
    const [a, b, w] = [u + du * s, v + dv * s, s * 0.2];
    kit.block(a, b, w * 1.3, w * 1.3, 0.12, 0.18);
    kit.taper(a, b, w * 2.1, w * 2.1, 0.32, 0.36 + (rank === 4 ? 0.3 : 0), 0, [colors[rank % colors.length]!, "#7d4a2a", GOLD]);
  });
};
const houses = (tall: number, faces?: Faces): Draw => (kit, { u, v, s, level }) => {
  plinth(kit, { u, v, s, level }, 0.06);
  for (const [du, dv, k] of [[-0.26, -0.26, 1], [0.24, -0.24, 0.7], [-0.24, 0.24, 0.8], [0.26, 0.26, 0.55]] as const) {
    const h = (0.4 + level * 0.16) * tall * k + 0.14;
    kit.taper(u + du * s, v + dv * s, s * 0.4, s * 0.4, 0.06, h, 0.92, faces ?? kit.pale);
    kit.band(u + du * s, v + dv * s, s * 0.38, s * 0.38, h - 0.02, 0.06, kit.accent);
    if (tall > 1.4) kit.windows(u + du * s, v + dv * s, s * 0.4, s * 0.4, 0.1, h, 3, GLOW);
  }
};
const fort = (accent: string): Draw => (kit, { u, v, s, level }) => {
  const h = 0.4 + level * 0.09;
  kit.shadow(u, v, s, s, h + 0.4);
  kit.block(u, v, s, s, 0, h);
  kit.block(u, v, s * 0.6, s * 0.6, h, 0.02, ["#8a6640", "#8a6640", "#c49a62"]);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { kit.taper(u + a * s * 0.4, v + b * s * 0.4, s * 0.24, s * 0.24, 0, h + 0.42, 0.86, kit.pale); kit.band(u + a * s * 0.4, v + b * s * 0.4, s * 0.21, s * 0.21, h + 0.3, 0.08, accent); }
  kit.edge([[u, v, h], [u, v, h + 1.1]], "#4a3222", 0.04);
  kit.face(accent, [[u, v, h + 1.1], [u + 0.42, v, h + 0.95], [u, v, h + 0.76]]);
};
const temple = (tall: number): Draw => (kit, { u, v, s, level }) => {
  kit.shadow(u, v, s, s, 1.2 * tall);
  kit.taper(u, v, s, s, 0, 0.3, 0.9);
  kit.taper(u, v, s * 0.8, s * 0.8, 0.3, 0.3, 0.9, kit.pale);
  const h = (0.9 + level * 0.18) * tall;
  kit.taper(u, v, s * 0.5, s * 0.5, 0.6, h, 0.12, [GOLD, "#a8742a", "#fbe08a"]);
  kit.beam([[u, v + s * 0.45, 0.02], [u, v + s * 0.25, 0.6]], GLOW, 0.05);
  kit.ring(u, v, 0.86 + h, 0.2 * tall + 0.05, 0.05);
  for (const [a, b] of [[-0.44, 0.44], [0.44, -0.44]] as const) kit.taper(u + a * s, v + b * s, 0.12, 0.12, 0, 0.8, 0.4, kit.pale);
};
const monument: Draw = (kit, { u, v, s }) => {
  kit.shadow(u, v, s, s, 2);
  kit.block(u, v, s, s, 0, 0.12); kit.block(u, v, s * 0.6, s * 0.6, 0.12, 0.16, DARK);
  kit.taper(u, v, s * 0.3, s * 0.3, 0.28, 2.1, 0.5, kit.pale); kit.taper(u, v, s * 0.15, s * 0.15, 2.38, 0.24, 0, [GOLD, "#a8742a", GOLD]);
  kit.beam([[u + 0.02, v + s * 0.15, 0.3], [u + 0.01, v + s * 0.09, 2.3]], GLOW, 0.04);
};
const plaza: Draw = (kit, { u, v, s }) => {
  kit.block(u, v, s, s, 0, 0.06, kit.pale); kit.disk(u, v, 0.065, s * 0.4, GOLD); kit.disk(u, v, 0.07, s * 0.34, kit.stone[2]); kit.disk(u, v, 0.075, s * 0.15, WATER);
  for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]] as const) kit.palm(u + a * s, v + b * s, 0.5);
};
const observatory: Draw = (kit, { u, v, s, level }) => {
  kit.shadow(u, v, s, s, 1.2);
  kit.block(u, v, s, s, 0, 0.3); kit.drum(u, v, 0.3, s * 0.3, 0.4 + level * 0.12, kit.pale);
  const z = 0.7 + level * 0.12;
  kit.dome(u, v, z, s * 0.32, s * 0.46, "#33568c"); kit.beam([[u, v, z + 0.4], [u + 0.5, v - 0.5, z + 1.1]], GLOW, 0.05); kit.ring(u, v, z + 0.35, 0.34, 0.035);
};
const mirrors: Draw = (kit, { u, v, s, level }) => {
  plinth(kit, { u, v, s, level });
  kit.taper(u, v, s * 0.24, s * 0.24, 0.1, 1.1 + level * 0.2, 0.5, DARK); kit.orb(u, v, 1.35 + level * 0.2, 0.17, "#ffd66b");
  for (const [a, b] of [[-0.36, 0.1], [0.1, -0.36], [-0.2, 0.38], [0.38, -0.1], [0.32, 0.34]] as const) { kit.face(GLOW, [[u + a * s - 0.12, v + b * s + 0.12, 0.12], [u + a * s + 0.12, v + b * s - 0.12, 0.12], [u + a * s + 0.05, v + b * s - 0.17, 0.42], [u + a * s - 0.17, v + b * s + 0.05, 0.42]]); }
};
const crystal: Draw = (kit, { u, v, s, level }) => {
  kit.shadow(u, v, s, s, 0.9); kit.block(u, v, s, s, 0, 0.34, DARK); kit.band(u, v, s, s, 0.26, 0.08, GOLD);
  for (const [a, b, h] of [[0, 0, 1], [-0.24, 0.16, 0.6], [0.24, 0.06, 0.7], [0.04, -0.26, 0.55]] as const) kit.taper(u + a * s, v + b * s, s * 0.17, s * 0.17, 0.34, h * (0.7 + level * 0.12), 0.1, ["#6fe3d6", "#2aa79c", "#d6fffa"]);
};
/** L'alambic du Summat : le Summ d'un côté, le Cristal de l'autre, l'anneau d'or entre les deux. */
const still = (size: number): Draw => (kit, { u, v, s, level }) => {
  kit.shadow(u, v, s, s, 1.4 * size); kit.block(u, v, s, s, 0, 0.22, ["#4a4160", "#241f33", "#6b5a72"]);
  kit.dome(u - s * 0.27, v + s * 0.27, 0.22, s * 0.19, s * 0.46, SUMM[0]); kit.dome(u + s * 0.27, v - s * 0.27, 0.22, s * 0.19, s * 0.46, "#2aa79c");
  kit.taper(u, v, s * 0.28, s * 0.28, 0.22, (0.9 + level * 0.1) * size, 0.6, ["#4a4160", "#241f33", "#8a7ba0"]);
  kit.ring(u, v, (1.1 + level * 0.1) * size, 0.3 * size, 0.08); kit.orb(u, v, (1.1 + level * 0.1) * size, 0.1, "#e9d2ff");
};
const field = (crop: Faces, soil: string, extra?: Draw): Draw => (kit, lot) => {
  const { u, v, s, level } = lot;
  kit.face("#8a5c34", [[u - s / 2, v - s / 2, 0], [u + s / 2, v - s / 2, 0], [u + s / 2, v + s / 2, 0], [u - s / 2, v + s / 2, 0]]);
  const inner = s * 0.46;
  kit.face(soil, [[u - inner, v - inner, 0.02], [u + inner, v - inner, 0.02], [u + inner, v + inner, 0.02], [u - inner, v + inner, 0.02]]);
  const rows = 6;
  for (let row = 0; row < rows; row++) {
    const at = v - inner + ((row + 0.5) * inner * 2) / rows;
    kit.block(u, at, inner * 1.9, 0.2, 0.02, 0.09 + level * 0.035, crop);
  }
  kit.beam([[u - s / 2, v, 0.04], [u + s / 2, v, 0.04]], WATER, 0.05);
  extra?.(kit, lot);
};
const farmhouse: Draw = (kit, { u, v, s }) => { kit.block(u - s * 0.34, v - s * 0.34, s * 0.24, s * 0.2, 0, 0.45, kit.pale); kit.dome(u - s * 0.1, v - s * 0.36, 0, s * 0.08, 0.5, GOLD); };
const glasshouse: Draw = (kit, { u, v, s, level }) => {
  kit.block(u, v, s, s, 0, 0.08);
  for (const [a, b] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]] as const) { kit.dome(u + a * s, v + b * s, 0.08, s * 0.2, s * (0.24 + level * 0.02), GLASS[0]); }
  kit.beam([[u - s / 2, v, 0.1], [u + s / 2, v, 0.1]], GLOW, 0.04);
};
const wells = (deep: boolean): Draw => (kit, { u, v, s, level }) => {
  kit.disk(u, v, 0.01, s * 0.46, "#a8804f"); kit.disk(u, v, 0.02, s * 0.34, "#3b2a24"); kit.disk(u, v, 0.03, s * 0.24, WATER);
  for (const [a, b] of [[-0.3, 0.3], [0.3, -0.3]] as const) kit.taper(u + a * s, v + b * s, s * 0.09, s * 0.09, 0, (deep ? 1.2 : 0.8) + level * 0.12, 0.6, kit.pale);
  const z = (deep ? 1.2 : 0.8) + level * 0.12;
  kit.edge([[u - 0.3 * s, v + 0.3 * s, z], [u + 0.3 * s, v - 0.3 * s, z]], GOLD, 0.08); kit.beam([[u, v, 0.05], [u, v, z]], GLOW, 0.06);
};
const harvesters: Draw = (kit, { u, v, s, level }) => {
  kit.disk(u, v, 0.01, s * 0.44, "#c49a62");
  for (const [a, b, h] of [[-0.25, 0.05, 1.3], [0.05, -0.28, 1.5], [0.18, 0.2, 1.1]] as const) {
    const [x, y, top] = [u + a * s, v + b * s, h + level * 0.12];
    kit.taper(x, y, 0.2, 0.2, 0, top, 0.5, kit.pale);
    for (const k of [0.55, 0.85]) kit.face("#7fd6e0", [[x, y, top * k], [x + 0.55, y - 0.35, top * k + 0.12], [x + 0.35, y - 0.5, top * k - 0.16]]);
  }
};
const roadNode: Draw = (kit, { u, v, s, level }) => {
  kit.block(u, v, s, s, 0, 0.05, kit.pale); kit.beam([[u - s / 2, v, 0.06], [u + s / 2, v, 0.06]], GLOW, 0.05); kit.beam([[u, v - s / 2, 0.06], [u, v + s / 2, 0.06]], GLOW, 0.05);
  kit.block(u, v, s * 0.34, s * 0.34, 0.05, 0.3 + level * 0.08); kit.taper(u, v, s * 0.5, s * 0.5, 0.38 + level * 0.08, 0.4, 0, [kit.accent, "#155f5e", GOLD]);
};
const quarry: Draw = (kit, { u, v, s, level }) => {
  kit.disk(u, v, 0.01, s * 0.48, "#b98a55"); kit.disk(u, v, 0.02, s * 0.36, "#966a40"); kit.disk(u, v, 0.03, s * 0.22, "#6f4a2e");
  for (let rank = 0; rank < 2 + level; rank++) { const angle = rank * 1.7; kit.block(u + Math.cos(angle) * s * 0.36, v + Math.sin(angle) * s * 0.36, 0.26, 0.26, 0, 0.2, kit.pale); }
  kit.taper(u - s * 0.3, v - s * 0.3, 0.12, 0.12, 0, 1.2, 0.6, DARK); kit.edge([[u - s * 0.3, v - s * 0.3, 1.2], [u + s * 0.1, v + s * 0.1, 0.9]], GOLD, 0.06);
};
const palace: Draw = (kit, lot) => { terraces("teal", 4)(kit, { ...lot, s: lot.s * 1.12, level: lot.level + 2 }); kit.ring(lot.u, lot.v, 2.9 + lot.level * 0.42, 0.42 + lot.level * 0.06, 0.08); };
const vehicles: Draw = (kit, lot) => { hall("#a8442c", DARK)(kit, lot); kit.block(lot.u + lot.s * 0.2, lot.v + lot.s * 0.5, 0.3, 0.18, 0, 0.14, [GOLD, "#a8742a", "#fbe08a"]); };
const port: Draw = (kit, lot) => { const { u, v, s } = lot; kit.face(WATER, [[u, v, 0.01], [u + s / 2, v, 0.01], [u + s / 2, v + s / 2, 0.01], [u, v + s / 2, 0.01]]); hall(kit.accent)(kit, { ...lot, u: u - s * 0.2, v: v - s * 0.2, s: s * 0.6 }); kit.taper(u + s * 0.3, v + s * 0.3, 0.5, 0.22, 0.05, 0.3, 0.1, [GOLD, "#8a3f29", GOLD]); };
const school = (crown: string, faces?: Faces): Draw => (kit, lot) => { hall(crown, faces)(kit, lot); const h = 0.6 + lot.level * 0.14; kit.dome(lot.u, lot.v, h, lot.s * 0.17, lot.s * 0.24, crown); };

/** Une forme par usage : on reconnaît un marché, une école ou une forge sans lire son nom. */
export const BUILDING_ART: Readonly<Record<WorkId | BuildingType, Draw>> = {
  palace, administration: terraces("gold"), temple: temple(1.1), training: fort("#a8442c"), walls: fort("#33568c"), observatory, sunwell: mirrors, foundry: stacks("#ff9a4a"), infirmary: domes("#cfeee6"), estate: glasshouse, granary: silos(GOLD), quarry, market: sails(["#2c9a95", "#c4552f", "#e2ac3c"]),
  workshop: stacks("#ffb45e", RUST), warehouse: hall("#7d5c22"), wells: wells(false), irrigation: basin, roads: roadNode, reservoir: basin,

  workerHousing: houses(0.8), residentialComplex: houses(1.3), nobleResidence: domes("#33568c"), habitatTower: houses(2.7, NAVY), protectedHousing: domes("#e7d3a0", 4), scholarsQuarter: school("#33568c", GLASS), industrialHousing: houses(1.1, RUST), agriculturalSettlement: houses(0.7, GLASS),
  royalMarket: sails(["#2c9a95", "#c4552f", "#e2ac3c"]), tradeExchange: terraces("gold", 2), merchantQuarter: sails(["#c4552f", "#33568c"]), caravanserai: fort(GOLD), commercialPort: port, customsStation: hall("#33568c"), merchantGuild: school(GOLD), tradeAcademy: school("#c4552f"),
  resourceWorkshop: stacks("#ffb45e", RUST), manufacturingComplex: stacks("#ff9a4a"), crystalRefinery: crystal, energyFacility: mirrors, automatedPlant: stacks(GLOW, NAVY), artisanQuarter: houses(0.9, RUST), technicalCenter: school("#c46a42", RUST), manufacturingSchool: school("#c46a42", DARK),
  agriculturalEstate: field(["#eccd62", "#b98b45", "#f6df8d"], "#b98b45", farmhouse), greenhouse: glasshouse, hydroponics: domes(GLASS[0], 4), grainStorage: silos(GOLD), restorationStation: domes("#7dbf95"), agriculturalTraining: school("#7dbf95"),
  irrigationNetwork: basin, waterReservoir: basin, atmosphericHarvester: harvesters, undergroundExtraction: wells(true), waterDistribution: basin, waterRecycling: domes(WATER, 4),
  recruitmentGrounds: fort("#a8442c"), barracks: fort("#a8442c"), armory: hall("#a8442c", DARK), vehicleAssembly: vehicles, logisticsCenter: hall(GOLD, NAVY), defensiveWorks: fort("#33568c"), militaryAcademy: school("#a8442c"),
  researchInstitute: observatory, academy: school("#33568c"), university: domes("#33568c", 4), crystalLaboratory: crystal, computingCenter: spire(NAVY, GLOW, 1.1),
  templeOfNephar: temple(1), grandSanctuary: temple(1.6), royalMonument: monument, ceremonialPlaza: plaza, mausoleum: (kit, { u, v, s, level }) => { kit.shadow(u, v, s, s, 1.2); kit.taper(u, v, s, s, 0, 1.3 + level * 0.1, 0.02, DARK); kit.beam([[u, v + s / 2, 0], [u, v + 0.02, 1.3 + level * 0.1]], GLOW, 0.05); },
  governorResidence: domes("#2c9a95"), administrativeComplex: terraces("gold"), provincialArchive: hall(GOLD), taxationOffice: hall("#7d5c22"), regionalCenter: spire(null, GOLD), governmentAcademy: school("#e2ac3c"),
  summField: field(SUMM, "#5a3b4c"), summEstate: field(SUMM, "#523346", farmhouse), protectedSummEstate: field(SUMM, "#523346", (kit, { u, v, s }) => { kit.context.save(); kit.context.globalAlpha = 0.34; kit.dome(u, v, 0, s * 0.42, s * 0.42, "#bff7ee"); kit.context.restore(); }),
  summIrrigation: basin, summStorage: silos(SUMM[0]), summResearch: school(SUMM[0]),
  hallOfLineages: school(GOLD, NAVY), dynasticMonument: monument, hallOfMeasures: terraces("teal", 2), houseOfDiscovery: domes(GLOW, 4), harmonicDistrict: houses(2.1, GLASS), crystalSpire: spire(NAVY, "#7ff0e2", 1.6),
  summatFacility: still(1), summatRefinery: still(1.35), summatAuthority: terraces("gold", 2), summatStorage: silos("#3b2a5e"), summatLaboratory: domes(SUMM[0], 4),
};
