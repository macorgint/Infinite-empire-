import { facet, glow, pool, type Context } from "./brush";

type Random = () => number;
type Painter = (context: Context, x: number, y: number, size: number, random: Random) => void;

const SHADOW = "rgba(34, 18, 22, 0.3)";

const SANDSTONE = { light: "#edb67c", middle: "#c57c49", dark: "#7f452e" };
/** Aiguille de grès sculptée par le vent. */
const spire: Painter = (context, x, y, size, random) => {
  const lean = (random() - 0.5) * 0.3;
  pool(context, x + size * 0.25, y, size * 0.5, SHADOW, 0.3);
  facet(context, x, y, size, SANDSTONE.light, [[-0.26, 0.05], [-0.13, -0.7], [lean - 0.17, -1.2], [lean, -1.35], [0.02, 0.1]]);
  facet(context, x, y, size, SANDSTONE.dark, [[0.02, 0.1], [lean, -1.35], [lean + 0.17, -1.16], [0.12, -0.65], [0.28, 0.04]]);
};

/** Arche monumentale. */
const arch: Painter = (context, x, y, size) => {
  pool(context, x + size * 0.2, y + size * 0.03, size, SHADOW, 0.2);
  context.lineCap = "butt";
  for (const [color, offset, width] of [
    [SANDSTONE.dark, 0.09, 0.32], [SANDSTONE.middle, 0, 0.3], [SANDSTONE.light, -0.07, 0.1],
  ] as const) {
    context.strokeStyle = color;
    context.lineWidth = size * width;
    context.beginPath();
    context.ellipse(x + offset * size, y, size * 0.66, size * 0.82, 0, Math.PI, 0);
    context.stroke();
  }
  context.lineCap = "round";
};

const boulder: Painter = (context, x, y, size) => {
  pool(context, x + size * 0.3, y + size * 0.1, size, SHADOW, 0.4);
  facet(context, x, y, size, SANDSTONE.light, [[-0.9, 0.2], [-0.72, -0.24], [-0.2, -0.56], [0.36, -0.5], [0.12, 0.3]]);
  facet(context, x, y, size, "#96604a", [[0.12, 0.3], [0.36, -0.5], [0.78, -0.16], [0.9, 0.2]]);
};

/** Éclats d'obsidienne, parfois traversés d'une veine de braise. */
const shard: Painter = (context, x, y, size, random) => {
  pool(context, x + size * 0.3, y, size * 0.9, "rgba(10, 6, 14, 0.4)", 0.3);
  if (random() < 0.3) glow(context, x, y, size * 1.5, "255, 116, 52", 0.42);
  for (const [offset, scale] of [[-0.5, 0.65], [0.45, 0.75], [0, 1.15]] as const) {
    const lean = (random() - 0.5) * 0.5;
    facet(context, x + offset * size, y, size * scale, "#a093ad", [[-0.24, 0.05], [lean, -1], [0.02, 0.12]]);
    facet(context, x + offset * size, y, size * scale, "#1d1723", [[0.02, 0.12], [lean, -1], [0.3, 0.02]]);
  }
};

/** Cristaux turquoise qui percent le sol. */
export const crystals: Painter = (context, x, y, size, random) => {
  glow(context, x, y - size * 0.3, size * 2.1, "94, 240, 226", 0.45);
  for (const [offset, scale] of [[-0.62, 0.62], [0.6, 0.7], [-0.12, 1.2], [0.28, 0.5]] as const) {
    const lean = offset * 0.5 + (random() - 0.5) * 0.2;
    const at = x + offset * size;
    facet(context, at, y, size * scale, "#c9fff4", [[-0.2, 0.04], [lean - 0.17, -0.75], [lean, -1], [0.02, 0.1]]);
    facet(context, at, y, size * scale, "#178f97", [[0.02, 0.1], [lean, -1], [lean + 0.17, -0.7], [0.22, 0.03]]);
  }
};

/** Arbre-voile : une végétation du monde de Nephar, ni palmier ni feuillu. */
const sailTree: Painter = (context, x, y, size, random) => {
  const lean = (random() - 0.5) * 0.4;
  pool(context, x + size * 0.25, y, size * 0.55, "rgba(20, 34, 30, 0.35)");
  context.strokeStyle = "#6a4a4a";
  context.lineWidth = size * 0.11;
  context.beginPath();
  context.moveTo(x, y);
  context.quadraticCurveTo(x, y - size * 0.6, x + lean * size, y - size);
  context.stroke();
  const crown = random() < 0.25 ? ["#4fb09a", "#2b7a78"] : ["#6f9a5c", "#3b6650"];
  facet(context, x + lean * size, y - size, size, crown[1]!, [[-0.7, 0.18], [0, -0.42], [0.75, 0.14], [0.05, 0.34]]);
  facet(context, x + lean * size, y - size, size, crown[0]!, [[-0.7, 0.18], [0, -0.42], [0.18, 0.02], [-0.15, 0.22]]);
};

