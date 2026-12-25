import type { RegionKind } from "@/core/types";
import { distanceTo, components } from "./graph";
import { HEX_WIDTH, TILE_COUNT, WORLD_HEIGHT, WORLD_WIDTH, xOf, yOf } from "./hex";
import { clamp01, length, smoothstep } from "./math";
import { createNoise, fractal } from "./noise";
import type { Random } from "./random";
import { randomFor } from "./seed";

/*
 * Les bruits et les profils sont exprimés dans une unité fine de 16 unités du monde :
 * une case en fait environ sept de large.
 */
export const FINE = 16;
export const fineX = (tile: number) => xOf(tile) / FINE;
export const fineY = (tile: number) => yOf(tile) / FINE;
const WIDTH = WORLD_WIDTH / FINE;
const HEIGHT = WORLD_HEIGHT / FINE;

/** Caractère géographique d'une région ; le relief et le climat en découlent. */
export interface RegionProfile {
  base: number;
  roughness: number;
  mesa: number;
  canyon: number;
  dunes: number;
  volcanic: number;
  humidity: number;
  soil: number;
  heat: number;
  /** Tendance à dresser des montagnes sur ses frontières. */
  uplift: number;
  /** Place gagnée sur les voisines, en cellules. */
  reach: number;
}

const PROFILES: Record<RegionKind, RegionProfile> = {
  golden: { base: 0.3, roughness: 0.08, mesa: 0, canyon: 0, dunes: 1, volcanic: 0, humidity: 0.12, soil: 0.55, heat: 0.12, uplift: 0.35, reach: 8 },
  highlands: { base: 0.58, roughness: 0.16, mesa: 0.8, canyon: 0.35, dunes: 0, volcanic: 0, humidity: 0.22, soil: 0.65, heat: -0.1, uplift: 0.9, reach: 3 },
  azure: { base: 0.2, roughness: 0.1, mesa: 0.1, canyon: 0, dunes: 0.1, volcanic: 0, humidity: 0.66, soil: 0.85, heat: -0.06, uplift: 0.6, reach: 0 },
  obsidian: { base: 0.46, roughness: 0.22, mesa: 0.1, canyon: 0.15, dunes: 0, volcanic: 0.8, humidity: 0.06, soil: 0.3, heat: 0.2, uplift: 0.75, reach: 0 },
  shattered: { base: 0.5, roughness: 0.12, mesa: 0.75, canyon: 1, dunes: 0, volcanic: 0, humidity: 0.2, soil: 0.4, heat: 0.04, uplift: 0.45, reach: 3 },
  verdant: { base: 0.27, roughness: 0.09, mesa: 0.1, canyon: 0, dunes: 0, volcanic: 0, humidity: 0.62, soil: 1.05, heat: -0.1, uplift: 0.6, reach: -7 },
  wastes: { base: 0.36, roughness: 0.15, mesa: 0.15, canyon: 0.1, dunes: 0.55, volcanic: 0.1, humidity: 0.04, soil: 0.25, heat: 0.16, uplift: 0.3, reach: 5 },
};

/** Un exemplaire de chaque région au moins, puis quelques répétitions tirées au sort. */
const REQUIRED: readonly RegionKind[] = [
  "golden", "golden", "highlands", "azure", "obsidian", "shattered", "verdant", "verdant", "wastes", "wastes",
];
const OPTIONAL: readonly RegionKind[] = ["golden", "highlands", "obsidian", "shattered", "azure", "wastes"];

export interface RegionMap {
  kinds: readonly RegionKind[];
  /** Région de chaque case. */
  region: Uint8Array;
  /** Masse des terres. */
  land: Uint8Array;
  sea: Uint8Array;
  /** Vent dominant, qui apporte la pluie de la mer et oriente les dunes. */
  wind: { x: number; y: number };
  /** Profil mélangé avec celui des régions proches : les transitions sont progressives. */
  profile: Record<keyof RegionProfile, Float32Array>;
  /** Force des chaînes de montagnes nées entre deux régions, de 0 à 1. */
  uplift: Float32Array;
}

const BLEND = 16;
const RANGE_WIDTH = 11;
const PROFILE_KEYS = Object.keys(PROFILES.golden) as (keyof RegionProfile)[];

