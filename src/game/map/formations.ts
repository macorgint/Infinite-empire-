import { facet, glow, pool, type Context } from "./brush";

type Random = () => number;
type Painter = (context: Context, x: number, y: number, size: number, random: Random) => void;

const SHADOW = "rgba(34, 18, 22, 0.3)";

interface Rock {
  light: string;
  middle: string;
  dark: string;
  line: string;
}

const SANDSTONE: Rock = { light: "#edb67c", middle: "#c57c49", dark: "#7f452e", line: "rgba(92, 44, 28, 0.5)" };
const UMBER: Rock = { light: "#d19a72", middle: "#96604a", dark: "#51322f", line: "rgba(50, 26, 24, 0.55)" };
const BASALT: Rock = { light: "#8d7f8c", middle: "#4e434f", dark: "#231d29", line: "rgba(16, 12, 20, 0.6)" };

function peak(rock: Rock): Painter {
  return (context, x, y, size, random) => {
    const height = 1.05 + random() * 0.5;
    const lean = (random() - 0.5) * 0.35;
    const shoulder = -0.45 - random() * 0.2;
    pool(context, x + size * 0.3, y + size * 0.05, size, SHADOW, 0.26);
    facet(context, x, y, size, rock.light, [
      [-0.85, 0.08], [shoulder, -height * 0.52], [shoulder + 0.14, -height * 0.46], [lean, -height],
      [lean * 0.5 + 0.1, -height * 0.45], [0.06, 0.16],
    ]);
    facet(context, x, y, size, rock.dark, [
      [0.06, 0.16], [lean * 0.5 + 0.1, -height * 0.45], [lean, -height], [lean + 0.24, -height * 0.62], [0.9, 0.06],
    ]);
    facet(context, x, y, size, rock.middle, [
      [-0.3, 0.12], [lean * 0.6 - 0.12, -height * 0.55], [lean, -height], [lean * 0.5 + 0.1, -height * 0.45], [0.06, 0.16],
    ]);
  };
}

/** Table de grès : sommet plat et strates superposées. */
const mesa: Painter = (context, x, y, size, random) => {
  const height = 0.42 + random() * 0.4;
  const left = -0.75 - random() * 0.3;
  const right = 0.75 + random() * 0.3;
  const fold = -0.1 + random() * 0.45;
  pool(context, x + size * 0.35, y + size * 0.02, size * 1.15, SHADOW, 0.24);
  facet(context, x, y, size, SANDSTONE.middle, [[left - 0.12, 0], [left, -height], [fold, -height + 0.14], [fold, 0.17]]);
  facet(context, x, y, size, SANDSTONE.dark, [[fold, 0.17], [fold, -height + 0.14], [right, -height], [right + 0.12, 0]]);
  facet(context, x, y, size, SANDSTONE.light, [
    [left, -height], [left + 0.35, -height - 0.17], [right - 0.3, -height - 0.19], [right, -height], [fold, -height + 0.14],
  ]);
  context.strokeStyle = SANDSTONE.line;
  context.lineWidth = size * 0.045;
  for (const level of [0.34, 0.66]) {
    context.beginPath();
    context.moveTo(x + (left - 0.12 * level) * size, y - height * (1 - level) * size);
    context.lineTo(x + fold * size, y + (0.15 - height * (1 - level)) * size);
    context.lineTo(x + (right + 0.12 * level) * size, y - height * (1 - level) * size);
    context.stroke();
  }
};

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
  facet(context, x, y, size, UMBER.middle, [[0.12, 0.3], [0.36, -0.5], [0.78, -0.16], [0.9, 0.2]]);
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
  const crops = ["#a9b35a", "#7f9a4e", "#c9b45e", "#5f8a5c"];
  const first = Math.floor(random() * crops.length);
  for (const [index, ratio] of [1, 0.7, 0.4].entries()) {
    pool(context, x, y, size * ratio, crops[(first + index) % crops.length]!, 0.62);
    context.strokeStyle = "rgba(52, 66, 38, 0.55)";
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

export const FORMATIONS = {
  peak: peak(UMBER),
  darkPeak: peak(BASALT),
  mesa,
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
