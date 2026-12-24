import type {
  Army,
  CalendarDate,
  ChronicleEntry,
  Dispatch,
  District,
  ForeignPower,
  Monument,
  ResourceStock,
} from "@/core/types";

export const TODAY: CalendarDate = { year: 312, season: "Season of Flood" };

export const RESOURCES: readonly ResourceStock[] = [
  { id: "gold", quantity: 12_480, capacity: 20_000, income: 1_840, expenses: 1_420 },
  { id: "food", quantity: 38_200, capacity: 45_000, income: 6_300, expenses: 5_150 },
  { id: "stone", quantity: 7_650, capacity: 18_000, income: 920, expenses: 1_180 },
  { id: "influence", quantity: 1_240, capacity: 2_000, income: 96, expenses: 60 },
  { id: "crystals", quantity: 318, capacity: 1_000, income: 24, expenses: 9 },
];

export const DISPATCHES: readonly Dispatch[] = [
  {
    id: "riders",
    category: "war",
    title: "Riders at the border wells",
    body: "Fort Harakh reports Tarkuun scouts two days east of the walls.",
    urgent: true,
    target: { kind: "selection", selection: { kind: "settlement", id: "harakh" } },
  },
  {
    id: "flood",
    category: "omen",
    title: "The Sehra rises early",
    body: "Priests in the delta read the flood gauge and expect a rich harvest.",
    target: { kind: "selection", selection: { kind: "province", id: "sethara" } },
  },
  {
    id: "tribute",
    category: "court",
    title: "Iskhar delays its tribute",
    body: "Prince Oduren asks for one more season and sends pearls instead.",
    target: { kind: "view", view: "diplomacy" },
  },
  {
    id: "quarry",
    category: "works",
    title: "New vein at Duun-Ka",
    body: "Quarry masters found clean white stone below the third terrace.",
    target: { kind: "selection", selection: { kind: "settlement", id: "duunka" } },
  },
  {
    id: "merchants",
    category: "trade",
    title: "Foreign sails at Qasmet",
    body: "Eleven merchant ships wait for permission to trade upriver.",
    target: { kind: "selection", selection: { kind: "settlement", id: "qasmet" } },
  },
];

export const DISTRICTS: readonly District[] = [
  { id: "palace", name: "Sun Palace", purpose: "Court, audiences and the royal archive", level: 5 },
  { id: "temple", name: "Temple Terrace", purpose: "Rites of the river and the reigning star", level: 4 },
  { id: "granary", name: "Great Granaries", purpose: "Grain reserves for three lean seasons", level: 4 },
  { id: "market", name: "Lantern Market", purpose: "Caravan trade, coin changers and guilds", level: 3 },
  { id: "harbour", name: "River Harbour", purpose: "Barges, shipwrights and customs", level: 3 },
  { id: "barracks", name: "Lion Barracks", purpose: "Home of the Sun Guard", level: 2 },
];

export const MONUMENT: Monument = {
  name: "Colossus of the Two Horizons",
  description: "A gate of pale stone aligned with the first sunrise of the Flood.",
  progress: 64,
  seasonsLeft: 5,
};

export const ARMIES: readonly Army[] = [
  {
    id: "sunguard",
    name: "Sun Guard",
    commander: "General Ansaret",
    strength: 4_800,
    maxStrength: 5_000,
    morale: 88,
    stationedAt: "nepharis",
    orders: "Protecting the capital",
  },
  {
    id: "easternhost",
    name: "Eastern Host",
    commander: "Marshal Dehuti Kor",
    strength: 6_150,
    maxStrength: 8_000,
    morale: 67,
    stationedAt: "harakh",
    orders: "Watching the Tarkuun border",
  },
  {
    id: "riverfleet",
    name: "River Fleet",
    commander: "Admiral Nessa of Meruwat",
    strength: 2_300,
    maxStrength: 2_500,
    morale: 79,
    stationedAt: "meruwat",
    orders: "Escorting the grain barges",
  },
  {
    id: "stonewardens",
    name: "Stone Wardens",
    commander: "Captain Rhudaan",
    strength: 1_450,
    maxStrength: 3_000,
    morale: 54,
    stationedAt: "duunka",
    orders: "Recruiting in the western range",
  },
];

export const FOREIGN_POWERS: readonly ForeignPower[] = [
  {
    id: "iskhar",
    name: "Principality of Iskhar",
    ruler: "Prince Oduren",
    stance: "vassal",
    opinion: 22,
    treaties: ["Vassal oath", "Harbour rights"],
    note: "Tribute is one season late. The prince's fleet remains useful.",
  },
  {
    id: "tarkuun",
    name: "Kingdom of Tarkuun",
    ruler: "King Vashtar",
    stance: "hostile",
    opinion: -58,
    treaties: ["Truce until year 314"],
    note: "Claims the caravan wells of the Sekhet Sands.",
  },
  {
    id: "velmar",
    name: "Free Ports of Velmar",
    ruler: "Council of Nine Captains",
    stance: "friendly",
    opinion: 46,
    treaties: ["Trade pact", "Safe passage"],
    note: "Buys grain and crystals through Qasmet.",
  },
  {
    id: "ossari",
    name: "Ossari Clans",
    ruler: "Speaker Ilmeh",
    stance: "neutral",
    opinion: 4,
    treaties: [],
    note: "Nomads of the deep south. Few envoys have come back with an answer.",
  },
];

export const CHRONICLE: readonly ChronicleEntry[] = [
  {
    id: "c1",
    date: { year: 312, season: "Season of Flood" },
    category: "omen",
    title: "An early flood",
    text: "The Sehra passed the ninth mark of the gauge eleven days before the feast.",
  },
  {
    id: "c2",
    date: { year: 310, season: "Season of Harvest" },
    category: "war",
    title: "Truce of the Red Dunes",
    text: "After a summer of raids, Tahenra III and King Vashtar agreed to four years of peace.",
  },
  {
    id: "c3",
    date: { year: 308, season: "Season of Sowing" },
    category: "works",
    title: "First stone of the Colossus",
    text: "Quarry crews from Khar-Duun hauled the foundation block across the valley in forty days.",
  },
  {
    id: "c4",
    date: { year: 305, season: "Season of Flood" },
    category: "court",
    title: "Birth of the heir",
    text: "Princess Iseret was presented to the river at dawn, as custom demands.",
  },
  {
    id: "c5",
    date: { year: 303, season: "Season of Harvest" },
    category: "trade",
    title: "Velmar trade pact",
    text: "The Council of Nine Captains opened its ports to Nepharian grain.",
  },
  {
    id: "c6",
    date: { year: 301, season: "Season of Sowing" },
    category: "court",
    title: "Coronation of Tahenra III",
    text: "At twenty-three she took the Sun Throne, three days after the death of Emperor Rahotep Sen.",
  },
];
