import type { BiomeId, DepositKind, DepositState, LandformId, LandmarkKind, Rarity, TileTrait } from "@/core/types";
import type { EconomicLens, MapMode } from "@/game/map/mapPlan";
import { CURRENCY_NAME } from "./names";

const biomes: Record<BiomeId, { name: string; description: string }> = {
  veil: { name: "Storm veil", description: "A wall of storms closes the known world." },
  sea: { name: "Sea of Nephar", description: "Deep navy water. No army crosses it." },
  lake: { name: "Mineral lake", description: "Still turquoise water with a white rim of salt." },
  deepDesert: { name: "Deep desert", description: "Open sand to the horizon. Water must be carried." },
  dunes: { name: "Dune field", description: "Crescent dunes lie across the wind and move every season." },
  rocky: { name: "Rocky desert", description: "Gravel and flat slabs, good for quarries and hard on wheels." },
  highlands: { name: "Sandstone highlands", description: "Stepped plateaus above cliffs. Whoever holds the edge sees far." },
  mountains: { name: "Mountains", description: "Pale summits that stop the rain and every army." },
  volcanic: { name: "Volcanic land", description: "Slabs of black glass, still warm along the cracks." },
  oasis: { name: "Oasis", description: "Open water under sail trees, and a stop for every caravan." },
  fertile: { name: "Fertile valley", description: "Dark soil fed by lakes and springs. Here the realm eats." },
  salt: { name: "Salt flat", description: "A dry white lake bed that cracks under the sun." },
  canyon: { name: "Canyon", description: "Red terraces fall towards a bed that floods in the storms." },
  basin: { name: "Dry basin", description: "Old shorelines circle a sea that left long ago." },
  coast: { name: "Coast", description: "Pale beaches and wind-bent trees beside the sea." },
  crystal: { name: "Crystal field", description: "Glassy ground crossed by veins that glow at dusk." },
  steppe: { name: "Semi-arid grassland", description: "Thin grass over buried water. Herds do well here." },
};

const landforms: Record<LandformId, string> = {
  plain: "Plain", hills: "Hills", plateau: "Plateau", mountains: "Mountain", valley: "Valley", basin: "Basin", canyon: "Gorge", shore: "Shore", water: "Water",
};

const deposits: Record<DepositKind, { name: string; use: string }> = {
  sandstone: { name: "Sandstone", use: "Feeds stone production." },
  gold: { name: CURRENCY_NAME, use: "Feeds the treasury." },
  crystals: { name: "Crystals", use: "Feeds crystal production." },
  obsidian: { name: "Obsidian", use: "A strategic glass, cut for tools and blades. Counts as stone." },
  salt: { name: "Mineral salt", use: "Sold by caravans. Counts as income." },
  grain: { name: "Rich soil", use: "Feeds food production." },
  water: { name: "Water source", use: "Feeds water production." },
  sanctum: { name: "Sacred site", use: "Gives influence to whoever holds it." },
};

const rarities: Record<Rarity, string> = { common: "Common", uncommon: "Uncommon", rare: "Rare", legendary: "Legendary" };
const depositStates: Record<Exclude<DepositState, "undiscovered">, string> = { discovered: "Known, not worked", active: "Worked by its province", exhausted: "Exhausted" };

const traits: Record<TileTrait, { name: string; why: string }> = {
  pass: { name: "Mountain pass", why: "The gap between two walls of rock. Armies have to come through here." },
  highGround: { name: "High ground", why: "It stands above most tiles around it, which suits a fortress." },
  waterSource: { name: "Water source", why: "Enough water for a city or a resting army." },
  farmland: { name: "Farmland", why: "Soil good enough to feed more than its own people." },
  tradeRoute: { name: "Trade route", why: "Caravans already travel through this tile." },
  junction: { name: "Crossing of roads", why: "Several caravan roads meet here." },
  borderland: { name: "Border tile", why: "Land outside this realm starts on the next tile." },
  seaAccess: { name: "Sea access", why: "It touches the coast." },
  richVein: { name: "Rich deposit", why: "One of the best deposits of its kind." },
  ruins: { name: "Ancient site", why: "Something older than the kingdoms stands here." },
};

