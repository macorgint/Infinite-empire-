import type { World } from "@/core/types";
import { BIOME, isWater, tileValue } from "@/core/world";
import { tileAt } from "@/core/world/hex";
import type { Context } from "./brush";
import { gridPath, hexPath, tilesIn } from "./hexArt";
import { lensColor, type HatchPlan, type RealmPlan } from "./mapPlan";
import type { Rect } from "./scenery";
import type { LivePlan, Outline, Territories } from "./territories";

interface BorderStyle {
  tint: number;
  halo: number;
  /** Épaisseur du liseré intérieur, en pixels CSS. */
  width: number;
  dash: readonly number[];
}

/** Chaque statut a sa propre ligne : on le reconnaît sans dépendre de la couleur seule. */
const BORDERS: Record<RealmPlan["status"], BorderStyle> = {
  imperial: { tint: 0.13, halo: 0.45, width: 4.6, dash: [] },
  foreign: { tint: 0.2, halo: 0.42, width: 4, dash: [] },
  independent: { tint: 0.1, halo: 0.24, width: 3, dash: [11, 7] },
};

/** De près, une frontière s'épaissit un peu : elle reste plus forte que le relief qui grandit autour d'elle. */
const boldness = (unit: number) => Math.min(1.7, Math.max(1, unit ** -0.6));

const INK = "rgba(28, 15, 20, 0.88)";
/** Au-delà, en unités par pixel CSS, la grille ne serait qu'une trame grise. */
const GRID_MAX_UNIT = 2.6;

const meets = (area: Rect, { left, top, right, bottom }: Outline) =>
  right >= area.x && bottom >= area.y && left <= area.x + area.width && top <= area.y + area.height;

/**
 * Cases, limites et teintes politiques. `unit` est la taille d'un pixel CSS en unités du monde :
 * les lignes gardent la même épaisseur à l'écran, de loin comme de près.
 */
export function paintTerritories(context: Context, world: World, territories: Territories, { plan, realms }: LivePlan, area: Rect, unit: number): void {
  const visible = (outlines: readonly Outline[] | undefined) => (outlines ?? []).filter((outline) => meets(area, outline));
  const isPolitical = plan.mode === "political";

  if (plan.lens) paintLens(context, world, plan, plan.lens, area);
  else if (isPolitical) paintUnclaimed(context, world, plan, area);
  for (const { id } of world.provinces) {
    const wash = plan.washes[id];
    const hatch = plan.hatches[id];
    const isUnknown = plan.unknown.includes(id);
    if (!wash && !hatch && !isUnknown) continue;
    for (const outline of visible(territories.provinces.get(id))) {
      if (wash) {
        context.globalAlpha = wash.alpha;
        context.fillStyle = wash.color;
        context.fill(outline.path);
        context.globalAlpha = 1;
      }
      if (hatch) paintHatch(context, outline, hatch, unit);
      if (isUnknown) {
        context.fillStyle = "rgba(38, 36, 66, 0.96)";
        context.fill(outline.path);
      }
    }
  }
  paintGrid(context, world, area, unit, plan.mode !== "political");

  // Limites de province : un trait fin et discontinu, qu'on ne confond ni avec une route ni avec une frontière.
  const isFar = unit > 3;
  context.lineCap = "butt";
  const strokeProvinces = (color: string, width: number, dash: readonly number[]) => {
    context.strokeStyle = color;
    context.lineWidth = width * unit;
    context.setLineDash(dash.map((length) => length * unit));
    for (const { id } of world.provinces) for (const { path } of visible(territories.provinces.get(id))) context.stroke(path);
    context.setLineDash([]);
  };
  if (!isFar) strokeProvinces("rgba(255, 240, 208, 0.34)", 4.4, []);
  strokeProvinces(`rgba(66, 30, 30, ${isFar ? 0.42 : 0.66})`, isFar ? 0.9 : 1.5, []);

  // Les cités libres d'abord : la ligne d'un empire passe par-dessus la leur.
  const order = { independent: 0, foreign: 1, imperial: 2 } as const;
  for (const { id, color, status } of plan.realms.toSorted((a, b) => order[a.status] - order[b.status])) {
    const outlines = visible(realms.get(id));
    if (outlines.length === 0) continue;
    const border = BORDERS[status];
    // Les autres plans gardent les frontières, sans teinte qui fausserait leur lecture.
    paintRealm(context, outlines, color, isPolitical ? border : { ...border, tint: 0, halo: 0, width: border.width * 0.8 }, status === "imperial", unit);
  }
}

