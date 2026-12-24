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
  vassal: "vassal",
  kingdom: "foreign",
  hostile: "hostile",
};

type Random = ReturnType<typeof randomFor>;

/** Répartit une partie du monde entre l'empire, son vassal et ses voisins ; le reste est libre. */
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
  const found = (kind: PowerKind, seat: number, size: number, appeal: (index: number) => number) => {
    const provinces = [seat];
    taken.add(seat);
    while (provinces.length < size) {
      const reachable = new Map<number, boolean>();
      for (const member of provinces) {
        for (const { index, barrier } of shapes[member]!.neighbors) {
          if (!taken.has(index)) reachable.set(index, (reachable.get(index) ?? false) || barrier === null);
        }
      }
      const next = best(
        [...reachable.keys()],
        (index) => appeal(index) - distance(index, seat) / 45 - (reachable.get(index) ? 0 : 0.8),
      );
      if (next === undefined) break;
      taken.add(next);
      provinces.push(next);
    }
    realms.push({ kind, provinces });
    return provinces;
  };

  // Départ jouable : de l'eau, des terres, de l'espace autour et des voisins à portée.
  const seat = best(free(), (index) => {
    const { inland, region } = traits[index]!;
    const harsh = region === "wastes" || region === "obsidian" ? 1 : 0;
    return (
      comfort(index) +
      Math.min(1, inland / 45) * 0.8 +
      Math.min(6, shapes[index]!.neighbors.length) * 0.08 +
      fortune[index]! * 0.5 -
      harsh
    );
  })!;
  const empire = found("empire", seat, random.int(5, 6), (index) => comfort(index) * 0.7 + fortune[index]! * 0.4);

  const touchesEmpire = (index: number) =>
    shapes[index]!.neighbors.some((neighbor) => empire.includes(neighbor.index));
  const vassalSeat = best(free().filter(touchesEmpire), (index) => comfort(index) + fortune[index]!);
  if (vassalSeat !== undefined) found("vassal", vassalSeat, 2, comfort);

  const seats = () => realms.map((realm) => realm.provinces[0]!);
  const remote = (index: number, least: number) => seats().every((other) => distance(index, other) >= least);

  const harshness: Partial<Record<RegionKind, number>> = { obsidian: 1.4, wastes: 0.8, shattered: 0.7 };
  for (let count = 0; count < 2; count++) {
    // Le premier adversaire est assez proche de l'empire pour être une menace.
    const hostileSeat = best(
      free().filter((index) => remote(index, 62)),
      (index) =>
        (harshness[traits[index]!.region] ?? 0) +
        fortune[index]! * 0.6 -
        (count === 0 ? distance(index, seat) / 90 : 0),
    );
    if (hostileSeat !== undefined) {
      found("hostile", hostileSeat, random.int(4, 5), (index) => harshness[traits[index]!.region] ?? 0);
    }
  }
  const kingdoms = random.int(3, 4);
  for (let count = 0; count < kingdoms; count++) {
    const kingdomSeat = best(
      free().filter((index) => remote(index, 58)),
      (index) => comfort(index) + fortune[index]! * 0.6,
    );
    if (kingdomSeat !== undefined) found("kingdom", kingdomSeat, random.int(3, 5), comfort);
  }
  return realms;
}
