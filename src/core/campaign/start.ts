import { createDynasty } from "@/core/dynasty";
import { createEconomy } from "@/core/economy";
import { createAtlas } from "@/core/atlas";
import { beginExploration, unexplored } from "@/core/exploration";
import { foundHouses } from "@/core/families/houses";
import { EMPTY_JOURNAL } from "@/core/journal";
import { createRealm } from "@/core/realm";
import { UNTAUGHT } from "@/core/research/state";
import { NO_COVERT } from "@/core/covert/state";
import { NO_AIMS } from "@/core/aims/state";
import { NO_TRADE } from "@/core/trade/state";
import { NEW_CLOCK } from "@/core/simulation/clock";
import type { Building, BuildingType, Campaign, CapitalLand, ProvinceId, Stocks, World } from "@/core/types";
import { createWorldIndex } from "@/core/world";

export const CAMPAIGN_FORMAT = 6;

/** Ce que possède le joueur au premier jour, dans tous les mondes. */
export const STARTING_EMPIRE: {
  stocks: Stocks;
  buildings: readonly BuildingType[];
} = {
  stocks: { gold: 1_200, food: 2_400, water: 600, stone: 900, influence: 80, crystals: 20 },
  buildings: ["palace", "estate", "granary"],
};

/** Terres dont vit la ville, copiées du monde. */
export function landOf(world: World, provinceId: ProvinceId): CapitalLand {
  const province = world.provinces.find(({ id }) => id === provinceId);
  if (!province) throw new Error("La capitale n'a pas de province");
  const { fertility, minerals, water, terrain } = province;
  return { fertility, minerals, water, terrain };
}

export function startCampaign(world: World): Campaign {
  const { capital } = createWorldIndex(world);
  const buildings = STARTING_EMPIRE.buildings.map<Building>((type, slot) => ({
    id: `building-${slot + 1}`, type, level: 1, slot, project: null,
  }));
  const base = {
    format: CAMPAIGN_FORMAT,
    worldSeed: world.seed,
    day: 0,
    nextId: buildings.length + 1,
    stocks: { ...STARTING_EMPIRE.stocks },
    capital: {
      provinceId: capital.provinceId,
      level: 1,
      population: capital.population,
      land: landOf(world, capital.provinceId),
      buildings,
      expansion: null,
      boons: {},
    },
    economy: createEconomy(STARTING_EMPIRE.stocks.gold),
    ...foundHouses(createDynasty(world.seed, 0, { population: capital.population, level: 1 }), world.seed, 0),
    research: UNTAUGHT,
    trade: NO_TRADE,
    covert: NO_COVERT,
    aims: NO_AIMS,
    clock: NEW_CLOCK,
    atlas: createAtlas(world),
    journal: EMPTY_JOURNAL,
  } satisfies Omit<Campaign, "realm" | "exploration">;
  const campaign: Omit<Campaign, "realm"> = { ...base, exploration: unexplored(base) };
  return beginExploration({ ...campaign, realm: createRealm(world, campaign, 0) });
}