/** Une terre sans maître est légèrement blanchie : on voit où s'étendre. */
function paintUnclaimed(context: Context, world: World, { realms }: LivePlan["plan"], area: Rect): void {
  const held = new Set(realms.flatMap(({ lands }) => lands));
  context.beginPath();
  for (const tile of tilesIn(area)) {
    const province = world.provinces[world.tiles.province[tile]!];
    if (province && !held.has(province.id) && !isWater(world.tiles.biome[tile]!)) hexPath(context, tile);
  }
  context.fillStyle = "rgba(255, 246, 224, 0.13)";
  context.fill();
}

/** Lecture case par case : fertilité, eau ou production, en cinq teintes. */
function paintLens(context: Context, world: World, { deposits }: LivePlan["plan"], lens: NonNullable<LivePlan["plan"]["lens"]>, area: Rect): void {
  // Seuls les gisements connus comptent : une case riche en secret ne doit pas se trahir.
  const richness = new Map(deposits.map((deposit) => [tileAt(deposit.position.x, deposit.position.y), deposit.richness]));
  for (const tile of tilesIn(area)) {
    const value = tileValue(world, lens, tile, richness.get(tile));
    if (value === null || isWater(world.tiles.biome[tile]!)) continue;
    context.beginPath();
    hexPath(context, tile, 0.985);
    context.fillStyle = lensColor(lens, value);
    context.globalAlpha = 0.72;
    context.fill();
  }
  context.globalAlpha = 1;
}

/** Grille : absente de loin, discrète de près, un peu plus marquée dans les plans d'analyse. */
function paintGrid(context: Context, world: World, area: Rect, unit: number, isAnalysis: boolean): void {
  if (unit > GRID_MAX_UNIT) return;
  const strength = Math.min(1, (GRID_MAX_UNIT - unit) / 1.1) * (isAnalysis ? 1.35 : 1);
  const [land, sea] = [new Path2D(), new Path2D()];
  for (const tile of tilesIn(area)) {
    const biome = world.tiles.biome[tile]!;
    if (biome === BIOME.veil) continue;
    gridPath(biome === BIOME.sea ? sea : land, tile);
  }
  for (const [path, alpha] of [[land, 0.3], [sea, 0.14]] as const) {
    context.strokeStyle = `rgba(48, 24, 26, ${(alpha * strength).toFixed(3)})`;
    context.lineWidth = Math.max(1.1 * unit, 0.8);
    context.stroke(path);
  }
}

/** Hachures d'une province disputée. Elles suivent les coordonnées du monde : aucune couture entre deux tuiles. */
function paintHatch(context: Context, { path, left, top, right, bottom }: Outline, { color, kind }: HatchPlan, unit: number): void {
  const spacing = (kind === "contested" ? 24 : 15) * unit;
  const height = bottom - top;
  context.save();
  context.clip(path);
  context.strokeStyle = color;
  context.globalAlpha = kind === "contested" ? 0.75 : 0.6;
  context.lineWidth = (kind === "contested" ? 5 : 4) * unit;
  // Une province assiégée porte des hachures brisées ; une province prise, des hachures pleines.
  if (kind === "contested") context.setLineDash([12 * unit, 8 * unit]);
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
  width *= boldness(unit);
  // Une enclave est un contour intérieur : la règle « evenodd » la laisse vide.
  const realm = new Path2D();
  for (const { path } of outlines) realm.addPath(path);
  context.save();
  context.clip(realm, "evenodd");
  context.fillStyle = context.strokeStyle = color;
  if (tint > 0) {
    context.globalAlpha = tint;
    context.fill(realm, "evenodd");
    // Halo intérieur dégradé, en quatre passes.
    context.globalAlpha = halo / 4;
    for (const reach of [30, 21, 13, 7]) {
      context.lineWidth = reach * 2 * Math.min(unit, 2.4);
      context.stroke(realm);
    }
    context.globalAlpha = 1;
  }
  // Un fond sombre détache la ligne du sable, quelle que soit sa couleur.
  context.strokeStyle = "rgba(28, 15, 20, 0.45)";
  context.lineWidth = (width + 1.6) * 2 * unit;
  context.stroke(realm);
  context.strokeStyle = color;
  context.setLineDash(dash.map((length) => length * unit));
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