/** Lieux ajoutés avec les cases ; les autres sont dans `en.ts`. */
export const newLandmarks: Pick<Record<LandmarkKind, { type: string; name: (proper: string) => string; description: string }>, "crater" | "mesa" | "basin"> = {
  crater: { type: "Impact crater", name: (proper) => `${proper} Crater`, description: "A ring of raised rock around a hollow. Something fell here long before the first dynasty." },
  mesa: { type: "Great plateau", name: (proper) => `${proper} Tableland`, description: "Stacked terraces of red sandstone with cliffs on every side." },
  basin: { type: "Dry basin", name: (proper) => `Basin of ${proper}`, description: "The floor of a vanished sea, marked by its old shorelines." },
};

const modes: Record<MapMode, { name: string; help: string }> = {
  political: { name: "Political", help: "Who rules each province" },
  terrain: { name: "Terrain", help: "The land itself, with its hexagonal tiles" },
  resources: { name: "Resources", help: "Deposits you know about" },
  economic: { name: "Economic", help: "What each tile can give" },
  military: { name: "Military", help: "Armies, walls, wars and mountain passes" },
  diplomatic: { name: "Diplomatic", help: "How each kingdom sees you" },
  stability: { name: "Stability", help: "Calm and restless provinces" },
};

const lenses: Record<EconomicLens, { name: string; help: string }> = {
  production: { name: "Potential", help: "What soil, deposits and roads could produce" },
  fertility: { name: "Fertility", help: "How well crops grow" },
  water: { name: "Water", help: "How much water is within reach" },
  development: { name: "Development", help: "Infrastructure of each province today" },
};

export const mapTexts = {
  biomes, landforms, deposits, rarities, depositStates, traits, modes, lenses,
  modeLabel: "Map mode",
  lensLabel: "Economic view",
  poor: "Low",
  rich: "High",
  tiles: {
    title: "Tiles and provinces",
    text: "Each hexagon is a tile, with its own ground, water and deposits. A province is a group of tiles that you govern as one. Up close, click a tile to inspect it and click it again to open its province.",
  },
  borders: { title: "How to read borders", province: "Province border", kingdom: "Kingdom border", occupied: "Occupied", contested: "Under siege", unclaimed: "Free land" },
  military: { hidden: "Out of your sight", pass: "Two peaks with a gap mark a mountain pass." },
  symbols: "How to read symbols",
  active: "Worked by its province",
  unsurveyed: "Not surveyed yet",
  richnessHelp: "Dots show how rich a deposit is. The frame shows how rare it is.",
  surveyed: (share: number) => `${share}% of the provinces surveyed`,
  tile: {
    label: "Tile",
    subtitle: (biome: string, province: string) => `${biome} in ${province}`,
    coordinates: "Coordinates",
    terrain: "Terrain",
    landform: "Relief",
    elevation: "Elevation",
    /** De 0 à 100 dans le monde ; montré en mètres. */
    metres: (value: string) => `${value} m`,
    climate: "Climate",
    rain: (degrees: number, rain: string) => `${degrees} °C, ${rain}`,
    rainfall: ["almost no rain", "rare rain", "seasonal rain", "regular rain"],
    ground: "Ground",
    deposit: "Deposit",
    noDeposit: "No known deposit on this tile.",
    unsurveyed: "Nobody has surveyed this province for you. Rare deposits may lie here. Hold a neighbouring province or send an army to find out.",
    type: "Type",
    rarity: "Rarity",
    state: "State",
    richness: "Richness",
    potential: "Ease of extraction",
    strategy: "Strategic traits",
    noTraits: "Nothing sets this tile apart from its neighbours.",
    province: "Province",
    provinceNote: (tiles: number) => `This tile is one of the ${tiles} tiles of the province. Orders are given to the whole province.`,
    onTile: "On this tile",
    outside: "No province reaches this tile, so nobody can claim it.",
    riverbed: "A seasonal riverbed crosses it.",
    road: "A caravan road crosses it.",
    conduit: "A water conduit crosses it.",
  },
  hiddenMinerals: "This province has not been surveyed. Rare deposits may still be hidden.",
  size: "Size",
  tileCount: (count: number) => `${count} tiles`,
};
