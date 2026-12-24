import type { RegionKind } from "@/core/types";
import {
  CELLS,
  COLUMNS,
  ROWS,
  cellDistance,
  columnOf,
  components,
  distanceTo,
  rowOf,
} from "./grid";
import { clamp01, length, smoothstep } from "./math";
import { createNoise, fractal } from "./noise";
import { randomFor } from "./seed";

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
  /** Région de chaque cellule. */
  region: Uint8Array;
  /** 1 hors du monde connu. */
  veil: Uint8Array;
  /** Profil mélangé avec celui des régions proches : les transitions sont progressives. */
  profile: Record<keyof RegionProfile, Float32Array>;
  /** Force des chaînes de montagnes nées entre deux régions, de 0 à 1. */
  uplift: Float32Array;
}

const BLEND = 13;
const RANGE_WIDTH = 9;
const PROFILE_KEYS = Object.keys(PROFILES.golden) as (keyof RegionProfile)[];

export function generateRegions(seed: string): RegionMap {
  const random = randomFor(seed, "regions");
  const warpX = createNoise(random);
  const warpY = createNoise(random);
  const passes = createNoise(random);

  const kindPool = [...REQUIRED, ...random.shuffle(OPTIONAL).slice(0, random.int(3, 5))];
  const centers = placeCenters(kindPool.length, random);
  const kinds = assignKinds(centers, kindPool, random);
  const count = kinds.length;

  // Certaines frontières se soulèvent en montagnes, d'autres restent ouvertes.
  const uplifts = new Float32Array(count * count);
  for (let a = 0; a < count; a++) {
    for (let b = a + 1; b < count; b++) {
      const strength = (PROFILES[kinds[a]!].uplift + PROFILES[kinds[b]!].uplift) / 2;
      const value = random.chance(strength) ? random.range(0.7, 1) : 0;
      uplifts[a * count + b] = uplifts[b * count + a] = kinds[a] === kinds[b] ? 0 : value;
    }
  }

  const region = new Uint8Array(CELLS);
  const uplift = new Float32Array(CELLS);
  const profile = Object.fromEntries(
    PROFILE_KEYS.map((key) => [key, new Float32Array(CELLS)]),
  ) as RegionMap["profile"];
  const distances = new Float32Array(count);

  for (let cell = 0; cell < CELLS; cell++) {
    const x = columnOf(cell);
    const y = rowOf(cell);
    const wx = x + fractal(warpX, x / 62, y / 62, 4) * 34;
    const wy = y + fractal(warpY, x / 62, y / 62, 4) * 34;
    let nearest = 0;
    centers.forEach((center, index) => {
      distances[index] =
        length(wx - columnOf(center), wy - rowOf(center)) - PROFILES[kinds[index]!].reach;
      if (distances[index]! < distances[nearest]!) nearest = index;
    });
    region[cell] = nearest;

    let total = 0;
    for (let index = 0; index < count; index++) {
      const gap = distances[index]! - distances[nearest]!;
      if (gap < BLEND) {
        const weight = (1 - gap / BLEND) * (1 - gap / BLEND);
        total += weight;
        for (const key of PROFILE_KEYS) profile[key][cell]! += PROFILES[kinds[index]!][key] * weight;
      }
      if (gap < RANGE_WIDTH) {
        const strength = uplifts[nearest * count + index]! * smoothstep(RANGE_WIDTH, 1, gap);
        if (strength > uplift[cell]!) uplift[cell] = strength;
      }
    }
    for (const key of PROFILE_KEYS) profile[key][cell]! /= total;
    // Des cols coupent les chaînes : aucune région n'est entièrement murée.
    uplift[cell]! *= smoothstep(-0.42, -0.12, passes(x / 24, y / 24));
  }

  return { kinds, region, veil: generateVeil(seed), profile, uplift };
}

/** Le bord du monde connu est un contour irrégulier, jamais un rectangle. */
function generateVeil(seed: string): Uint8Array {
  const random = randomFor(seed, "veil");
  const broad = createNoise(random);
  const fine = createNoise(random);
  const land = (cell: number) => {
    const x = columnOf(cell);
    const y = rowOf(cell);
    const edge = Math.min(x, y, COLUMNS - 1 - x, ROWS - 1 - y);
    const depth = 7 + 34 * clamp01(broad(x / 58, y / 58) + 0.22) + 5 * fractal(fine, x / 15, y / 15, 3);
    return edge > Math.max(3, depth);
  };
  const veil = new Uint8Array(CELLS).fill(1);
  // Seule la plus grande terre est gardée : tout le monde connu est relié.
  for (const cell of components(land)[0] ?? []) veil[cell] = 0;
  return veil;
}

type Random = ReturnType<typeof randomFor>;

/** Centres bien répartis, sans former de grille. */
function placeCenters(count: number, random: Random): number[] {
  const centers: number[] = [];
  while (centers.length < count) {
    let best = -1;
    let bestDistance = -1;
    for (let attempt = 0; attempt < 14; attempt++) {
      const column = random.int(24, COLUMNS - 25);
      const row = random.int(22, ROWS - 23);
      const cell = row * COLUMNS + column;
      const distance = centers.reduce((least, other) => Math.min(least, cellDistance(cell, other)), 1e6);
      if (distance > bestDistance) {
        best = cell;
        bestDistance = distance;
      }
    }
    centers.push(best);
  }
  return centers;
}

/** Garde la répartition la plus crédible parmi plusieurs tirages. */
function assignKinds(centers: readonly number[], pool: readonly RegionKind[], random: Random): RegionKind[] {
  let best: RegionKind[] = [];
  let bestScore = -Infinity;
  for (let attempt = 0; attempt < 40; attempt++) {
    const kinds = random.shuffle(pool);
    const score = scoreArrangement(centers, kinds);
    if (score > bestScore) {
      best = kinds;
      bestScore = score;
    }
  }
  return best;
}

function scoreArrangement(centers: readonly number[], kinds: readonly RegionKind[]): number {
  let score = 0;
  centers.forEach((center, index) => {
    const x = columnOf(center);
    const y = rowOf(center);
    const inland = Math.min(x, y, COLUMNS - 1 - x, ROWS - 1 - y) / (ROWS / 2);
    const kind = kinds[index]!;
    if (kind === "wastes") score -= inland * 3;
    if (kind === "azure" || kind === "verdant") score += Math.min(inland, 0.5) * 2;
    for (let other = index + 1; other < centers.length; other++) {
      const near = Math.max(0, 1 - cellDistance(center, centers[other]!) / 110);
      const pair = [kind, kinds[other]!];
      if (pair[0] === pair[1]) score -= near * 2;
      if (pair.includes("obsidian") && pair.includes("verdant")) score -= near * 2;
      if (pair.includes("azure") && pair.includes("wastes")) score -= near;
    }
  });
  return score;
}

/** Distance au bord du monde connu, en cellules. */
export const distanceToVeil = (veil: Uint8Array) => distanceTo((cell) => veil[cell] === 1);
