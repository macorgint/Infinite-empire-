import type { SeasonId } from "@/core/calendar";
import type { Management } from "@/core/territory";
import type {
  BuildingCategory,
  BuildingType,
  CapitalLevel,
  ConstructionStatus,
  CultureId,
  DispatchCategory,
  EffectId,
  ForeignPower,
  LandmarkKind,
  MineralId,
  NaturalBarrier,
  OwnershipStatus,
  PowerKind,
  RegionKind,
  ResourceId,
  RulerStatId,
  SettlementType,
  StrategicTrait,
  TerrainType,
  ViewId,
  WaterSource,
} from "@/core/types";
import { CAPITAL_NAME } from "@/core/world";
import { economyTexts } from "./economyTexts";
import { CURRENCY_NAME } from "./names";

const currency = CURRENCY_NAME.toLowerCase();

const resources: Record<ResourceId, { name: string; description: string }> = {
  gold: { name: CURRENCY_NAME, description: "The coin of Nephar. It pays works, upkeep and officials." },
  food: { name: "Food", description: "Feeds the people every week. Without it, families leave." },
  water: { name: "Water", description: "Every person and every field drinks. Nothing grows without it." },
  stone: { name: "Stone", description: "Cut in the mountains for buildings, walls and monuments." },
  influence: { name: "Influence", description: "The weight of the throne. It pays decrees and great works." },
  crystals: { name: "Crystals", description: "Rare turquoise crystals. Great works need them, and merchants pay well." },
};

const views: Record<ViewId, { label: string; title: string; subtitle: string }> = {
  map: { label: "World Map", title: "World Map", subtitle: "The lands of Nephar" },
  capital: { label: "Capital", title: CAPITAL_NAME, subtitle: "Imperial capital of Nephar" },
  provinces: { label: "Provinces", title: "Provinces", subtitle: "Lands known to the crown" },
  economy: { label: "Economy", title: "Imperial Economy", subtitle: "Stores, people, accounts and trade" },
  dynasty: { label: "Dynasty", title: "House Akhemar", subtitle: "The bloodline of the Sun Throne" },
  military: { label: "Military", title: "Armies of Nephar", subtitle: "Hosts, commanders and garrisons" },
  diplomacy: { label: "Diplomacy", title: "Foreign Courts", subtitle: "Oaths, rivals and trading partners" },
  chronicle: { label: "Imperial Chronicle", title: "Imperial Chronicle", subtitle: "What the scribes chose to keep" },
};

/** `proper` est nul pour la région principale de son genre. */
const regions: Record<RegionKind, { name: (proper: string | null) => string; description: string }> = {
  golden: {
    name: (proper) => (proper ? `Expanse of ${proper}` : "The Golden Expanse"),
    description: "Great dunes drift here over buried structures.",
  },
  highlands: {
    name: (proper) => (proper ? `Highlands of ${proper}` : "The Karthaean Highlands"),
    description: "Terraced sandstone rises here above the desert heat.",
  },
  azure: {
    name: (proper) => (proper ? `Basin of ${proper}` : "The Azure Basin"),
    description: "Mineral lakes glow turquoise here above deep water.",
  },
  obsidian: {
    name: (proper) => (proper ? `Frontier of ${proper}` : "The Obsidian Frontier"),
    description: "The ground here is dark glass, still warm in places.",
  },
  shattered: {
    name: (proper) => (proper ? `Reaches of ${proper}` : "The Shattered Reaches"),
    description: "Canyons split this land into lonely mesas.",
  },
  verdant: {
    name: (proper) => (proper ? `Sanctuary of ${proper}` : "The Verdant Sanctuaries"),
    description: "Sail trees and ring fields grow in this rare green land.",
  },
  wastes: {
    name: (proper) => (proper ? `Wastes of ${proper}` : "The Outer Wastes"),
    description: "Few travellers cross this edge of the known world.",
  },
};

