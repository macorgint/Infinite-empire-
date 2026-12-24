import type { OwnershipStatus, PowerKind, RegionKind } from "@/core/types";
import { cellDistance } from "./grid";
import type { ProvinceShape } from "./provinces";
import type { randomFor } from "./seed";

export interface ProvinceTraits {
  region: RegionKind;
  fertility: number;
  water: number;
  /** Somme des richesses minérales, ramenée entre 0 et 1. */
  minerals: number;
  /** Distance du cœur de la province au voile, en cellules. */
  inland: number;
}

export interface Realm {
  kind: PowerKind;
  /** La première province est le siège du pouvoir. */
  provinces: readonly number[];
}

export const STATUS_OF: Record<PowerKind, OwnershipStatus> = {
  empire: "imperial",
  kingdom: "foreign",
  hostile: "foreign",
  local: "independent",
};

/** Répartition politique au début d'une partie. Les distances sont en cellules de la grille. */
const START = {
  /** Memses est la seule province du joueur. */
  empireSize: 1,
  rivals: { least: 4, most: 5, hostile: 2 },
  rivalSize: { least: 2, most: 3 },
  /** Nombre de frontières à franchir depuis Memses pour atteindre une terre étrangère. */
  rivalHops: 3,
  /** Distance visée : assez loin pour ne pas gêner, assez près pour compter. */
  rivalDistance: 125,
  /** Écart souhaité entre deux sièges étrangers, réduit si le monde manque de place. */
  rivalSpacing: [85, 70, 55, 40, 0],
  locals: { least: 6, most: 8, spacing: 38, besideCapital: 2 },
} as const;

export const isRival = (kind: PowerKind) => kind === "kingdom" || kind === "hostile";

type Random = ReturnType<typeof randomFor>;

/** Nombre de frontières entre une province et toutes les autres. */
export function countHops(shapes: readonly Pick<ProvinceShape, "neighbors">[], from: number): number[] {
  const hops = shapes.map(() => Infinity);
  hops[from] = 0;
  const queue = [from];
  for (const province of queue) {
    for (const { index } of shapes[province]!.neighbors) {
      if (hops[index] !== Infinity) continue;
      hops[index] = hops[province]! + 1;
      queue.push(index);
    }
  }
  return hops;
}

/**
 * Place Memses, puis des empires étrangers petits et lointains, puis des cités libres.
 * Tout le reste du monde est neutre : c'est l'espace d'expansion du joueur.
 */
export function generateRealms(
  shapes: readonly ProvinceShape[],
  traits: readonly ProvinceTraits[],
  random: Random,
): Realm[] {
  const taken = new Set<number>();
  const realms: Realm[] = [];
  const fortune = traits.map(() => random.next());
  const distance = (a: number, b: number) => cellDistance(shapes[a]!.heart, shapes[b]!.heart);

  const comfort = (index: number) => {
    const { water, fertility, minerals } = traits[index]!;
    return water * 1.1 + fertility * 1.2 + minerals * 0.4;
  };
  const best = (candidates: readonly number[], score: (index: number) => number) =>
    candidates.reduce<number | undefined>(
      (top, index) => (top === undefined || score(index) > score(top) ? index : top),
      undefined,
    );
  const free = () => shapes.map((_, index) => index).filter((index) => !taken.has(index));

  /** Annexe de proche en proche les voisines les plus attirantes et les plus accessibles. */
  const found = (kind: PowerKind, seat: number, size: number, isOpen: (index: number) => boolean) => {
    const provinces = [seat];
    taken.add(seat);
    while (provinces.length < size) {
      const reachable = new Map<number, boolean>();
      for (const member of provinces) {
        for (const { index, barrier } of shapes[member]!.neighbors) {
          if (!taken.has(index) && isOpen(index)) reachable.set(index, (reachable.get(index) ?? false) || barrier === null);
        }
      }
      const next = best(
        [...reachable.keys()],
        (index) => comfort(index) - distance(index, seat) / 45 - (reachable.get(index) ? 0 : 0.8),
      );
      if (next === undefined) break;
      taken.add(next);
      provinces.push(next);
    }
    realms.push({ kind, provinces });
  };

  // Départ jouable : de l'eau, des terres, et de la place de tous les côtés.
  const seat = best(free(), (index) => {
    const { inland, region } = traits[index]!;
    const harsh = region === "wastes" || region === "obsidian" ? 1 : 0;
    return (
      comfort(index) +
      Math.min(1, inland / 60) * 1.6 +
      Math.min(6, shapes[index]!.neighbors.length) * 0.12 +
      fortune[index]! * 0.4 -
      harsh
    );
  })!;
  found("empire", seat, START.empireSize, () => false);
  const hops = countHops(shapes, seat);

  const { rivals, rivalSize, rivalHops, rivalDistance, rivalSpacing, locals } = START;
  const harshness: Partial<Record<RegionKind, number>> = { obsidian: 1, wastes: 0.6, shattered: 0.5 };
  const rivalSeats: number[] = [];
  const isFarEnough = (index: number) => hops[index]! >= rivalHops;
  const rivalCount = random.int(rivals.least, rivals.most);
  for (let count = 0; count < rivalCount; count++) {
    const kind: PowerKind = count < rivals.hostile ? "hostile" : "kingdom";
    const regions = new Set(rivalSeats.map((other) => traits[other]!.region));
    let candidates: number[] = [];
    for (const spacing of rivalSpacing) {
      candidates = free().filter(
        (index) => isFarEnough(index) && rivalSeats.every((other) => distance(index, other) >= spacing),
      );
      if (candidates.length > 0) break;
    }
    const rivalSeat = best(candidates, (index) => {
      const { region } = traits[index]!;
      const appeal = kind === "hostile" ? (harshness[region] ?? 0) : comfort(index) * 0.7;
      return appeal + fortune[index]! * 0.5 + (regions.has(region) ? 0 : 0.8) - Math.abs(distance(index, seat) - rivalDistance) / 70;
    });
    if (rivalSeat === undefined) break;
    rivalSeats.push(rivalSeat);
    found(kind, rivalSeat, random.int(rivalSize.least, rivalSize.most), isFarEnough);
  }

  const localSeats: number[] = [];
  const localCount = random.int(locals.least, locals.most);
  for (let count = 0; count < localCount; count++) {
    const beside = localSeats.filter((index) => hops[index] === 1).length;
    const candidates = free().filter(
      (index) =>
        (hops[index]! > 1 || beside < locals.besideCapital) &&
        // La première cité libre est toujours à portée de Memses.
        (count > 0 || hops[index]! <= 2) &&
        localSeats.every((other) => distance(index, other) >= locals.spacing),
    );
    const localSeat = best(candidates, (index) => comfort(index) * 0.6 + fortune[index]!);
    if (localSeat === undefined) break;
    localSeats.push(localSeat);
    found("local", localSeat, 1, () => false);
  }
  return realms;
}
