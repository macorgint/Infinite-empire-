import type { Army, Campaign, Character, Faction, FactionId, Kingdom, Land, Realm, World } from "@/core/types";
import { createWorldIndex } from "@/core/world/worldIndex";
import { CULTURE_LEANING, GOVERNMENTS_BY_KIND } from "./governments";
import { manpowerCap } from "./lands";
import { createOfficer, createSovereign, temperamentFor, tongueOf } from "./people";
import { startingTechs } from "./learning";
import { landsOf, realmRandom } from "./query";
import { NO_COUNCIL } from "@/core/council/state";
import { NameSmith } from "@/core/world/names";
import { HOUSE_NAME } from "@/core/dynasty/state";

export const NO_WEARINESS = { losses: 0, duration: 0, occupation: 0, cost: 0, failures: 0 } as const;

const FACTION_START: Readonly<Record<FactionId, { influence: number; satisfaction: number }>> = {
  nobility: { influence: 55, satisfaction: 52 },
  priesthood: { influence: 40, satisfaction: 55 },
  army: { influence: 30, satisfaction: 50 },
  merchants: { influence: 35, satisfaction: 52 },
  people: { influence: 50, satisfaction: 55 },
};
export const FACTION_IDS = Object.keys(FACTION_START) as FactionId[];

/** Provinces voisines qu'une route de caravanes relie déjà. */
function roadLinks(world: World): ReadonlySet<string> {
  const index = createWorldIndex(world);
  const links = new Set<string>();
  for (const road of world.roads) {
    let last: string | null = null;
    for (const { x, y } of road) {
      const id = index.provinceAt(x, y)?.id ?? null;
      if (id && last && id !== last) links.add(`${last}|${id}`).add(`${id}|${last}`);
      if (id) last = id;
    }
  }
  return links;
}

function createLands(world: World): Record<string, Land> {
  const { capital, power, settlement } = createWorldIndex(world);
  const roads = roadLinks(world);
  const seats = new Map(world.powers.map(({ id, capitalId }) => [settlement(capitalId)!.provinceId, id]));
  return Object.fromEntries(
    world.provinces.map((province) => {
      const { id, name, terrain, fertility, water, strategicValue, strategicTraits, mainResource, populationCapacity, development, ownership, neighbors } = province;
      const owner = ownership.powerId;
      const isSeat = seats.has(id);
      const isMemses = id === capital.provinceId;
      const kind = power(owner)?.kind;
      const fort = Math.min(5, (isSeat ? (kind === "local" ? 1 : 2) : owner && development >= 2 ? 1 : 0) + (strategicTraits.includes("naturalFortress") ? 1 : 0));
      const land: Land = {
        id, name, terrain, fertility, water: water.availability, strategicValue, traits: strategicTraits, mainResource, capacity: populationCapacity,
        links: neighbors.map((neighbor) => ({ id: neighbor.id, barrier: neighbor.barrier, road: roads.has(`${id}|${neighbor.id}`) })),
        ownerId: owner, occupierId: null, culture: power(owner)?.culture ?? null,
        population: isMemses ? Math.max(0, province.population - capital.population) : province.population,
        development, infrastructure: owner ? 20 + development * 12 : 5, stability: owner ? 68 : 50, integration: owner ? 100 : 0, damage: 0,
        fort, garrison: owner ? 80 + development * 90 + fort * 90 + (isSeat ? 260 : 0) : Math.round(50 + Math.sqrt(province.population) * 2),
        approach: "administration", policy: "balanced", governorId: null, claims: [], formerOwnerId: null, takenWeek: null, work: null, unrestSince: null, revoltSince: null,
      };
      return [id, land];
    }),
  );
}

export const createFactions = (): Record<FactionId, Faction> =>
  Object.fromEntries(FACTION_IDS.map((id) => [id, { ...FACTION_START[id], marks: [], demand: null, warnedSince: null, crisisSince: null, history: [] }])) as unknown as Record<FactionId, Faction>;

/** Première garde de Memphis, prête dès le premier jour. */
export const STARTING_GUARD = { infantry: 300 } as const;

/**
 * Donne vie aux puissances du monde : mêmes noms, mêmes terres et mêmes capitales que sur la carte.
 * `week` n'est pas zéro quand une ancienne partie reçoit ses royaumes.
 */
