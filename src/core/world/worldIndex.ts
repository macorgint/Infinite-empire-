import type { Landmark, Power, Province, Region, Selection, Settlement, World } from "@/core/types";
import { NO_PROVINCE } from "./terrainTypes";

/** Recherches dans un monde, par identifiant ou par position. */
export interface WorldIndex {
  capital: Settlement;
  region(id: string): Region | undefined;
  province(id: string): Province | undefined;
  settlement(id: string): Settlement | undefined;
  landmark(id: string): Landmark | undefined;
  power(id: string | null): Power | undefined;
  settlementsOf(provinceId: string): readonly Settlement[];
  landmarksOf(provinceId: string): readonly Landmark[];
  /** Province sous une position du monde, ou `null` dans le voile. */
  provinceAt(x: number, y: number): Province | null;
  /** Province d'une sélection, quel que soit son genre. */
  provinceOf(selection: Selection): Province | undefined;
}

export function createWorldIndex(world: World): WorldIndex {
  const byId = <T extends { id: string }>(items: readonly T[]) => new Map(items.map((item) => [item.id, item]));
  const byProvince = <T extends { provinceId: string }>(items: readonly T[]) => {
    const groups = new Map<string, T[]>();
    for (const item of items) {
      const group = groups.get(item.provinceId);
      if (group) group.push(item);
      else groups.set(item.provinceId, [item]);
    }
    return groups;
  };
  const regions = byId(world.regions);
  const provinces = byId(world.provinces);
  const settlements = byId(world.settlements);
  const landmarks = byId(world.landmarks);
  const powers = byId(world.powers);
  const settlementGroups = byProvince(world.settlements);
  const landmarkGroups = byProvince(world.landmarks);
  const capital = world.settlements.find(({ type }) => type === "capital");
  if (!capital) throw new Error("Ce monde n'a pas de capitale");

  return {
    capital,
    region: (id) => regions.get(id),
    province: (id) => provinces.get(id),
    settlement: (id) => settlements.get(id),
    landmark: (id) => landmarks.get(id),
    power: (id) => (id === null ? undefined : powers.get(id)),
    settlementsOf: (provinceId) => settlementGroups.get(provinceId) ?? [],
    landmarksOf: (provinceId) => landmarkGroups.get(provinceId) ?? [],
    provinceAt(x, y) {
      const column = Math.floor(x / world.cellSize);
      const row = Math.floor(y / world.cellSize);
      if (column < 0 || row < 0 || column >= world.columns || row >= world.rows) return null;
      const index = world.layers.province[row * world.columns + column]!;
      return index === NO_PROVINCE ? null : (world.provinces[index] ?? null);
    },
    provinceOf({ kind, id }) {
      if (kind === "province") return provinces.get(id);
      const place = kind === "settlement" ? settlements.get(id) : landmarks.get(id);
      return place && provinces.get(place.provinceId);
    },
  };
}
