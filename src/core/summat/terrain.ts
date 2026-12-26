import { hopsIn, clamp } from "@/core/realm/query";
import { boonOf } from "@/core/empire/boons";
import type { Atlas, BiomeId, Campaign, ProvinceId, SummFactorId, SummRating } from "@/core/types";
import { BIOMES, UNBUILDABLE } from "@/core/world/biomes";
import { randomFor } from "@/core/world/seed";

/*
 * Le Summ ne pousse presque nulle part. Il lui faut un désert vivant : chaud, peu arrosé mais jamais
 * sec, à mi-hauteur, et surtout des minéraux que peu de provinces portent. Celles de Nephar plus que d'autres.
 */

export interface SummSoil {
  tile: number;
  score: number;
  rating: SummRating;
  factors: readonly { id: SummFactorId; points: number }[];
}
const LAND: Readonly<Partial<Record<BiomeId, number>>> = { oasis: 12, steppe: 11, crystal: 10, basin: 8, deepDesert: 4, coast: 3, fertile: 3, rocky: 1, dunes: -5, highlands: -5, salt: -26, volcanic: -24 };
export const summRating = (score: number): SummRating => (score >= 82 ? "exceptional" : score >= 68 ? "highly" : score >= 54 ? "suitable" : score >= 42 ? "marginal" : "unsuitable");

const veins = new WeakMap<Atlas, Map<ProvinceId, number>>();
/** Minéraux propres au Summ dans une province, de 0 à 1 : tirés une fois pour toutes du monde. */
export function mineralsOf({ atlas, realm, worldSeed, capital }: Pick<Campaign, "atlas" | "realm" | "worldSeed" | "capital">, id: ProvinceId): number {
  const key = atlas.base ?? atlas;
  const known = veins.get(key) ?? new Map<ProvinceId, number>();
  veins.set(key, known);
  if (!known.has(id)) {
    const random = randomFor(worldSeed, `summ-minerals-${id}`);
    const hops = hopsIn(realm, capital.provinceId).get(id) ?? 9;
    const chance = hops === 0 ? 1 : hops <= 2 ? 0.55 : hops <= 4 ? 0.22 : 0.12;
    known.set(id, random.chance(chance) ? random.int(65, 100) / 100 : random.int(0, 30) / 100);
  }
  return known.get(id)!;
}

/** Distance à une fourchette idéale, en points perdus. */
const away = (value: number, low: number, high: number, slope: number) => (value < low ? (low - value) * slope : value > high ? (value - high) * slope : 0);

/** Juge une case pour le Summ. Une mer, une montagne ou un gouffre n'en porteront jamais. */
export function soilFor(campaign: Pick<Campaign, "atlas" | "realm" | "worldSeed" | "capital">, tile: number): SummSoil {
  const { atlas } = campaign;
  const { ground } = atlas;
  const landId = atlas.provinces[tile];
  const biome = BIOMES[ground.biome[tile]!]!;
  if (!landId || UNBUILDABLE.has(ground.biome[tile]!)) return { tile, score: 0, rating: "unsuitable", factors: [{ id: "environment", points: -100 }] };
  const wet = ground.water[tile]!;
  const factors = ([
    { id: "climate", points: 9 - away(ground.rainfall[tile]!, 6, 34, 0.55) },
    { id: "temperature", points: 9 - away(ground.temperature[tile]!, 26, 42, 1) },
    { id: "soil", points: 7 - away(ground.fertility[tile]!, 18, 62, 0.35) },
    { id: "elevation", points: 6 - away(ground.elevation[tile]!, 14, 52, 0.4) },
    { id: "moisture", points: 6 - away(wet, 26, 68, 0.4) },
    { id: "water", points: wet >= 40 ? 4 : wet < 18 ? -8 : 0 },
    { id: "environment", points: LAND[biome] ?? 0 },
    { id: "minerals", points: Math.round(mineralsOf(campaign, landId) * 46) - 20 },
    { id: "technology", points: Math.min(10, boonOf(campaign, "summYield") * 0.16) },
  ] satisfies { id: SummFactorId; points: number }[]).map(({ id, points }) => ({ id, points: Math.round(clamp(points, -26, 28)) })).filter(({ points }) => points !== 0);
  const score = Math.round(clamp(18 + factors.reduce((sum, { points }) => sum + points, 0), 0, 100));
  return { tile, score, rating: summRating(score), factors };
}
