import type { Point, WorldPath } from "@/core/types";
import { BIOME, isWater } from "./biomes";
import { pathTo, spread } from "./graph";
import { TILE_COUNT, centerOf, hexDistance } from "./hex";
import { createNoise, fractal } from "./noise";
import type { Realm } from "./realms";
import { fineX, fineY } from "./regions";
import { randomFor } from "./seed";
import type { SettlementPlan } from "./settlements";

/** Longueur au-delà de laquelle deux villes ne sont pas reliées directement, en cases. */
const MAX_ROAD = 14;

/** Passe par le centre de chaque case, en arrondissant les angles ; les points restent entiers. */
export function toWorldPath(tiles: readonly number[]): WorldPath {
  let points: Point[] = tiles.map(centerOf);
  for (let pass = 0; pass < 3; pass++) {
    points = points.flatMap((point, index) => {
      const next = points[index + 1];
      if (!next) return [point];
      const near = { x: point.x * 0.75 + next.x * 0.25, y: point.y * 0.75 + next.y * 0.25 };
      const far = { x: point.x * 0.25 + next.x * 0.75, y: point.y * 0.25 + next.y * 0.75 };
      return index === 0 ? [point, far] : index === points.length - 2 ? [near, next] : [near, far];
    });
    points = points.filter((point, index) => index === 0 || point.x !== points[index - 1]!.x || point.y !== points[index - 1]!.y);
  }
  return points.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }));
}

/** Coût d'un déplacement terrestre : les convois contournent lacs, crêtes et gorges. */
export function travelCost(seed: string, isLand: (tile: number) => boolean, biome: Uint8Array) {
  const ground = createNoise(randomFor(seed, "routes"));
  const detour = Float32Array.from({ length: TILE_COUNT }, (_, tile) => Math.max(0, 0.3 + 1.4 * fractal(ground, fineX(tile) / 18, fineY(tile) / 18, 2)));
  const toll: Partial<Record<number, number>> = { [BIOME.mountains]: 5, [BIOME.canyon]: 4, [BIOME.dunes]: 0.5, [BIOME.volcanic]: 0.8 };
  return (_from: number, to: number) => (!isLand(to) || isWater(biome[to]!) ? Infinity : 1 + detour[to]! + (toll[biome[to]!] ?? 0));
}

/** Routes de caravanes, case par case : l'arbre le plus court entre villes, sans relier les ennemis. */
export function planRoads(settlements: readonly SettlementPlan[], realms: readonly Realm[], step: (from: number, to: number) => number): number[][] {
  const realmOf = (plan: SettlementPlan) => realms.findIndex((realm) => realm.provinces.includes(plan.province));
  const links: { a: number; b: number; distance: number }[] = [];
  settlements.forEach((from, a) => {
    settlements.forEach((to, b) => {
      if (b <= a) return;
      const distance = hexDistance(from.tile, to.tile);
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
  const paved = new Uint8Array(TILE_COUNT);
  return kept.flatMap(({ a, b }) => {
    const [from, to] = [settlements[a]!.tile, settlements[b]!.tile];
    const { cost, parent } = spread([from], (start, end) => step(start, end) * (paved[end] ? 0.45 : 1), { stopAt: to });
    if (cost[to] === Infinity) return [];
    const path = pathTo(to, parent);
    for (const tile of path) paved[tile] = 1;
    return [path];
  });
}
