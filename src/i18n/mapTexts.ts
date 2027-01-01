import { mapTextsFr } from "./fr/mapTexts";
import { live, type Full } from "./language";
import type { BiomeId, DepositKind, DepositState, LandformId, LandmarkKind, Rarity, TileTrait } from "@/core/types";
import type { MapFilter, MapMode } from "@/game/map/mapPlan";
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
  tradeRoute: { name: "Old road", why: "A paved road from another age. Any caravan would travel faster here." },
  junction: { name: "Crossing of roads", why: "Several old roads meet here. A good place for a future trade route." },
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
  political: { name: "Political", help: "Kingdoms, their borders and their cities" },
  provinces: { name: "Provinces", help: "Every province: its name, its borders and its owner" },
  diplomatic: { name: "Diplomatic", help: "What each court thinks of you" },
  influence: { name: "Influence", help: "Who weighs in each province, whoever owns it" },
  intelligence: { name: "Intelligence", help: "What your agents know, and what they do not" },
  military: { name: "Military", help: "Armies, walls, wars and mountain passes" },
  trade: { name: "Trade", help: "Routes, their state, and open markets" },
  economic: { name: "Economic", help: "What the land gives, and how calm it is" },
  technology: { name: "Technology", help: "How far each kingdom has gone in science" },
  terrain: { name: "Terrain", help: "The land itself, with its hexagonal tiles" },
  exploration: { name: "Exploration", help: "What you know, and what still waits" },
};

const filters: Record<MapFilter, { name: string; help: string }> = {
  powers: { name: "Kingdoms", help: "Every kingdom in its own colour." },
  owners: { name: "Owners", help: "Each province in the colour of its owner. Select one to see its people, resources and works." },
  integration: { name: "Integration", help: "How far each province feels part of its kingdom. A poorly integrated province gives less and revolts sooner." },
  claims: { name: "Claims", help: "Provinces that more than one throne calls its own. A claim gives a reason for war, or something to settle." },
  houses: { name: "Houses", help: "Provinces entrusted to great houses. An obelisk marks a historic monument." },
  dynastic: { name: "Family ties", help: "Courts tied to yours by marriage, blood or a shared crown." },
  ages: { name: "Ages", help: "The age each known realm has reached." },
  relations: { name: "Position", help: "Where each kingdom stands towards you." },
  blocs: { name: "Blocs", help: "Kingdoms bound together by a shared interest." },
  leading: { name: "Leading power", help: "The colour of the power that weighs most. The stronger the colour, the stronger its hold." },
  yours: { name: "Your influence", help: "How much Nephar counts in each province." },
  contested: { name: "Contested", help: "Regions where two powers weigh the same, and independent lands open to influence." },
  coverage: { name: "Coverage", help: "Informants you have in each kingdom. In the dark areas, you know almost nothing." },
  operations: { name: "Operations", help: "Your missions, the crises they caused, and the foreign agents you have uncovered." },
  treaties: { name: "Treaties", help: "The strongest promise between you and each kingdom." },
  trust: { name: "Trust", help: "How much they believe your word. It moves slowly." },
  control: { name: "Control", help: "Who holds the ground today." },
  walls: { name: "Walls", help: "The darker the colour, the harder the siege." },
  all: { name: "All routes", help: "Yours and those of the kingdoms you know. No route exists on the first day." },
  own: { name: "Yours", help: "Only the routes of your empire, and those proposed to you." },
  foreign: { name: "Foreign", help: "Routes that other kingdoms opened between themselves." },
  summat: { name: "Summat trade", help: "Laws on Summat, demand, your export routes and the smuggling routes already discovered." },
  summ: { name: "Summ & crystals", help: "Where the rare Summ plant can grow, crystal deposits, Summ fields and processing facilities." },
  production: { name: "Potential", help: "What soil, deposits and roads could produce" },
  fertility: { name: "Fertility", help: "How well crops grow" },
  water: { name: "Water", help: "How much water is within reach" },
  development: { name: "Development", help: "Infrastructure of each province today" },
  resources: { name: "Resources", help: "Deposits you know about, including strategic ones" },
  stability: { name: "Stability", help: "Calm and restless provinces" },
  level: { name: "Knowledge", help: "All the techniques a kingdom has mastered." },
  arms: { name: "Military science", help: "Only what serves armies, walls and weapons." },
  land: { name: "Land", help: "Relief, biomes, water and old roads." },
  deposits: { name: "Deposits", help: "The land, with every deposit you know." },
  knowledge: { name: "Surveyed lands", help: "Send expeditions towards the lands in amber and in shadow." },
};

const englishMapTexts = {
  biomes, landforms, deposits, rarities, depositStates, traits, modes, filters,
  spying: { mission: "Your agents are at work", crisis: "Demands an explanation", plot: "Foreign operation uncovered" },
  yourProvinces: (count: number) => `Your provinces (${count})`, spyingKnown: (count: number) => (count === 1 ? "1 foreign operation is known." : `${count} foreign operations are known.`),
  modeLabel: "Map mode",
  filterLabel: "Filter",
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
export const mapTexts = live(englishMapTexts, mapTextsFr);
export type MapTexts = Full<typeof englishMapTexts>;
