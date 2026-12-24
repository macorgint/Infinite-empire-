import { statusOf } from "@/core/realm/query";
import type { Campaign, LandStatus, ProvinceId, World } from "@/core/types";

/** Ce que le joueur peut faire d'une province. */
export type Management = "capital" | LandStatus;

export function managementOf(id: ProvinceId, { capital, realm }: Campaign): Management {
  const status = statusOf(realm, id);
  return id === capital.provinceId && status === "imperial" ? "capital" : status;
}

/** Nombre de frontières entre une province et toutes les autres, par largeur d'abord. */
export function hopsFrom(world: World, start: ProvinceId): ReadonlyMap<ProvinceId, number> {
  const provinces = new Map(world.provinces.map((province) => [province.id, province]));
  const hops = new Map([[start, 0]]);
  for (const [id, distance] of hops) {
    for (const neighbor of provinces.get(id)?.neighbors ?? []) {
      if (!hops.has(neighbor.id)) hops.set(neighbor.id, distance + 1);
    }
  }
  return hops;
}