const terrains: Record<TerrainType, string> = {
  veil: "Storm veil",
  goldenSand: "Golden sand",
  dunes: "Great dunes",
  rockyDesert: "Rocky desert",
  plateau: "Sandstone plateau",
  mountains: "Mountains",
  canyon: "Canyons",
  fertile: "Fertile land",
  oasis: "Oasis",
  lake: "Mineral lake",
  aquifer: "Underground water",
  volcanic: "Volcanic rock",
  ruins: "Ancient ruins",
};

const waterSources: Record<WaterSource, { name: string; description: string }> = {
  lake: { name: "Mineral lakes", description: "Its people draw water from the lakes." },
  spring: { name: "Natural springs", description: "Springs feed its settlements all year." },
  oasis: { name: "Oasis", description: "Life gathers around a single oasis." },
  aquifer: { name: "Underground aquifer", description: "Deep wells reach the water below." },
  seasonal: { name: "Seasonal channels", description: "Water comes only when the storms break." },
  reservoir: { name: "Artificial reservoir", description: "It lives by its reservoir and the conduit that fills it." },
  none: { name: "No reliable source", description: "No reliable water is known here." },
};

const minerals: Record<MineralId, string> = {
  sandstone: "Sandstone",
  gold: CURRENCY_NAME,
  crystals: "Crystals",
  obsidian: "Obsidian",
  salt: "Mineral salt",
};

const strategicTraits: Record<StrategicTrait, string> = {
  waterStronghold: "Abundant water",
  breadbasket: "Rich farmland",
  naturalFortress: "Natural fortress",
  crossroads: "Crossroads",
  frontier: "Contested frontier",
  richVeins: "Rich deposits",
  ancientRuins: "Ancient ruins",
};

const barriers: Record<NaturalBarrier, string> = { mountains: "Mountains", canyon: "Canyon" };

const landmarks: Record<LandmarkKind, { type: string; name: (proper: string) => string; description: string }> = {
  range: { type: "Mountain range", name: (proper) => `${proper} Range`, description: "A wall of rock that armies and caravans must go around." },
  canyon: { type: "Canyon", name: (proper) => `${proper} Rift`, description: "A deep cut in the rock, crossed in only a few places." },
  duneSea: { type: "Dune sea", name: (proper) => `Sea of ${proper}`, description: "Moving dunes taller than city walls. The wind redraws every trail." },
  lake: { type: "Mineral lake", name: (proper) => `Lake ${proper}`, description: "Still turquoise water with a white rim of salt." },
  volcano: { type: "Volcano", name: (proper) => `Mount ${proper}`, description: "An active cone. Obsidian lies on its slopes." },
  oasis: { type: "Oasis", name: (proper) => `${proper} Oasis`, description: "Open water in the middle of the desert, and a stop for every caravan." },
  spring: { type: "Natural spring", name: (proper) => `${proper} Springs`, description: "Clear water rises here at the foot of the mountains." },
  reservoir: { type: "Artificial reservoir", name: (proper) => `${proper} Reservoir`, description: "A stone basin fed by a conduit from distant water." },
  ruins: { type: "Ancient ruins", name: (proper) => `Ruins of ${proper}`, description: "Broken pylons older than any dynasty. Something under them still glows." },
  crystalField: { type: "Crystal field", name: (proper) => `${proper} Crystals`, description: "Turquoise crystals push through the ground and hum before a storm." },
  monolith: { type: "Monolith", name: (proper) => `The ${proper} Monolith`, description: "A black slab that casts light instead of shadow. Nobody knows who raised it." },
  site: { type: "Settlement site", name: (proper) => `Site of ${proper}`, description: "Unclaimed ground with water or resources within reach. A city could stand here." },
};

