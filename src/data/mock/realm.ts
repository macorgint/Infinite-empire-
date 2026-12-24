import type {
  Army,
  Dispatch,
  ForeignPower,
  Power,
  Province,
  Settlement,
  World,
} from "@/core/types";
import { hopsFrom } from "@/core/territory";
import type { WorldIndex } from "@/core/world";
import { t } from "@/i18n";
import { powerName, powerRuler } from "@/i18n/worldNames";

/** Données d'exemple qui citent des lieux : elles sont écrites pour chaque monde généré. */
export interface Realm {
  dispatches: readonly Dispatch[];
  armies: readonly Army[];
  foreignPowers: readonly ForeignPower[];
}

interface Cast {
  capital: Settlement;
  /** Ville libre la plus proche, qui prévient des dangers. */
  outpost: Settlement;
  /** Terres neutres proches de la capitale, promises à l'expansion. */
  farmland: Province;
  mineland: Province;
  ally: Power | undefined;
  enemy: Power | undefined;
}

export function createRealm(world: World, index: WorldIndex): Realm {
  const cast = chooseCast(world, index);
  return {
    dispatches: createDispatches(cast),
    armies: createArmies(cast),
    foreignPowers: world.powers.filter(({ kind }) => kind !== "empire").map(createForeignPower),
  };
}

/** Trouve dans le monde les lieux qui conviennent à chaque texte. */
function chooseCast(world: World, index: WorldIndex): Cast {
  const { capital } = index;
  const home = index.province(capital.provinceId)!;
  const hops = hopsFrom(world, home.id);
  const near = world.provinces.filter(({ id, ownership }) => ownership.status === "neutral" && hops.get(id)! <= 2);
  const highest = (score: (province: Province) => number) =>
    near.reduce((best, province) => (best === home || score(province) > score(best) ? province : best), home);
  const remoteness = (power: Power) => {
    const seat = index.settlement(power.capitalId)?.position ?? capital.position;
    return Math.hypot(seat.x - capital.position.x, seat.y - capital.position.y);
  };
  const nearest = (kind: Power["kind"]) =>
    world.powers.filter((power) => power.kind === kind).sort((a, b) => remoteness(a) - remoteness(b))[0];
  const ally = nearest("local");

  return {
    capital,
    outpost: (ally && index.settlement(ally.capitalId)) ?? capital,
    farmland: highest(({ fertility }) => fertility),
    mineland: highest(({ minerals }) => minerals[0]?.richness ?? 0),
    ally,
    enemy: nearest("hostile"),
  };
}

const nameOf = (power: Power | undefined) => power?.name ?? "outland";

function createDispatches({ capital, outpost, farmland, mineland, ally, enemy }: Cast): readonly Dispatch[] {
  const mineral = mineland.minerals[0];
  return [
    {
      id: "works",
      category: "works",
      title: "The crews await orders",
      body: `Masons and surveyors wait in ${capital.name} for the crown to choose their next work.`,
      urgent: true,
      target: { kind: "view", view: "capital" },
    },
    {
      id: "riders",
      category: "war",
      title: "Riders beyond the wells",
      body: `Traders from ${outpost.name} saw ${nameOf(enemy)} scouts far from their own lands.`,
      target: { kind: "selection", selection: { kind: "settlement", id: outpost.id } },
    },
    {
      id: "wells",
      category: "omen",
      title: "Green land without a master",
      body: `Water readers call ${farmland.name} the best free soil near the capital.`,
      target: { kind: "selection", selection: { kind: "province", id: farmland.id } },
    },
    {
      id: "envoy",
      category: "court",
      title: `An envoy from ${ally?.name ?? "the free cities"}`,
      body: `${ally ? powerRuler(ally) : "The envoy"} asks whether the throne wants neighbours or subjects.`,
      target: { kind: "view", view: "diplomacy" },
    },
    {
      id: "vein",
      category: "trade",
      title: `Rumours of wealth in ${mineland.name}`,
      body: mineral
        ? `Caravans speak of ${t.minerals[mineral.id].toLowerCase()} that nobody has claimed.`
        : "Surveyors ask for another season to search the rock.",
      target: { kind: "selection", selection: { kind: "province", id: mineland.id } },
    },
  ];
}

function createArmies({ capital, enemy }: Cast): readonly Army[] {
  return [
    {
      id: "sunguard",
      name: "Sun Guard",
      commander: "General Ansaret",
      strength: 640,
      maxStrength: 800,
      morale: 88,
      stationedAt: capital.id,
      orders: "Protecting the capital",
    },
    {
      id: "skiffpatrol",
      name: "Skiff Patrol",
      commander: "Captain Nessa Oru",
      strength: 210,
      maxStrength: 400,
      morale: 74,
      stationedAt: capital.id,
      orders: `Watching the trails for ${nameOf(enemy)} riders`,
    },
  ];
}

type Attitude = Pick<ForeignPower, "stance" | "opinion" | "treaties" | "note">;

const ATTITUDES: Record<Power["kind"], readonly Attitude[]> = {
  empire: [],
  local: [
    { stance: "friendly", opinion: 28, treaties: ["Water rights"], note: "Trades with the capital and values its own council." },
    { stance: "neutral", opinion: 8, treaties: [], note: "Welcomes caravans and turns away tax collectors." },
    { stance: "neutral", opinion: -6, treaties: ["Safe passage"], note: "Remembers being promised protection once before." },
  ],
  kingdom: [
    { stance: "friendly", opinion: 46, treaties: ["Trade pact", "Safe passage"], note: "Buys grain and crystals from imperial caravans." },
    { stance: "neutral", opinion: 4, treaties: [], note: "Answers letters politely and promises nothing." },
    { stance: "neutral", opinion: -12, treaties: ["Safe passage"], note: "Worries about the reach of the Sun Throne." },
  ],
  hostile: [
    { stance: "hostile", opinion: -58, treaties: ["Truce until year 314"], note: "Calls every well in the desert its own, whoever dug it." },
    { stance: "hostile", opinion: -41, treaties: [], note: "Few envoys have come back with an answer." },
  ],
};

function createForeignPower(power: Power): ForeignPower {
  const attitudes = ATTITUDES[power.kind];
  return {
    id: power.id,
    culture: power.culture,
    name: powerName(power),
    ruler: powerRuler(power),
    ...attitudes[power.titleIndex % attitudes.length]!,
  };
}