export function generateRegions(seed: string): RegionMap {
  const random = randomFor(seed, "regions");
  const warpX = createNoise(random);
  const warpY = createNoise(random);
  const passes = createNoise(random);

  const kindPool = [...REQUIRED, ...random.shuffle(OPTIONAL).slice(0, random.int(3, 5))];
  const { land, sea, wind } = generateLand(seed);
  const shore = distanceTo((tile) => land[tile] === 0);
  const centers = placeCenters(kindPool.length, land, shore, random);
  const kinds = assignKinds(centers, kindPool, shore, random);
  const count = kinds.length;

  // Certaines frontières se soulèvent en montagnes, d'autres restent ouvertes.
  const uplifts = new Float32Array(count * count);
  for (let a = 0; a < count; a++) {
    for (let b = a + 1; b < count; b++) {
      const strength = (PROFILES[kinds[a]!].uplift + PROFILES[kinds[b]!].uplift) / 2;
      const value = random.chance(strength + 0.15) ? random.range(0.7, 1) : 0;
      uplifts[a * count + b] = uplifts[b * count + a] = kinds[a] === kinds[b] ? 0 : value;
    }
  }

  const region = new Uint8Array(TILE_COUNT);
  const uplift = new Float32Array(TILE_COUNT);
  const profile = Object.fromEntries(
    PROFILE_KEYS.map((key) => [key, new Float32Array(TILE_COUNT)]),
  ) as RegionMap["profile"];
  const distances = new Float32Array(count);

  for (let tile = 0; tile < TILE_COUNT; tile++) {
    const x = fineX(tile);
    const y = fineY(tile);
    const wx = x + fractal(warpX, x / 62, y / 62, 4) * 34;
    const wy = y + fractal(warpY, x / 62, y / 62, 4) * 34;
    let nearest = 0;
    centers.forEach((center, index) => {
      distances[index] = length(wx - fineX(center), wy - fineY(center)) - PROFILES[kinds[index]!].reach;
      if (distances[index]! < distances[nearest]!) nearest = index;
    });
    region[tile] = nearest;

    let total = 0;
    for (let index = 0; index < count; index++) {
      const gap = distances[index]! - distances[nearest]!;
      if (gap < BLEND) {
        const weight = (1 - gap / BLEND) * (1 - gap / BLEND);
        total += weight;
        for (const key of PROFILE_KEYS) profile[key][tile]! += PROFILES[kinds[index]!][key] * weight;
      }
      if (gap < RANGE_WIDTH) {
        const strength = uplifts[nearest * count + index]! * smoothstep(RANGE_WIDTH, 2, gap);
        if (strength > uplift[tile]!) uplift[tile] = strength;
      }
    }
    for (const key of PROFILE_KEYS) profile[key][tile]! /= total;
    // Des cols coupent les chaînes : aucune région n'est entièrement murée.
    uplift[tile]! *= smoothstep(-0.42, -0.12, passes(x / 24, y / 24));
  }
  return { kinds, region, land, sea, wind, profile, uplift };
}

/** Une terre plus petite qu'un vrai pays reste un îlot. */
const LARGEST_ISLET = 9;

/**
 * Le monde connu est un continent au contour irrégulier. Une mer le borde d'un côté,
 * creuse un golfe et laisse quelques îlots ; ailleurs, les tempêtes ferment le désert.
 */