/** Plusieurs formes par genre : deux royaumes voisins ne portent pas forcément le même titre. */
const powers: Record<PowerKind, readonly { realm: (proper: string) => string; ruler: string }[]> = {
  empire: [{ realm: (proper) => `Empire of ${proper}`, ruler: "Empress" }],
  local: [
    { realm: (proper) => `Free City of ${proper}`, ruler: "Elder" },
    { realm: (proper) => `Clans of ${proper}`, ruler: "Speaker" },
    { realm: (proper) => `Hold of ${proper}`, ruler: "Warden" },
  ],
  kingdom: [
    { realm: (proper) => `Kingdom of ${proper}`, ruler: "Queen" },
    { realm: (proper) => `Crown of ${proper}`, ruler: "King" },
    { realm: (proper) => `League of ${proper}`, ruler: "Archon" },
  ],
  hostile: [
    { realm: (proper) => `Dominion of ${proper}`, ruler: "Warlord" },
    { realm: (proper) => `Hosts of ${proper}`, ruler: "Overlord" },
  ],
};

const settlementTypes: Record<SettlementType, { name: string; description: string }> = {
  capital: { name: "Imperial capital", description: "Seat of the Sun Throne, built in tiers around its energy spires." },
  city: { name: "Royal seat", description: "Capital of its realm, under a sun ring of its own." },
  town: { name: "Town", description: "A market town that grew where water is close." },
  cistern: { name: "Cistern city", description: "A city built around stored water in a dry land." },
  fortress: { name: "Fortress", description: "A walled post that watches a dangerous border." },
  mine: { name: "Mining town", description: "Crews here work the deposits nearby." },
  oasis: { name: "Oasis town", description: "Caravans rest here beside open water." },
};

const ownership: Record<OwnershipStatus, string> = {
  imperial: "Imperial",
  neutral: "Neutral",
  independent: "Independent",
  foreign: "Foreign empire",
};

const cultures: Record<CultureId, { name: string; description: string }> = {
  sunthrone: { name: "Sun Throne", description: "Heirs of the first dynasty, who build in tiers towards the light." },
  duneborn: { name: "Duneborn", description: "Skiff riders who read the wind and tax every crossing." },
  terracers: { name: "Terrace builders", description: "Masons who carve whole cities into the cliffs." },
  lakekeepers: { name: "Lakekeepers", description: "Guardians of the mineral lakes, rich in salt and patience." },
  ashforged: { name: "Ashforged", description: "Smiths of black glass who live beside the fire." },
  riftclans: { name: "Rift clans", description: "Bridge builders bound by blood oaths between the mesas." },
  grovetenders: { name: "Grove tenders", description: "Farmers and healers who count wealth in shade." },
  stormwalkers: { name: "Stormwalkers", description: "Nomads who follow the edge of the veil and fear nothing in it." },
};

const seasons: Record<SeasonId, string> = {
  sowing: "Season of Sowing",
  harvest: "Season of Harvest",
  storms: "Season of Storms",
};

const buildingCategories: Record<BuildingCategory, string> = {
  economic: "Economic",
  infrastructure: "Infrastructure",
  royal: "Royal and administrative",
  military: "Military",
};

/** `epithet` est le nom que les habitants de Memses donnent au bâtiment. */
const buildings: Record<BuildingType, { name: string; epithet: string; description: string }> = {
  estate: { name: "Agricultural Estate", epithet: "Fields of the Ring", description: "Ring fields worked by crown tenants. Each level feeds more of the city." },
  granary: { name: "Granary", epithet: "House of Full Jars", description: "Sealed towers that keep grain dry between two storms." },
  quarry: { name: "Stone Quarry", epithet: "The Singing Cut", description: "Terraces cut into the sandstone. Every building starts here." },
  market: { name: "Royal Market", epithet: "Lantern Court", description: "Caravans pay the crown for a place under its lamps." },
  workshop: { name: "Resource Workshop", epithet: "Hall of Chisels", description: "Masons and crystal cutters turn raw stone into something worth hauling." },
  warehouse: { name: "Royal Warehouse", epithet: "House of Seals", description: "Guarded halls for coin, stone and crystals." },
  wells: { name: "Well Field", epithet: "The Deep Voices", description: "Shafts that reach the water under the city." },
  irrigation: { name: "Irrigation Network", epithet: "Veins of Nephar", description: "Buried channels carry water to the roots and lose little to the sun." },
  roads: { name: "Road Network", epithet: "The Paved Rays", description: "Raised roads that sand skiffs can follow in any season." },
  reservoir: { name: "Water Reservoir", epithet: "The Quiet Basin", description: "A covered basin that stores water for the dry months." },
  palace: { name: "Royal Palace", epithet: "House of Two Horizons", description: "Seat of the throne and its council. The capital cannot outgrow it." },
  administration: { name: "Administrative Complex", epithet: "Hall of Measures", description: "Scribes count, judge and record in the name of the crown." },
  temple: { name: "Temple of Nephar", epithet: "Stair of First Light", description: "Rites at dawn draw pilgrims and lend the throne their respect." },
  training: { name: "Training Grounds", epithet: "Court of Lions", description: "Drill yards for the hosts that later campaigns will need." },
  walls: { name: "Defensive Walls", epithet: "The Pale Ring", description: "Sloped walls that turn away raiders and drifting sand." },
};

