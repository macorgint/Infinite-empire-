import type { Building, BuildingType, Campaign, ResourceId, World } from "@/core/types";
import { createWorldIndex } from "@/core/world";

export const CAMPAIGN_FORMAT = 1;

/** Ce que possède le joueur au premier jour, dans tous les mondes. */
export const STARTING_EMPIRE: {
  stocks: Readonly<Record<ResourceId, number>>;
  buildings: readonly BuildingType[];
} = {
  stocks: { gold: 1_200, food: 2_400, stone: 900, influence: 80, crystals: 20 },
  buildings: ["palace", "estate", "granary"],
};

export function startCampaign(world: World): Campaign {
  const { capital, province } = createWorldIndex(world);
  const home = province(capital.provinceId);
  if (!home) throw new Error("La capitale n'a pas de province");
  const buildings = STARTING_EMPIRE.buildings.map<Building>((type, slot) => ({
    id: `building-${slot + 1}`, type, level: 1, slot, project: null,
  }));
  return {
    format: CAMPAIGN_FORMAT,
    worldSeed: world.seed,
    day: 0,
    nextId: buildings.length + 1,
    stocks: { ...STARTING_EMPIRE.stocks },
    capital: {
      provinceId: home.id,
      level: 1,
      population: capital.population,
      land: { fertility: home.fertility, minerals: home.minerals },
      buildings,
      expansion: null,
    },
  };
}
