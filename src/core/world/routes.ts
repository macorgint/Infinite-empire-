import type { Point, WorldPath } from "@/core/types";
import { CELLS, CELL_SIZE, cellDistance, centerOf, columnOf, pathTo, rowOf, spread } from "./grid";
import { createNoise, fractal } from "./noise";
import type { Realm } from "./realms";
import type { RegionMap } from "./regions";
import { randomFor } from "./seed";
import type { SettlementPlan } from "./settlements";
import type { Relief } from "./terrain";
import type { Hydrology } from "./water";

const MAX_ROAD = 95;

/** Adoucit un chemin de cellules en gardant ses extrémités ; les points restent entiers. */
export function toWorldPath(cells: readonly number[]): WorldPath {
  let points: Point[] = cells.map(centerOf);
  for (let pass = 0; pass < 3; pass++) {
    points = points.map((point, index) => {
      const before = points[index - 1];
      const after = points[index + 1];
      if (!before || !after) return point;
      return { x: (before.x + point.x * 2 + after.x) / 4, y: (before.y + point.y * 2 + after.y) / 4 };
    });
  }
  return points
    .filter((_, index) => index % 2 === 0 || index === points.length - 1)
    .map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }));
}

/** Coût d'un déplacement terrestre : les convois contournent lacs, crêtes et canyons. */
export function travelCost(seed: string, { veil }: RegionMap, relief: Relief, hydrology: Hydrology) {
  const ground = createNoise(randomFor(seed, "routes"));
  const detour = Float32Array.from({ length: CELLS }, (_, cell) =>
    Math.max(0, 0.6 + 2.4 * fractal(ground, columnOf(cell) / 10, rowOf(cell) / 10, 2)),
  );
  return (_from: number, to: number) => {
    if (veil[to] || hydrology.lake[to] !== -1) return Infinity;
    return 1 + detour[to]! + relief.range[to]! * 7 + relief.canyon[to]! * 6 + relief.dunes[to]! * 0.5;
  };
}

/** Routes de caravanes : l'arbre le plus court entre villes, sans relier les ennemis. */
export function planRoads(
  settlements: readonly SettlementPlan[],
  realms: readonly Realm[],
  step: (from: number, to: number) => number,
): WorldPath[] {
  const realmOf = (plan: SettlementPlan) =>
    realms.findIndex((realm) => realm.provinces.includes(plan.province));
  const links: { a: number; b: number; distance: number }[] = [];
  settlements.forEach((from, a) => {
    settlements.forEach((to, b) => {
      if (b <= a) return;
      const distance = cellDistance(from.cell, to.cell);
      const [first, second] = [realmOf(from), realmOf(to)];
      const hostile = [first, second].some((index) => realms[index]?.kind === "hostile");
      if (distance <= MAX_ROAD && (first === second || !hostile)) links.push({ a, b, distance });
    });
  });
  links.sort((x, y) => x.distance - y.distance || x.a - y.a || x.b - y.b);

  const group = settlements.map((_, index) => index);
  const kept = links.filter(({ a, b }) => {
    const [from, to] = [group[a]!, group[b]!];
    if (from === to) return false;
    group.forEach((value, index) => {
      if (value === to) group[index] = from;
    });
    return true;
  });

  // Une route déjà ouverte attire les suivantes : les tracés proches se rejoignent.
  const paved = new Uint8Array(CELLS);
  return kept.flatMap(({ a, b }) => {
    const [from, to] = [settlements[a]!.cell, settlements[b]!.cell];
    const cost = (start: number, end: number) => step(start, end) * (paved[end] ? 0.45 : 1);
    const { cost: total, parent } = spread([from], cost, to);
    if (total[to] === Infinity) return [];
    const path = pathTo(to, parent);
    path.forEach((cell) => (paved[cell] = 1));
    return [toWorldPath(path)];
  });
}

export const toUnits = (cells: number) => Math.round(cells * CELL_SIZE);
