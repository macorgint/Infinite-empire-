import type {
  DispatchCategory,
  ForeignPower,
  OwnershipStatus,
  ProvinceType,
  ResourceId,
  RulerStatId,
  SettlementType,
  ViewId,
} from "@/core/types";

const resources: Record<ResourceId, { name: string; description: string }> = {
  gold: { name: "Gold", description: "Pays armies, officials and royal works." },
  food: { name: "Food", description: "Feeds the people and the armies between harvests." },
  stone: { name: "Stone", description: "Cut in the mountains for walls, temples and monuments." },
  influence: { name: "Influence", description: "The weight of the throne at court and abroad." },
  crystals: { name: "Crystals", description: "Rare turquoise crystals prized by priests and envoys." },
};

const views: Record<ViewId, { label: string; title: string; subtitle: string }> = {
  map: { label: "World Map", title: "World Map", subtitle: "The lands of Nephar" },
  capital: { label: "Capital", title: "Nepharis", subtitle: "Seat of the Sun Throne" },
  provinces: { label: "Provinces", title: "Provinces", subtitle: "Lands known to the crown" },
  economy: { label: "Economy", title: "Royal Treasury", subtitle: "Stores and accounts for this season" },
  dynasty: { label: "Dynasty", title: "House Akhemar", subtitle: "The bloodline of the Sun Throne" },
  military: { label: "Military", title: "Armies of Nephar", subtitle: "Hosts, commanders and garrisons" },
  diplomacy: { label: "Diplomacy", title: "Foreign Courts", subtitle: "Oaths, rivals and trading partners" },
  chronicle: { label: "Imperial Chronicle", title: "Imperial Chronicle", subtitle: "What the scribes chose to keep" },
};

const provinceTypes: Record<ProvinceType, string> = {
  heartland: "Royal heartland",
  delta: "River delta",
  valley: "Fertile valley",
  mountains: "Mountain march",
  desert: "Desert frontier",
  coast: "Coastal land",
};

const settlementTypes: Record<SettlementType, string> = {
  capital: "Imperial capital",
  city: "City",
  town: "Town",
  port: "Port",
  fortress: "Fortress",
  mine: "Quarry town",
  oasis: "Oasis",
};

const ownership: Record<OwnershipStatus, string> = {
  imperial: "Imperial",
  vassal: "Vassal",
  rival: "Rival",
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
  vassal: "Vassal",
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
  provinceTypes,
  settlementTypes,
  ownership,
  stats,
  categories,
  stances,
  resourceBar: {
    label: "Imperial resources",
    perSeason: "per season",
    stored: "Stored",
    income: "Income",
    expenses: "Expenses",
    of: "of",
  },
  nav: { label: "Game sections" },
  date: (year: number) => `Year ${year}`,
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
  },
  info: {
    label: "Information",
    close: "Close panel",
    throne: "The throne",
    realm: "The realm",
    province: "Province",
    settlement: "Settlement",
    type: "Type",
    population: "Population",
    mainResource: "Main resource",
    development: "Development",
    ownership: "Ownership",
    inProvince: "Province",
    settlements: "Settlements",
    actions: "Actions",
    orders: "Orders",
    ordersNote: "Orders open in a later phase of development.",
    showOnMap: "Show on map",
    openCapital: "Enter the capital",
    openDiplomacy: "Open diplomacy",
    viewProvince: "View province",
    imperialProvinces: "Imperial provinces",
    vassalProvinces: "Vassal lands",
    totalSettlements: "Settlements",
    totalPopulation: "Subjects",
    hint: "Select a province or a settlement on the map to inspect it.",
    level: (level: number) => `Level ${level} of 5`,
  },
  orders: {
    imperial: ["Fund public works", "Raise a garrison", "Adjust taxes"],
    vassal: ["Demand tribute", "Send an envoy", "Offer protection"],
    rival: ["Send an envoy", "Place a spy", "Prepare a campaign"],
  } satisfies Record<OwnershipStatus, string[]>,
  dispatches: {
    label: "Royal dispatches",
    empty: "No dispatches are waiting. The scribes are resting.",
    dismiss: (title: string) => `Dismiss: ${title}`,
    urgent: "Urgent",
  },
  capital: {
    districts: "Districts",
    monument: "Royal monument",
    progress: "Progress",
    seasonsLeft: (count: number) => `${count} seasons to completion`,
    illustration: "Placeholder illustration of Nepharis beside the river",
  },
  provinces: {
    name: "Province",
    type: "Type",
    population: "Population",
    resource: "Resource",
    development: "Development",
    allegiance: "Allegiance",
  },
  economy: {
    resource: "Resource",
    stored: "Stored",
    income: "Income",
    expenses: "Expenses",
    balance: "Balance",
    sources: "Main producers",
  },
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