const shrub: Painter = (context, x, y, size) => {
  pool(context, x + size * 0.2, y + size * 0.1, size, "rgba(24, 38, 28, 0.35)", 0.45);
  context.fillStyle = "#54764f";
  context.beginPath();
  context.arc(x, y - size * 0.3, size * 0.62, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#8aa765";
  context.beginPath();
  context.arc(x - size * 0.2, y - size * 0.52, size * 0.34, 0, Math.PI * 2);
  context.fill();
};

/** Culture en anneaux, irriguée depuis son centre. */
const ringField: Painter = (context, x, y, size, random) => {
  const crops = ["#a3a75c", "#87954f", "#bda963", "#738a56"];
  const first = Math.floor(random() * crops.length);
  for (const [index, ratio] of [1, 0.7, 0.4].entries()) {
    pool(context, x, y, size * ratio, crops[(first + index) % crops.length]!, 0.62);
    context.strokeStyle = "rgba(66, 74, 42, 0.32)";
    context.lineWidth = size * 0.05;
    context.stroke();
  }
  pool(context, x, y, size * 0.13, "#8ff0e0", 0.62);
};

/** Anneau colossal à demi enfoui, vestige d'une époque oubliée. */
const buriedRing: Painter = (context, x, y, size) => {
  pool(context, x + size * 0.2, y + size * 0.04, size, "rgba(70, 40, 20, 0.3)", 0.2);
  for (const [color, offset, width] of [["#594437", 0.06, 0.2], ["#a98c69", 0, 0.17], ["#e6cc9c", -0.04, 0.05]] as const) {
    context.strokeStyle = color;
    context.lineWidth = size * width;
    context.beginPath();
    context.ellipse(x + offset * size, y, size * 0.8, size * 0.8, 0, Math.PI * 1.03, Math.PI * 1.8);
    context.stroke();
  }
};

/** Arbre des steppes : un tronc tordu sous une ombrelle claire. */
const dryTree: Painter = (context, x, y, size, random) => {
  const lean = (random() - 0.5) * 0.5;
  pool(context, x + size * 0.25, y, size * 0.6, "rgba(40, 28, 20, 0.32)", 0.35);
  context.strokeStyle = "#5e4334";
  context.lineWidth = size * 0.12;
  context.beginPath();
  context.moveTo(x, y);
  context.quadraticCurveTo(x - lean * size * 0.6, y - size * 0.45, x + lean * size, y - size * 0.8);
  context.stroke();
  const top = y - size * 0.86;
  facet(context, x + lean * size, top, size, "#6d7040", [[-0.72, 0.12], [-0.3, -0.16], [0.36, -0.18], [0.76, 0.1], [0.1, 0.22]]);
  facet(context, x + lean * size, top, size, "#a3a35c", [[-0.72, 0.12], [-0.3, -0.16], [0.36, -0.18], [0.1, 0.05]]);
};

/** Touffe d'herbe : trois brins. */
const tuft: Painter = (context, x, y, size, random) => {
  context.strokeStyle = random() < 0.5 ? "rgba(84, 100, 48, 0.85)" : "rgba(122, 124, 62, 0.85)";
  context.lineWidth = size * 0.24;
  context.beginPath();
  for (const lean of [-0.6, 0, 0.6]) {
    context.moveTo(x + lean * size * 0.3, y);
    context.lineTo(x + lean * size, y - size * (lean === 0 ? 1.15 : 0.8));
  }
  context.stroke();
};

/** Cône de sel récolté ou dressé par le vent. */
const saltCone: Painter = (context, x, y, size) => {
  pool(context, x + size * 0.35, y, size, "rgba(90, 70, 80, 0.3)", 0.35);
  facet(context, x, y, size, "#ffffff", [[-0.95, 0.1], [0, -1.05], [0.15, 0.25]]);
  facet(context, x, y, size, "#c3b4b4", [[0.15, 0.25], [0, -1.05], [0.95, 0.08]]);
};

export const FORMATIONS = {
  dryTree,
  tuft,
  saltCone,
  crystals,
  spire,
  arch,
  boulder,
  shard,
  sailTree,
  shrub,
  ringField,
  buriedRing,
} satisfies Record<string, Painter>;

export type FormationKind = keyof typeof FORMATIONS;
