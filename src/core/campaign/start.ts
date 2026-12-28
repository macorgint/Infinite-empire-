import { FIRST_AGE, beginAges } from "@/core/ages";
import { NO_LINEAGE, beginLineage } from "@/core/lineage";
import { DEFAULT_DIFFICULTY, beginAt, changeDifficulty, startingStocks } from "@/core/difficulty";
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
import { NO_CITIES, settleSeats } from "@/core/cities";
import { NO_ROADS, layForeignRoads } from "@/core/roads";
import { NO_INDUSTRY, firstLaws } from "@/core/summat";
import { NO_TRADE } from "@/core/trade/state";
import { NO_WORKFORCE } from "@/core/cities/labour";
import { NO_INTELLIGENCE } from "@/core/intelligence/state";
import { NEW_MENTOR } from "@/core/mentor/state";
import { NO_COUNSEL } from "@/core/advisor/counsel";
import { NO_ANNALS } from "@/core/annals";
import { NO_STORY } from "@/core/story/state";
import { NO_STATECRAFT } from "@/core/statecraft/state";
import { NEW_CLOCK } from "@/core/simulation/clock";
import type { Building, BuildingType, Campaign, CapitalLand, DifficultyId, ProvinceId, Stocks, World } from "@/core/types";
import { createWorldIndex } from "@/core/world";
import { modernise } from "./migrations/v12";

export const CAMPAIGN_FORMAT = 12;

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

/** Donne aux cours étrangères leurs villes et leurs routes, et à chaque royaume sa loi sur le Summat. */
export const settleWorld = (campaign: Campaign): Campaign => {
  const settled = settleSeats({ ...campaign, industry: { ...campaign.industry, laws: firstLaws(campaign) } });
  return layForeignRoads(settled, settled.realm.lanes.length);
};

/** Donne son niveau à une partie qui n'a pas encore commencé. Une fois le premier jour passé, seul l'avenir peut changer. */
export function beginCampaignAt(campaign: Campaign, id: DifficultyId): Campaign {
  if (campaign.day > 0) return changeDifficulty(campaign, id);
  const stocks = startingStocks(STARTING_EMPIRE.stocks, id);
  return { ...campaign, difficulty: beginAt(id), stocks, economy: { ...createEconomy(stocks.gold), guide: campaign.economy.guide } };
}

export function startCampaign(world: World, difficulty: DifficultyId = DEFAULT_DIFFICULTY): Campaign {
  const stocks = startingStocks(STARTING_EMPIRE.stocks, difficulty);
  const { capital } = createWorldIndex(world);
  const buildings = STARTING_EMPIRE.buildings.map<Building>((type, slot) => ({
    id: `building-${slot + 1}`, type, level: 1, slot, project: null,
  }));
  const base = {
    format: CAMPAIGN_FORMAT,
    worldSeed: world.seed,
    difficulty: beginAt(difficulty),
    day: 0,
    nextId: buildings.length + 1,
    stocks,
    capital: {
      provinceId: capital.provinceId,
      level: 1,
      population: capital.population,
      land: landOf(world, capital.provinceId),
      buildings,
      expansion: null,
      boons: {},
    },
    economy: createEconomy(stocks.gold),
    ...foundHouses(createDynasty(world.seed, 0, { population: capital.population, level: 1 }), world.seed, 0),
    research: UNTAUGHT,
    trade: NO_TRADE,
    covert: NO_COVERT,
    aims: NO_AIMS,
    cities: NO_CITIES,
    roads: NO_ROADS,
    industry: NO_INDUSTRY,
    clock: NEW_CLOCK,
    atlas: createAtlas(world),
    journal: EMPTY_JOURNAL,
    workforce: NO_WORKFORCE,
    statecraft: NO_STATECRAFT,
    intelligence: NO_INTELLIGENCE,
    story: NO_STORY,
    annals: NO_ANNALS,
    ages: FIRST_AGE,
    lineage: NO_LINEAGE,
    counsel: NO_COUNSEL,
    mentor: NEW_MENTOR,
  } satisfies Omit<Campaign, "realm" | "exploration">;
  const campaign: Omit<Campaign, "realm"> = { ...base, exploration: unexplored(base) };
  return beginAges(beginLineage(modernise(beginExploration(settleWorld({ ...campaign, realm: createRealm(world, campaign, 0) })))));
}