export function createRealm(world: World, campaign: Omit<Campaign, "realm">, week: number): Realm {
  const { settlement } = createWorldIndex(world);
  const player = world.powers.find(({ kind }) => kind === "empire")!;
  let realm: Realm = {
    playerId: player.id, nextId: 1, week, lands: createLands(world), kingdoms: {}, relations: {}, treaties: [], offers: [], armies: {}, recruits: [], sieges: [], battles: [],
    wars: [], missions: [], factions: createFactions(), cooldowns: {}, event: null, eventLog: [], news: [], guide: { seen: [], hidden: false },
    // Personne ne connaît encore personne : ni ambassade, ni route, ni rivalité déclarée.
    contacts: [], embassies: [], rivalries: [], lanes: [], council: NO_COUNCIL,
  };
  const names = world.powers.flatMap(({ name, rulerName }) => [name, rulerName]);
  for (const power of world.powers) {
    const { id, kind, name, rulerName, titleIndex, culture, capitalId } = power;
    const random = realmRandom(world.seed, `kingdom-${id}`);
    const seat = settlement(capitalId)!;
    const common = {
      id, kind, name, titleIndex, culture, capitalId: seat.provinceId, seatId: seat.id, priority: "economy" as const, reignStart: week, reigns: 1, weariness: NO_WEARINESS,
      crisisUntil: null, knownUntil: 0, lastPeace: null, armiesRaised: 1, fallenWeek: null, manpower: 0, stability: 66, techs: [], study: null, decisions: [],
      stocks: { gold: 0, food: 0, water: 0, stone: 0, influence: 0, crystals: 0 },
    };
    if (kind === "empire") {
      const kingdom: Kingdom = { ...common, house: HOUSE_NAME, government: "absoluteMonarchy", ruler: null, heir: null, officers: [], behaviour: "cautious", ambition: "keepPeace" };
      realm = { ...realm, kingdoms: { ...realm.kingdoms, [id]: kingdom } };
      continue;
    }
    const options = GOVERNMENTS_BY_KIND[kind];
    const leaning = CULTURE_LEANING[culture];
    const government = leaning && options.includes(leaning) && random.chance(0.55) ? leaning : random.pick(options);
    // Le souverain garde le nom que la carte lui donnait déjà.
    let ruler: Character;
    [ruler, realm] = createSovereign(realm, random, week, { id, culture, government }, { name: rulerName, age: random.int(28, 56) });
    let heir: Character;
    [heir, realm] = createSovereign(realm, random, week, { id, culture, government }, { age: random.int(12, 26), parent: ruler });
    const officers: Character[] = [];
    for (let count = 0; count < (kind === "local" ? 1 : 2); count++) {
      let officer: Character;
      [officer, realm] = createOfficer(realm, random, week, { id, culture });
      officers.push(officer);
    }
    const temper = temperamentFor(ruler, random);
    const house = new NameSmith(random, names).create(tongueOf(culture));
    names.push(house);
    const wealth = kind === "local" ? 1 : 2;
    const kingdom: Kingdom = {
      ...common, house, government, ruler, heir: random.chance(0.85) ? heir : null, officers, ...temper,
      stocks: { gold: 350 * wealth + random.int(0, 200), food: 500 * wealth, water: 300, stone: 250 * wealth, influence: 40, crystals: 8 },
    };
    const learned = realmRandom(world.seed, `techs-${id}`);
    realm = { ...realm, kingdoms: { ...realm.kingdoms, [id]: { ...kingdom, techs: startingTechs(kingdom, kind === "local" ? 1 : learned.int(2, 3), learned) } } };
  }
  // Prétentions anciennes : quelques empires réclament une terre voisine, et un conflit peut en naître.
  for (const { id } of Object.values(realm.kingdoms)) {
    if (id === player.id) continue;
    const random = realmRandom(world.seed, `claims-${id}`);
    const near = [...new Set(landsOf(realm, id).flatMap(({ links }) => links.map((link) => link.id)))].filter((landId) => {
      const { ownerId, capacity } = realm.lands[landId]!;
      return ownerId !== id && ownerId !== player.id && (ownerId !== null || capacity > 100_000);
    });
    if (near.length > 0 && random.chance(0.6)) {
      const landId = random.pick(near);
      realm = { ...realm, lands: { ...realm.lands, [landId]: { ...realm.lands[landId]!, claims: [...realm.lands[landId]!.claims, id] } } };
    }
  }
  return raiseFirstArmies({ ...campaign, realm }, world.seed);
}

/** Armées du premier jour : à la mesure des hommes de chaque royaume. */
function raiseFirstArmies(campaign: Campaign, seed: string): Realm {
  let { realm } = campaign;
  for (const { id, kind, capitalId, officers } of Object.values(realm.kingdoms)) {
    const cap = manpowerCap({ ...campaign, realm }, id);
    const random = realmRandom(seed, `army-${id}`);
    const strength = kind === "empire" ? 300 : Math.round((cap * random.range(0.28, 0.42)) / 100) * 100;
    const share = (part: number) => Math.round((strength * part) / 100) * 100;
    const troops = kind === "empire" ? STARTING_GUARD : { infantry: Math.max(100, share(0.6)), desertGuard: share(0.2), archers: share(0.2) };
    const army: Army = {
      id: `army-${realm.nextId}`, kingdomId: id, ordinal: 1, commanderId: officers[0]?.id ?? null, landId: capitalId,
      troops: Object.fromEntries(Object.entries(troops).filter(([, men]) => men > 0)),
      morale: 65, supply: 100, experience: 10, route: [], progress: 0, rallyUntil: 0, order: null, name: null, approach: "balanced",
    };
    realm = { ...realm, nextId: realm.nextId + 1, armies: { ...realm.armies, [army.id]: army }, kingdoms: { ...realm.kingdoms, [id]: { ...realm.kingdoms[id]!, manpower: Math.round(cap * 0.5) } } };
  }
  return realm;
}
