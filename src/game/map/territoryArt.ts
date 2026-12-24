import type { World } from "@/core/types";
import type { Context } from "./brush";
import type { RealmPlan } from "./mapPlan";
import type { Rect } from "./scenery";
import type { LivePlan, Outline, Territories } from "./territories";

/** Nuances de terre posées sur les provinces neutres, pour qu'elles ne se confondent pas. */
const NEUTRAL_WASHES = ["#f3dba6", "#7c4a38", "#b98a4e", "#51506a", "#dba77a"];

interface BorderStyle {
  tint: number;
  halo: number;
  /** Épaisseur du liseré intérieur, en pixels CSS. */
  width: number;
  dash: readonly number[];
}

/** Chaque statut a sa propre ligne : on le reconnaît sans dépendre de la couleur seule. */
const BORDERS: Record<RealmPlan["status"], BorderStyle> = {
  imperial: { tint: 0.13, halo: 0.42, width: 4.5, dash: [] },
  foreign: { tint: 0.2, halo: 0.34, width: 3.6, dash: [] },
  independent: { tint: 0.07, halo: 0.18, width: 2.8, dash: [10, 7] },
};

const INK = "rgba(28, 15, 20, 0.85)";

const meets = (area: Rect, { left, top, right, bottom }: Outline) =>
  right >= area.x && bottom >= area.y && left <= area.x + area.width && top <= area.y + area.height;

/**
 * Limites et teintes politiques. `unit` est la taille d'un pixel CSS en unités du monde :
 * les lignes gardent la même épaisseur à l'écran, de loin comme de près.
 */
export function paintTerritories(context: Context, world: World, territories: Territories, { plan, realms }: LivePlan, area: Rect, unit: number): void {
  const visible = (outlines: readonly Outline[] | undefined) => (outlines ?? []).filter((outline) => meets(area, outline));

  const isPolitical = plan.mode === "political";
  const held = new Set(plan.realms.flatMap(({ lands }) => lands));

  world.provinces.forEach(({ id }, index) => {
    const outlines = visible(territories.provinces.get(id));
    if (outlines.length === 0) return;
    const wash = isPolitical ? (held.has(id) ? undefined : { color: NEUTRAL_WASHES[(index * 7) % NEUTRAL_WASHES.length]!, alpha: 0.085 }) : plan.washes[id];
    if (wash) {
      context.globalAlpha = wash.alpha;
      context.fillStyle = wash.color;
      for (const { path } of outlines) context.fill(path);
      context.globalAlpha = 1;
    }
    const hatch = plan.hatches[id];
    if (hatch) for (const outline of outlines) paintHatch(context, outline, hatch, unit);
  });

  // Limites : un trait d'encre dans un halo clair, plus épais entre deux régions. Rien d'une route.
  const strokeAll = (outlines: Territories["provinces"], ids: readonly { id: string }[], color: string, width: number) => {
    context.strokeStyle = color;
    context.lineWidth = width * unit;
    for (const { id } of ids) for (const { path } of visible(outlines.get(id))) context.stroke(path);
  };
  strokeAll(territories.provinces, world.provinces, "rgba(255, 236, 198, 0.2)", 6);
  strokeAll(territories.regions, world.regions, "rgba(58, 22, 26, 0.5)", 2.6);
  strokeAll(territories.provinces, world.provinces, "rgba(58, 22, 26, 0.72)", 1.3);

  for (const { id, color, status } of plan.realms) {
    const outlines = visible(realms.get(id));
    if (outlines.length === 0) continue;
    const border = BORDERS[status];
    // Les autres plans gardent les frontières, sans teinte qui fausserait leur lecture.
    paintRealm(context, outlines, color, isPolitical ? border : { ...border, tint: 0, halo: 0 }, status === "imperial", unit);
  }
}

/** Hachures d'une province tenue par un autre. Elles suivent les coordonnées du monde : aucune couture entre deux tuiles. */
function paintHatch(context: Context, { path, left, top, right, bottom }: Outline, color: string, unit: number): void {
  const spacing = 15 * unit;
  const height = bottom - top;
  context.save();
  context.clip(path);
  context.strokeStyle = color;
  context.globalAlpha = 0.6;
  context.lineWidth = 4 * unit;
  context.beginPath();
  for (let x = Math.floor((left - height) / spacing) * spacing; x < right; x += spacing) {
    context.moveTo(x, bottom);
    context.lineTo(x + height, top);
  }
  context.stroke();
  context.restore();
}

function paintRealm(
  context: Context,
  outlines: readonly Outline[],
  color: string,
  { tint, halo, width, dash }: BorderStyle,
  isImperial: boolean,
  unit: number,
): void {
  // Une enclave est un contour intérieur : la règle « evenodd » la laisse vide.
  const realm = new Path2D();
  for (const { path } of outlines) realm.addPath(path);
  context.save();
  context.clip(realm, "evenodd");
  context.fillStyle = context.strokeStyle = color;
  context.globalAlpha = tint;
  context.fill(realm, "evenodd");
  // Halo intérieur dégradé, en trois passes.
  context.globalAlpha = halo / 3;
  for (const reach of [30, 19, 10]) {
    context.lineWidth = reach * 2 * Math.min(unit, 2.4);
    context.stroke(realm);
  }
  context.globalAlpha = 1;
  context.setLineDash(dash.map((length) => length * unit));
  context.lineCap = "butt";
  context.lineWidth = width * 2 * unit;
  context.stroke(realm);
  context.setLineDash([]);
  if (isImperial) {
    // Double filet d'or, réservé à l'empire du joueur.
    context.strokeStyle = "#fff0b8";
    context.lineWidth = width * 0.9 * unit;
    context.stroke(realm);
  }
  context.restore();
  context.strokeStyle = INK;
  context.lineWidth = 1.5 * unit;
  context.stroke(realm);
}