function generateLand(seed: string): Pick<RegionMap, "land" | "sea" | "wind"> {
  const random = randomFor(seed, "land");
  const broad = createNoise(random);
  const fine = createNoise(random);
  const isles = createNoise(random);
  // Direction de la mer, vue du centre du monde. Le vent en vient, un peu dévié.
  const bearing = unit(random);
  const drift = random.range(-0.7, 0.7);
  const wind = normalize(-bearing.x - bearing.y * drift, -bearing.y + bearing.x * drift);
  // Le golfe s'enfonce dans les terres depuis la côte.
  const side = random.range(-0.55, 0.55);
  const mouth = normalize(bearing.x - bearing.y * side, bearing.y + bearing.x * side);
  const reach = random.range(0.4, 0.58);

  const facing = new Float32Array(TILE_COUNT);
  const rough = new Uint8Array(TILE_COUNT);
  for (let tile = 0; tile < TILE_COUNT; tile++) {
    const x = fineX(tile);
    const y = fineY(tile);
    const nx = (x / WIDTH - 0.5) * 2;
    const ny = (y / HEIGHT - 0.5) * 2;
    facing[tile] = nx * bearing.x + ny * bearing.y + broad(x / 70 + 9, y / 70) * 0.35;
    const edge = Math.min(x, y, WIDTH - x, HEIGHT - y);
    const seaward = smoothstep(0.25, 0.75, facing[tile]!);
    const depth = 9 + 26 * clamp01(broad(x / 58, y / 58) + 0.25) + seaward * (14 + 26 * clamp01(broad(x / 40 + 30, y / 40) + 0.3)) + 7 * fractal(fine, x / 18, y / 18, 2);
    // Distance à l'axe du golfe, qui se resserre vers l'intérieur.
    const along = nx * mouth.x + ny * mouth.y;
    const across = Math.abs(nx * mouth.y - ny * mouth.x) + fractal(fine, x / 22 + 50, y / 22, 2) * 0.16;
    const inGulf = along > reach && across < 0.06 + (along - reach) * 0.42;
    rough[tile] = edge > Math.max(8, depth) && !inGulf ? 1 : 0;
  }

  const land = new Uint8Array(TILE_COUNT);
  const [continent = [], ...pieces] = components((tile) => rough[tile] === 1);
  for (const tile of continent) land[tile] = 1;
  // Une poche fermée au milieu des terres n'est ni la mer ni le voile.
  for (const pocket of components((tile) => land[tile] === 0).slice(1)) for (const tile of pocket) land[tile] = 1;
  const sea = new Uint8Array(TILE_COUNT);
  const toLand = distanceTo((tile) => land[tile] === 1);
  for (let tile = 0; tile < TILE_COUNT; tile++) {
    if (land[tile] === 0 && facing[tile]! > 0.38 && toLand[tile]! < 9) sea[tile] = 1;
  }
  // Une mer d'un seul tenant, et des îlots au large.
  const [ocean = []] = components((tile) => sea[tile] === 1);
  sea.fill(0);
  for (const tile of ocean) sea[tile] = 1;
  const islets = pieces.filter((piece) => piece.length <= LARGEST_ISLET && piece.every((tile) => sea[tile] === 1));
  for (const tile of islets.flat()) land[tile] = 2;
  for (const tile of ocean) {
    if (toLand[tile]! >= 3 && toLand[tile]! <= 5 && isles(fineX(tile) / 9, fineY(tile) / 9) > 0.52) land[tile] = 2;
  }
  for (let tile = 0; tile < TILE_COUNT; tile++) if (land[tile] === 2) sea[tile] = 0;
  return { land, sea, wind };
}

const normalize = (x: number, y: number) => {
  const size = length(x, y);
  return { x: x / size, y: y / size };
};

/** Direction au hasard, sans trigonométrie : un point tiré dans le disque. */
function unit(random: Random): { x: number; y: number } {
  for (;;) {
    const x = random.range(-1, 1);
    const y = random.range(-1, 1);
    const size = length(x, y);
    if (size > 0.2 && size <= 1) return { x: x / size, y: y / size };
  }
}

/** Écart entre deux cases, dans l'unité fine des profils. */
const gapBetween = (a: number, b: number) => length(fineX(a) - fineX(b), fineY(a) - fineY(b));

/** Centres bien répartis sur les terres, sans former de grille. */
function placeCenters(count: number, land: Uint8Array, shore: Uint8Array, random: Random): number[] {
  const inland = Array.from(land.keys()).filter((tile) => land[tile] === 1 && shore[tile]! >= 2);
  const centers: number[] = [];
  while (centers.length < count) {
    let best = -1;
    let bestDistance = -1;
    for (let attempt = 0; attempt < 14; attempt++) {
      const tile = random.pick(inland);
      const distance = centers.reduce((least, other) => Math.min(least, gapBetween(tile, other)), 1e6);
      if (distance > bestDistance) [best, bestDistance] = [tile, distance];
    }
    centers.push(best);
  }
  return centers;
}

/** Garde la répartition la plus crédible parmi plusieurs tirages. */
function assignKinds(centers: readonly number[], pool: readonly RegionKind[], shore: Uint8Array, random: Random): RegionKind[] {
  let best: RegionKind[] = [];
  let bestScore = -Infinity;
  for (let attempt = 0; attempt < 40; attempt++) {
    const kinds = random.shuffle(pool);
    const score = scoreArrangement(centers, kinds, shore);
    if (score > bestScore) [best, bestScore] = [kinds, score];
  }
  return best;
}

function scoreArrangement(centers: readonly number[], kinds: readonly RegionKind[], shore: Uint8Array): number {
  let score = 0;
  centers.forEach((center, index) => {
    const inland = Math.min(1, (shore[center]! * HEX_WIDTH) / FINE / 90);
    const kind = kinds[index]!;
    if (kind === "wastes") score -= inland * 3;
    if (kind === "azure" || kind === "verdant") score += Math.min(inland, 0.5) * 2;
    for (let other = index + 1; other < centers.length; other++) {
      const near = Math.max(0, 1 - gapBetween(center, centers[other]!) / 110);
      const pair = [kind, kinds[other]!];
      if (pair[0] === pair[1]) score -= near * 2;
      if (pair.includes("obsidian") && pair.includes("verdant")) score -= near * 2;
      if (pair.includes("azure") && pair.includes("wastes")) score -= near;
    }
  });
  return score;
}
