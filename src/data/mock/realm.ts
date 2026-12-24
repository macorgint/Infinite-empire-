import type {
  Army,
  CalendarDate,
  ChronicleEntry,
  Dispatch,
  District,
  ForeignPower,
  Monument,
  DynastyMember,
  Power,
  Province,
  ResourceStock,
  Settlement,
  World,
} from "@/core/types";
import type { WorldIndex } from "@/core/world";
import { t } from "@/i18n";
import { powerName, powerRuler } from "@/i18n/worldNames";
import { createDynasty } from "./dynasty";

export const TODAY: CalendarDate = { year: 312, season: "Season of Storms" };

export const RESOURCES: readonly ResourceStock[] = [
  { id: "gold", quantity: 12_480, capacity: 20_000, income: 1_840, expenses: 1_420 },
  { id: "food", quantity: 38_200, capacity: 45_000, income: 6_300, expenses: 5_150 },
  { id: "stone", quantity: 7_650, capacity: 18_000, income: 920, expenses: 1_180 },
  { id: "influence", quantity: 1_240, capacity: 2_000, income: 96, expenses: 60 },
  { id: "crystals", quantity: 318, capacity: 1_000, income: 24, expenses: 9 },
];

export const DISTRICTS: readonly District[] = [
  { id: "palace", name: "Sun Palace", purpose: "Court, audiences and the royal archive", level: 5 },
  { id: "temple", name: "Temple Terrace", purpose: "Rites of the deep wells and the reigning star", level: 4 },
  { id: "cisterns", name: "Great Cisterns", purpose: "Water and grain for three dry seasons", level: 4 },
  { id: "market", name: "Lantern Market", purpose: "Caravan trade, coin changers and guilds", level: 3 },
  { id: "docks", name: "Skiff Docks", purpose: "Sand skiffs, hull wrights and customs", level: 3 },
  { id: "barracks", name: "Lion Barracks", purpose: "Home of the Sun Guard", level: 2 },
];

export const MONUMENT: Monument = {
  name: "Colossus of the Two Horizons",
  description: "A gate of pale stone aligned with the first sunrise after the storms.",
  progress: 64,
  seasonsLeft: 5,
};

/** Données d'exemple qui citent des lieux : elles sont écrites pour chaque monde généré. */
export interface Realm {
  dispatches: readonly Dispatch[];
  armies: readonly Army[];
  foreignPowers: readonly ForeignPower[];
  chronicle: readonly ChronicleEntry[];
  dynasty: readonly DynastyMember[];
}

interface Cast {
  capital: Settlement;
  /** Villes impériales qui jouent un rôle dans les textes. */
  fort: Settlement;
  market: Settlement;
  quarry: Settlement;
  farmland: Province;
  mineland: Province;
  vassal: Power | undefined;
  enemy: Power | undefined;
  friend: Power | undefined;
}

export function createRealm(world: World, index: WorldIndex): Realm {
  const cast = chooseCast(world, index);
  return {
    dispatches: createDispatches(cast),
    armies: createArmies(cast),
    foreignPowers: world.powers.filter(({ kind }) => kind !== "empire").map(createForeignPower),
    chronicle: createChronicle(cast),
    dynasty: createDynasty({
      vassal: cast.vassal?.name ?? cast.capital.name,
      vassalRuler: cast.vassal ? powerRuler(cast.vassal) : "the old court",
      governed: cast.mineland.name,
    }),
  };
}

/** Trouve dans le monde les lieux qui conviennent à chaque texte. */
function chooseCast(world: World, index: WorldIndex): Cast {
  const { capital } = index;
  const provinces = world.provinces.filter(({ ownership }) => ownership.status === "imperial");
  const towns = provinces.flatMap(({ id }) => index.settlementsOf(id)).filter(({ id }) => id !== capital.id);
  const town = (type: Settlement["type"], fallback: number) =>
    towns.find((settlement) => settlement.type === type) ?? towns[fallback % Math.max(1, towns.length)] ?? capital;
  const highest = (score: (province: Province) => number) =>
    provinces.reduce((best, province) => (score(province) > score(best) ? province : best));
  const remoteness = (power: Power) => {
    const seat = index.settlement(power.capitalId)?.position ?? capital.position;
    return Math.hypot(seat.x - capital.position.x, seat.y - capital.position.y);
  };
  const nearest = (kind: Power["kind"]) =>
    world.powers.filter((power) => power.kind === kind).sort((a, b) => remoteness(a) - remoteness(b))[0];

  return {
    capital,
    fort: town("fortress", 0),
    market: town("town", 1),
    quarry: town("mine", 2),
    farmland: highest(({ fertility }) => fertility),
    mineland: highest(({ minerals }) => minerals[0]?.richness ?? 0),
    vassal: nearest("vassal"),
    enemy: nearest("hostile"),
    friend: nearest("kingdom"),
  };
}

const nameOf = (power: Power | undefined) => power?.name ?? "outland";