const capitalStages: Record<CapitalLevel, { name: string; description: string }> = {
  1: { name: "Young capital", description: "A palace, a few streets and a great deal of ambition." },
  2: { name: "Walled city", description: "New quarters rise around the palace terraces." },
  3: { name: "Royal city", description: "Caravans plan their year around its markets." },
  4: { name: "Great city", description: "Its sun ring is visible for three days across the sand." },
  5: { name: "Eternal city", description: "The heart of Nephar, as the first dynasty imagined it." },
};

/** Chaque texte reçoit une quantité déjà mise en forme, avec son signe. */
const effects: Record<EffectId, (amount: string) => string> = {
  gold: (amount) => `${amount} ${currency} per week`,
  food: (amount) => `${amount} food per week`,
  water: (amount) => `${amount} water per week`,
  stone: (amount) => `${amount} stone per week`,
  influence: (amount) => `${amount} influence per week`,
  crystals: (amount) => `${amount} crystals per week`,
  farming: (amount) => `${amount}% food production`,
  refining: (amount) => `${amount}% stone and crystal production`,
  trade: (amount) => `${amount}% market and trade income`,
  foodStorage: (amount) => `${amount} food storage`,
  waterStorage: (amount) => `${amount} water storage`,
  goldStorage: (amount) => `${amount} ${currency} storage`,
  stoneStorage: (amount) => `${amount} stone storage`,
  crystalStorage: (amount) => `${amount} crystal storage`,
  preservation: (amount) => `${amount.replace("+", "")}% less grain spoiled`,
  housing: (amount) => `${amount} homes`,
  waterEfficiency: (amount) => `${amount.replace("+", "")}% less water used by farms`,
  connectivity: (amount) => `${amount} connectivity`,
  administration: (amount) => `${amount} administration`,
  culture: (amount) => `${amount} culture`,
  readiness: (amount) => `${amount} military readiness`,
  security: (amount) => `${amount} security`,
  prosperity: (amount) => `${amount} prosperity`,
  stability: (amount) => `${amount} stability`,
};

const constructionStatus: Record<ConstructionStatus, string> = {
  building: "Under construction",
  upgrading: "Upgrading",
  active: "Active",
};

/** Ce que le joueur peut faire d'une province, dit en clair. */
const management: Record<Management, { title: string; text: string }> = {
  capital: { title: "Your capital", text: "This is the only province you control. You can build and develop here." },
  controlled: { title: "Under your control", text: "Building outside the capital opens in a later phase." },
  neutral: { title: "Not under your control", text: "Nobody rules this territory. You cannot build here until the empire can expand into it." },
  independent: { title: "Not under your control", text: "A local power governs this territory. You cannot build here." },
  foreign: { title: "Not under your control", text: "A foreign empire holds this territory. You cannot build here." },
};

