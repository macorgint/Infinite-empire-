import type { Campaign, OwnershipStatus, Province, ProvinceId, World } from "@/core/types";

/** Ce que le joueur peut faire d'une province. `controlled` servira aux provinces conquises. */
export type Management = "capital" | "controlled" | Exclude<OwnershipStatus, "imperial">;

export function managementOf({ id, ownership }: Province, campaign: Campaign): Management {
  if (ownership.status !== "imperial") return ownership.status;
  return id === campaign.capital.provinceId ? "capital" : "controlled";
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