function createDispatches({ fort, market, farmland, mineland, vassal, enemy }: Cast): readonly Dispatch[] {
  const mineral = mineland.minerals[0];
  return [
    {
      id: "riders",
      category: "war",
      title: "Riders at the border wells",
      body: `${fort.name} reports ${nameOf(enemy)} scouts two days from its walls.`,
      urgent: true,
      target: { kind: "selection", selection: { kind: "settlement", id: fort.id } },
    },
    {
      id: "wells",
      category: "omen",
      title: "The deep wells run high",
      body: `Water readers in ${farmland.name} expect a rich harvest.`,
      target: { kind: "selection", selection: { kind: "province", id: farmland.id } },
    },
    {
      id: "tribute",
      category: "court",
      title: `${vassal?.name ?? "A vassal"} delays its tribute`,
      body: `${vassal ? powerRuler(vassal) : "The envoy"} asks for one more season and sends salt instead.`,
      target: { kind: "view", view: "diplomacy" },
    },
    {
      id: "vein",
      category: "works",
      title: `New vein in ${mineland.name}`,
      body: mineral
        ? `Surveyors found more ${t.minerals[mineral.id].toLowerCase()} than the old charts promised.`
        : "Surveyors ask for another season to search the rock.",
      target: { kind: "selection", selection: { kind: "province", id: mineland.id } },
    },
    {
      id: "merchants",
      category: "trade",
      title: `Foreign skiffs at ${market.name}`,
      body: "Eleven merchant crews wait for permission to trade.",
      target: { kind: "selection", selection: { kind: "settlement", id: market.id } },
    },
  ];
}

function createArmies({ capital, fort, market, quarry, enemy }: Cast): readonly Army[] {
  return [
    {
      id: "sunguard",
      name: "Sun Guard",
      commander: "General Ansaret",
      strength: 4_800,
      maxStrength: 5_000,
      morale: 88,
      stationedAt: capital.id,
      orders: "Protecting the capital",
    },
    {
      id: "frontierhost",
      name: "Frontier Host",
      commander: "Marshal Dehuti Kor",
      strength: 6_150,
      maxStrength: 8_000,
      morale: 67,
      stationedAt: fort.id,
      orders: `Watching for ${nameOf(enemy)} raiders`,
    },
    {
      id: "skifffleet",
      name: "Skiff Fleet",
      commander: "Admiral Nessa Oru",
      strength: 2_300,
      maxStrength: 2_500,
      morale: 79,
      stationedAt: market.id,
      orders: "Escorting the caravans",
    },
    {
      id: "stonewardens",
      name: "Stone Wardens",
      commander: "Captain Rhudaan",
      strength: 1_450,
      maxStrength: 3_000,
      morale: 54,
      stationedAt: quarry.id,
      orders: "Recruiting among the miners",
    },
  ];
}

type Attitude = Pick<ForeignPower, "stance" | "opinion" | "treaties" | "note">;

const ATTITUDES: Record<Power["kind"], readonly Attitude[]> = {
  empire: [],
  vassal: [
    { stance: "vassal", opinion: 22, treaties: ["Vassal oath", "Water rights"], note: "Tribute is one season late. Its engineers remain useful." },
  ],
  kingdom: [
    { stance: "friendly", opinion: 46, treaties: ["Trade pact", "Safe passage"], note: "Buys grain and crystals from imperial caravans." },
    { stance: "neutral", opinion: 4, treaties: [], note: "Answers letters politely and promises nothing." },
    { stance: "neutral", opinion: -12, treaties: ["Safe passage"], note: "Worries about the reach of the Sun Throne." },
  ],
  hostile: [
    { stance: "hostile", opinion: -58, treaties: ["Truce until year 314"], note: "Claims wells that the empire has guarded for a century." },
    { stance: "hostile", opinion: -41, treaties: [], note: "Few envoys have come back with an answer." },
  ],
};

function createForeignPower(power: Power): ForeignPower {
  const attitudes = ATTITUDES[power.kind];
  return {
    id: power.id,
    name: powerName(power),
    ruler: powerRuler(power),
    ...attitudes[power.titleIndex % attitudes.length]!,
  };
}

function createChronicle({ mineland, enemy, friend }: Cast): readonly ChronicleEntry[] {
  return [
    {
      id: "c1",
      date: { year: 312, season: "Season of Storms" },
      category: "omen",
      title: "The veil draws near",
      text: "Storms at the edge of the world were seen from the palace roof, eleven days before the feast.",
    },
    {
      id: "c2",
      date: { year: 310, season: "Season of Harvest" },
      category: "war",
      title: "Truce of the Red Dunes",
      text: `After a summer of raids, Tahenra III and ${enemy ? powerRuler(enemy) : "the outland chiefs"} agreed to four years of peace.`,
    },
    {
      id: "c3",
      date: { year: 308, season: "Season of Sowing" },
      category: "works",
      title: "First stone of the Colossus",
      text: `Crews from ${mineland.name} brought the foundation block across the desert in forty days.`,
    },
    {
      id: "c4",
      date: { year: 305, season: "Season of Storms" },
      category: "court",
      title: "Birth of the heir",
      text: "Princess Iseret was presented to the first sun at dawn, as custom demands.",
    },
    {
      id: "c5",
      date: { year: 303, season: "Season of Harvest" },
      category: "trade",
      title: `Trade pact with ${friend?.name ?? "the free caravans"}`,
      text: "Foreign markets opened to imperial grain for the first time in a generation.",
    },
    {
      id: "c6",
      date: { year: 301, season: "Season of Sowing" },
      category: "court",
      title: "Coronation of Tahenra III",
      text: "At twenty-three she took the Sun Throne, three days after the death of Emperor Rahotep Sen.",
    },
  ];
}