const stats: Record<RulerStatId, string> = {
  statecraft: "Statecraft",
  stewardship: "Stewardship",
  warfare: "Warfare",
  devotion: "Devotion",
  intrigue: "Intrigue",
};

const categories: Record<DispatchCategory, string> = {
  court: "Court",
  trade: "Trade",
  war: "War",
  works: "Works",
  omen: "Omen",
};

const stances: Record<ForeignPower["stance"], string> = {
  friendly: "Friendly",
  neutral: "Neutral",
  hostile: "Hostile",
};

/** Tous les textes fixes de l'interface. Une traduction reprend cette même structure. */
export const en = {
  locale: "en-US",
  brand: "Infinite Empire",
  resources,
  views,
  regions,
  terrains,
  waterSources,
  minerals,
  strategicTraits,
  barriers,
  landmarks,
  powers,
  settlementTypes,
  ownership,
  cultures,
  seasons,
  buildingCategories,
  buildings,
  capitalStages,
  effects,
  constructionStatus,
  management,
  stats,
  categories,
  stances,
  resourceBar: {
    label: "Imperial resources",
    perWeek: "per week",
    stored: "Stored",
    income: "Income",
    expenses: "Expenses",
    of: "of",
  },
  nav: { label: "Game sections" },
  date: (year: number) => `Year ${year}`,
  week: (week: number) => `Week ${week}`,
  years: (count: number) => `${count} ${count === 1 ? "year" : "years"}`,
  ruler: {
    open: "Show the ruler",
    current: "Current ruler",
    portrait: (name: string) => `Placeholder portrait of ${name}`,
    dynasty: "Dynasty",
    age: "Age",
    reign: "Reign",
    legitimacy: "Legitimacy",
    traits: "Personality",
    abilities: "Abilities",
  },
  map: {
    label: "World map",
    loading: "Unrolling the map…",
    ready: "The map is ready",
    failed: "The map could not start. Reload the page to try again.",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    zoomLevel: "Zoom level",
    recenter: "Return to the capital",
    legend: "Allegiance",
    openWorld: "World details and new world",
    rivals: "Foreign empires",
  },
  world: {
    title: "World of Nephar",
    current: "Your world",
    seed: "Seed",
    fingerprint: "Fingerprint",
    contents: (provinces: number, regions: number, rivals: number, cities: number) =>
      `${provinces} provinces, ${regions} regions, ${rivals} foreign empires, ${cities} independent powers`,
    saved: "Saved in this browser. It stays the same when you come back.",
    notSaved: "This browser refused to save the world. Note the seed to find it again.",
    newWorld: "New world",
    newWorldHelp: "The same seed always gives the same world. Preview one before you leave yours.",
    random: "Random seed",
    preview: "Preview",
    generating: "Shaping the land…",
    same: "Identical to your world",
    different: "Different from your world",
    found: "Begin in this world",
    foundWarning: (seed: string) =>
      `This replaces your saved world and everything built in it. To see the same land again later, note its seed: ${seed}`,
    restart: "Start this world again",
    restartWarning: "This is your current world. Starting again erases everything you built in it.",
    failed: "This world could not be generated. Try another seed.",
    thumbnail: (seed: string) => `Map of the world ${seed}`,
    close: "Close",
  },
  info: {
    label: "Information",
    close: "Close panel",
    throne: "The throne",
    realm: "The realm",
    settlement: "Settlement",
    region: "Region",
    terrain: "Terrain",
    population: "Population",
    populationCapacity: "Population capacity",
    capacity: (count: string) => `Room for ${count}`,
    climate: "Climate",
    degrees: (value: number) => `${value} °C on average`,
    land: "Land and water",
    fertility: "Fertility",
    water: "Water",
    waterSource: "Water source",
    minerals: "Mineral resources",
    noMinerals: "No known deposits",
    strategy: "Strategic position",
    strategicValue: "Strategic value",
    potential: "Development potential",
    barriers: "Natural barriers",
    noBarriers: "None, open on every side",
    towards: (barrier: string, names: string) => `${barrier} towards ${names}`,
    landmarks: "Notable places",
    noSettlement: "Nobody has built a city here yet.",
    unclaimedHolder: "Free land, known only to nomads",
    culture: "Civilization",
    mainResource: "Main resource",
    development: "Development",
    ownership: "Ownership",
    inProvince: "Province",
    settlements: "Settlements",
    actions: "Actions",
    orders: "Orders",
    ordersNote: "Orders open in a later phase of development.",
    showOnMap: "Show on map",
    openCapital: "Manage the capital",
    openProvince: "Open province record",
    openDiplomacy: "Open diplomacy",
    viewProvince: "View province",
    imperialProvinces: "Provinces held",
    totalSettlements: "Settlements",
    totalPopulation: "Subjects",
    hint: "Select a province, a settlement or a named place on the map to inspect it.",
    level: (level: number) => `Level ${level} of 5`,
  },
  orders: {
    imperial: ["Raise a garrison", "Appoint a governor"],
    independent: ["Send an envoy", "Propose trade", "Offer protection"],
    foreign: ["Send an envoy", "Propose trade", "Place a spy"],
    neutral: ["Send explorers", "Found a settlement", "Claim the land"],
  } satisfies Record<OwnershipStatus, string[]>,
  dispatches: {
    label: "Royal dispatches",
    empty: "No dispatches are waiting. The scribes are resting.",
    dismiss: (title: string) => `Dismiss: ${title}`,
    urgent: "Urgent",
  },
  capital: {
    tabs: { city: "The city", build: "Construction", growth: "Development" },
    sections: "Capital sections",
    population: "Population",
    housing: (count: string) => `Room for ${count}`,
    level: "Development level",
    levelOf: (level: number, name: string) => `Level ${level}, ${name}`,
    slots: "Construction slots",
    freeSlots: (free: number, open: number) => `${free} free of ${open}`,
    lockedSlots: (count: number) => `${count} more to unlock`,
    crews: "Building crews",
    freeCrews: (free: number, total: number) => `${free} free of ${total}`,
    prosperity: "Prosperity",
    stability: "Stability",
    security: "Security",
    administration: "Administration",
    culture: "Culture",
    connectivity: "Connectivity",
    readiness: "Military readiness",
    waterEfficiency: "Water efficiency",
    satisfaction: "Satisfaction",
    condition: "State of the city",
    production: "Balance per week",
    buildings: "Buildings",
    emptySlot: "Free slot",
    chooseBuilding: "Choose a building",
    lockedSlot: "Locked slot",
    unlocksAt: (level: number) => `Opens at capital level ${level}`,
    works: "Works in progress",
    noWorks: "No works in progress. Your crews are waiting for orders.",
    weeksLeft: (weeks: number) => (weeks === 1 ? "Done next week" : `${weeks} weeks left`),
    duration: (weeks: number) => (weeks === 1 ? "1 week" : `${weeks} weeks`),
    cost: "Cost",
    free: "None",
    buildingLevel: (level: number, max: number) => `Level ${level} of ${max}`,
    build: "Build",
    buildNamed: (name: string) => `Build: ${name}`,
    upgrade: (level: number) => `Upgrade to level ${level}`,
    upgradeNamed: (name: string, level: number) => `Upgrade ${name} to level ${level}`,
    perLevel: (max: number) => `Each level, up to ${max}`,
    upkeep: (amount: string) => `Upkeep ${amount} ${currency} per week`,
    waterUse: (amount: string) => `Uses ${amount} water per week`,
    owned: (count: number) => `${count} in the city`,
    unique: "One per city",
    category: "Category",
    allCategories: "All",
    growth: "Growth of the capital",
    reached: "Reached",
    current: "Current level",
    expand: (level: number) => `Develop to level ${level}`,
    requires: "Requires",
    opensSlots: (count: number) => `${count} construction slots`,
    houses: (count: string) => `Homes for ${count}`,
    topLevel: `${CAPITAL_NAME} has reached its highest level.`,
    monument: "Royal monument",
    progress: "Progress",
    seasonsLeft: (count: number) => `${count} seasons to completion`,
    illustration: `Illustration of ${CAPITAL_NAME} with the buildings it has today`,
  },
  refusals: {
    notControlled: `You can only build in ${CAPITAL_NAME}.`,
    duplicate: "The city already has one.",
    maxLevel: "Highest level reached",
    busy: "Works are already in progress here.",
    slots: "No free slot. Develop the capital to open more.",
    crews: "Every crew is busy. Wait for one to finish.",
    missing: (list: string) => `You still need ${list}.`,
  },
  requirements: {
    capitalLevel: (level: number) => `Capital level ${level}`,
    building: (name: string, level: number) => `${name}, level ${level}`,
    buildingCount: (count: number) => `${count} completed buildings`,
  },
  notices: {
    label: "Messages",
    dismiss: "Dismiss message",
    started: (name: string, duration: string) => `Construction of the ${name} has begun. It takes ${duration}.`,
    upgrading: (name: string, level: number, duration: string) => `Upgrade of the ${name} to level ${level} has begun. It takes ${duration}.`,
    expanding: (duration: string) => `${CAPITAL_NAME} starts to grow. It takes ${duration}.`,
    built: (name: string) => `The ${name} is complete. Its effects now apply.`,
    upgraded: (name: string, level: number) => `The ${name} is now level ${level}.`,
    expanded: (level: number, slots: number) => `${CAPITAL_NAME} reached level ${level}. ${slots} slots are now open.`,
    refused: (name: string, reason: string) => `${name}: ${reason}`,
    migrated: (seed: string) =>
      `Your world ${seed} kept its land. Its realms were redrawn for the new beginning: ${CAPITAL_NAME} is now your only province.`,
    economy: `Your game now has a full economy. ${CAPITAL_NAME}, its buildings and your stores are as you left them. Time only moves when you end a week.`,
    week: (weeks: number, balance: string, people: string) =>
      `${weeks === 1 ? "The week is over" : `${weeks} weeks have passed`}: ${balance} ${currency}, ${people} people.`,
    objective: (title: string, reward: string) => `Goal reached: ${title}. You receive ${reward}.`,
    bought: (quantity: string, name: string, total: string) => `You bought ${quantity} ${name} for ${total} ${currency}.`,
    sold: (quantity: string, name: string, total: string) => `You sold ${quantity} ${name} for ${total} ${currency}.`,
    decreed: (name: string, duration: string) => `${name} is in force for ${duration}.`,
    answered: (title: string, effects: string) => `${title}: ${effects}.`,
    notSaved: "This browser refused to save your progress.",
  },
  provinces: {
    name: "Province",
    filter: "Show",
    all: "All",
    water: "Water",
    population: "Population",
    resource: "Resource",
    development: "Development",
    allegiance: "Allegiance",
    back: "All provinces",
    distance: "Distance from the capital",
    borders: (count: number) => (count === 1 ? "Shares a border" : `${count} borders away`),
    home: "The capital itself",
    neighbors: "Neighbouring provinces",
    future: "Province development",
    futureText: "Farms, garrisons and roads outside the capital will open once the empire can expand.",
    map: (name: string) => `Map of ${name} and its surroundings`,
  },
  economy: economyTexts,
  dynasty: {
    generations: ["Previous generation", "Reigning generation", "Heirs"],
    succession: "Line of succession",
    born: (year: number) => `Born ${year}`,
    lived: (from: number, to: number) => `${from} to ${to}`,
  },
  military: {
    strength: "Strength",
    morale: "Morale",
    commander: "Commander",
    stationed: "Stationed at",
    orders: "Standing orders",
    total: "Soldiers under arms",
  },
  diplomacy: {
    opinion: "Opinion of the empire",
    treaties: "Treaties",
    noTreaties: "No treaty signed",
  },
  chronicle: { filter: "Show", all: "All records" },
};

export type Messages = typeof en;
