import { nearestGround, settlementsOf, tilesWithin } from "@/core/atlas";
import { BIOMES, UNBUILDABLE, isWater } from "@/core/world/biomes";
import { hexDistance, neighborsOf } from "@/core/world/hex";
import { clamp } from "@/core/realm/query";
import type { Atlas, BiomeId, Campaign, ProvinceId, SiteFactorId, SiteRating } from "@/core/types";
import { tilesOfProvinces } from "@/core/exploration/fog";

/** Ce qu'une case offre à une ville, et ce qui l'interdit. */
export type SiteBlocker = "ground" | "occupied" | "tooClose";
export interface SiteReport {
  tile: number;
  score: number;
  rating: SiteRating;
  factors: readonly { id: SiteFactorId; points: number }[];
  blocker: SiteBlocker | null;
}

const TERRAIN: Readonly<Partial<Record<BiomeId, number>>> = { oasis: 10, fertile: 8, steppe: 6, coast: 6, basin: 3, rocky: 1, crystal: 1, highlands: -1, deepDesert: -5, dunes: -9, salt: -9, volcanic: -13 };
/** Cases entre deux villes, au moins. */
export const CITY_DISTANCE = 3;
export const ratingFor = (score: number): SiteRating => (score >= 74 ? "excellent" : score >= 60 ? "good" : score >= 45 ? "average" : score >= 30 ? "poor" : "unsuitable");
export const isShore = ({ ground }: Pick<Atlas, "ground">, tile: number): boolean => neighborsOf(tile).some((other) => isWater(ground.biome[other]!));
export const biomeAt = ({ ground }: Pick<Atlas, "ground">, tile: number): BiomeId => BIOMES[ground.biome[tile]!]!;

/** Gisements à portée de charroi. */
export const depositsNear = ({ sites, sitesAt }: Pick<Atlas, "sites" | "sitesAt">, tile: number, radius = 2) => tilesWithin(tile, radius).flatMap((other) => (sitesAt[other] ?? []).map((id) => sites[id]!).filter(({ kind }) => kind === "deposit"));

/** Juge une case comme emplacement de ville, raison par raison. */
export function judgeSite(campaign: Pick<Campaign, "atlas" | "realm">, tile: number): SiteReport {
  const { atlas, realm } = campaign;
  const { ground } = atlas;
  const landId = atlas.provinces[tile];
  const ring = tilesWithin(tile, 1);
  const nearest = Math.min(...settlementsOf(atlas).map((site) => hexDistance(site.tile, tile)));
  const fertility = ring.reduce((sum, other) => sum + ground.fertility[other]!, 0) / ring.length;
  const height = ground.elevation[tile]!;
  const heat = ground.temperature[tile]!;
  const riches = depositsNear(atlas, tile).reduce((sum, { richness }) => sum + richness, 0);
  const isHigh = neighborsOf(tile).filter((other) => height >= ground.elevation[other]! + 6).length >= 3;
  const isGuarded = neighborsOf(tile).some((other) => ["mountains", "canyon"].includes(biomeAt(atlas, other)));
  const roads = atlas.roads[tile] ? 9 : neighborsOf(tile).some((other) => atlas.roads[other]) ? 5 : -2;
  const factors = ([
    { id: "water", points: clamp((ground.water[tile]! - 40) * 0.32, -14, 15) + (isShore(atlas, tile) ? 5 : 0) },
    { id: "resources", points: Math.min(13, riches * 0.09) },
    { id: "terrain", points: TERRAIN[biomeAt(atlas, tile)] ?? 0 },
    { id: "elevation", points: height > 72 ? -(height - 72) * 0.35 : height >= 18 && height <= 55 ? 3 : 0 },
    { id: "climate", points: heat > 42 ? -(heat - 42) * 0.9 : heat < 8 ? -(8 - heat) * 0.6 : 2 },
    { id: "agriculture", points: clamp((fertility - 35) * 0.3, -9, 14) },
    { id: "defence", points: (isHigh ? 4 : 0) + (isGuarded ? 4 : 0) },
    { id: "roads", points: roads },
    { id: "strategy", points: landId ? (realm.lands[landId]!.strategicValue - 40) * 0.08 : 0 },
    { id: "settlements", points: nearest <= 4 ? -7 : nearest <= 5 ? -3 : 0 },
    { id: "trade", points: nearest <= 9 ? 4 : -3 },
  ] satisfies { id: SiteFactorId; points: number }[]).map(({ id, points }) => ({ id, points: Math.round(points) })).filter(({ points }) => points !== 0);
  const blocker: SiteBlocker | null = !landId || UNBUILDABLE.has(ground.biome[tile]!) || atlas.costs[tile] === 0 ? "ground" : (atlas.sitesAt[tile] ?? []).some((id) => atlas.sites[id]!.kind === "settlement") ? "occupied" : nearest < CITY_DISTANCE ? "tooClose" : null;
  const score = Math.round(clamp(46 + factors.reduce((sum, { points }) => sum + points, 0), 0, 100));
  return { tile, score, rating: blocker ? "unsuitable" : ratingFor(score), factors, blocker };
}

const ranked = new WeakMap<Atlas, Map<ProvinceId, { value: number; sites: readonly SiteReport[] }>>();

/** Meilleurs emplacements d'une province, du plus favorable au moins favorable. Le classement ne change qu'avec la carte et la valeur de la terre. */
export function bestSites(campaign: Pick<Campaign, "atlas" | "realm">, landId: ProvinceId, count = 5): readonly SiteReport[] {
  const lands = ranked.get(campaign.atlas) ?? new Map<ProvinceId, { value: number; sites: readonly SiteReport[] }>();
  ranked.set(campaign.atlas, lands);
  const value = campaign.realm.lands[landId]!.strategicValue;
  let known = lands.get(landId);
  if (known?.value !== value) {
    const sites = (tilesOfProvinces(campaign.atlas).get(landId) ?? []).map((tile) => judgeSite(campaign, tile)).filter(({ blocker, rating }) => !blocker && rating !== "unsuitable").sort((a, b) => b.score - a.score || a.tile - b.tile);
    known = { value, sites };
    lands.set(landId, known);
  }
  return known!.sites.slice(0, count);
}

export { nearestGround };
