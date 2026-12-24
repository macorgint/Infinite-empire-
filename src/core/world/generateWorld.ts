import type {
  CultureId,
  Deposit,
  DevelopmentLevel,
  Landmark,
  MineralId,
  MineralStock,
  Neighbor,
  Point,
  Power,
  PowerKind,
  Province,
  Region,
  RegionKind,
  ResourceId,
  Settlement,
  SettlementType,
  StrategicTrait,
  TerrainType,
  WaterSource,
  World,
  WorldPath,
} from "@/core/types";
import { generateClimate } from "./climate";
import {
  CELLS,
  CELL_SIZE,
  COLUMNS,
  ROWS,
  cellDistance,
  centerOf,
  distanceTo,
  forNeighbors,
  pathTo,
  spread,
} from "./grid";
import { findLandmarks, placeRuins, type LandmarkPlan } from "./landmarks";
import { clamp01, length, percent } from "./math";
import { NameSmith } from "./names";
import { generateProvinces, type ProvinceMap } from "./provinces";
import { STATUS_OF, generateRealms, isRival, type Realm } from "./realms";
import { distanceToVeil, generateRegions, type RegionMap } from "./regions";
import { generateDeposits, type DepositSite } from "./resources";
import { planRoads, toUnits, toWorldPath, travelCost } from "./routes";
import { normalizeSeed, randomFor } from "./seed";
import { placeSettlements, type SettlementPlan } from "./settlements";
import { generateRelief } from "./terrain";
import { NO_PROVINCE, TERRAIN, TERRAIN_TYPES } from "./terrainTypes";
import { generateWater, type Hydrology } from "./water";

/** À augmenter dès qu'une même graine ne donne plus exactement le même monde. */
export const GENERATOR_VERSION = 2;

/** Seul endroit où changer le nom de la capitale et de sa province : il est le même dans tous les mondes. */
export const CAPITAL_NAME = "Memses";

/** Noms des personnages déjà écrits, à ne pas redonner à un lieu. */
const RESERVED_NAMES = [
  CAPITAL_NAME, "Nepharis", "Nephar", "Akhemar", "Tahenra", "Rahotep", "Merytes", "Kaelun", "Menkhet", "Iseret", "Sahuren",
];

/** Habitants de la province de Memses au début d'une partie. */
const STARTING_POPULATION = 15_000;
const DRY_LIMIT = 0.3;
const RESERVOIR_WATER = 0.5;

interface Reservoir {
  province: number;
  cell: number;
}

/**
 * Construit un monde complet à partir d'une graine, sans autre source de hasard.
 * Chaque étape est un module séparé qui ne lit que les résultats des précédentes.
 */
export function generateWorld(input: string): World {
  const seed = normalizeSeed(input);
  if (seed === "") throw new Error("La graine est vide");

  const regions = generateRegions(seed);
  const relief = generateRelief(seed, regions);
  const hydrology = generateWater(seed, regions, relief);
  const climate = generateClimate(seed, regions, relief, hydrology);
  const deposits = generateDeposits(seed, regions, relief, hydrology);
  const provinces = generateProvinces(seed, regions, relief, hydrology);

  const surveys = surveyProvinces({ regions, hydrology, climate, deposits, provinces });
  const realms = generateRealms(provinces.shapes, surveys, randomFor(seed, "realms"));
  const { settlements, sites } = placeSettlements(
    { relief, hydrology, fertility: climate.fertility, provinces, deposits },
    realms,
    randomFor(seed, "settlements"),
  );

  const step = travelCost(seed, regions, relief, hydrology);
  const { reservoirs, conduits } = buildWaterworks(settlements, surveys, hydrology, relief.elevation, step);

  const landmarkRandom = randomFor(seed, "landmarks");
  const sources = { regions, relief, hydrology, provinces, deposits, terrain: climate.terrain };
  const ruins = placeRuins(sources, landmarkRandom);
  const landmarkPlans: LandmarkPlan[] = [
    ...findLandmarks(sources, ruins, landmarkRandom),
    ...reservoirs.map(({ cell }) => ({ kind: "reservoir" as const, cell, radius: 1.6 })),
    ...sites.map(({ cell }) => ({ kind: "site" as const, cell, radius: 1.5 })),
  ];

  const names = new NameSmith(randomFor(seed, "names"), RESERVED_NAMES);
  const ids = {
    province: (index: number) => `province-${index + 1}`,
    region: (index: number) => `region-${index + 1}`,
    settlement: (index: number) => `settlement-${index + 1}`,
  };
  const provinceAt = (cell: number) => ids.province(provinces.owner[cell]!);
  const realmOf = new Map(realms.flatMap((realm, index) => realm.provinces.map((p) => [p, index] as const)));
  const tongueOf = (province: number) =>
    realms[realmOf.get(province) ?? -1]?.kind === "hostile" ? "outland" : "nepharian";

  const labels = regionLabels(regions);
  const seenKinds = new Set<string>();
  const regionList: Region[] = regions.kinds.map((kind, index) => {
    const isMain = !seenKinds.has(kind);
    seenKinds.add(kind);
    return {
      id: ids.region(index),
      kind,
      name: isMain ? null : names.create(),
      label: labels[index]!,
    };
  });

  const provinceList = provinces.shapes.map<Province>((shape, index) => {
    const survey = surveys[index]!;
    const realmIndex = realmOf.get(index);
    const realm = realmIndex === undefined ? undefined : realms[realmIndex];
    const reservoir = reservoirs.some(({ province }) => province === index);
    const water = reservoir ? Math.max(survey.water, RESERVOIR_WATER) : survey.water;
    const area = shape.cells.length;
    const populationCapacity =
      Math.round((area * (8 + survey.fertility * 260 + water * 130 + survey.minerals * 40)) / 1000) * 1000;
    const strategicTraits = findStrategicTraits(index, { ...survey, water }, provinces, realmOf, ruins);
    const openBorders = shape.neighbors.filter(({ barrier }) => barrier === null).length;
    const developmentPotential = percent(
      water * 0.4 + survey.fertility * 0.4 + survey.minerals * 0.25 + Math.min(openBorders, 6) * 0.025,
    );
    const rank = realm?.provinces.indexOf(index);
    return {
      id: ids.province(index),
      name: realm?.kind === "empire" ? CAPITAL_NAME : names.create(tongueOf(index)),
      regionId: ids.region(survey.regionIndex),
      terrain: survey.terrain,
      area,
      population: populationOf(populationCapacity, realm?.kind, rank),
      populationCapacity,
      fertility: percent(survey.fertility),
      water: {
        availability: percent(water),
        source: reservoir ? "reservoir" : survey.waterSource,
      },
      minerals: survey.stocks,
      strategicValue: percent(
        0.12 + strategicTraits.length * 0.15 + water * 0.2 + survey.minerals * 0.2 + survey.fertility * 0.15,
      ),
      strategicTraits,
      developmentPotential,
      temperature: Math.round(12 + survey.temperature * 46),
      mainResource: mainResourceOf(survey),
      development: developmentOf(realm?.kind, rank, developmentPotential),
      ownership: {
        status: realm ? STATUS_OF[realm.kind] : "neutral",
        powerId: realmIndex === undefined ? null : `power-${realmIndex + 1}`,
      },
      neighbors: shape.neighbors.map<Neighbor>((neighbor) => ({
        id: ids.province(neighbor.index),
        barrier: neighbor.barrier,
      })),
      label: centerOf(shape.heart),
    };
  });

  const settlementList = settlements.map<Settlement>((plan, index) => {
    const province = provinceList[plan.province]!;
    const isMain = settlements.findIndex((other) => other.province === plan.province) === index;
    const share: Record<SettlementType, number> = {
      capital: 0.6, city: 0.32, town: 0.2, cistern: 0.18, mine: 0.14, oasis: 0.16, fortress: 0.07,
    };
    return {
      id: ids.settlement(index),
      provinceId: province.id,
      name: plan.type === "capital" ? CAPITAL_NAME : names.create(tongueOf(plan.province)),
      type: plan.type,
      population: Math.max(400, Math.round((province.population * share[plan.type] * (isMain ? 1 : 0.5)) / 100) * 100),
      mainResource: plan.type === "capital" || plan.type === "city" ? "influence" : province.mainResource,
      development: Math.max(1, province.development - (isMain ? 0 : 1)) as DevelopmentLevel,
      position: centerOf(plan.cell),
    };
  });

  const cultures = chooseCultures(realms, surveys);
  const powers = realms.map<Power>((realm, index) => {
    const tongue = realm.kind === "hostile" ? "outland" : "nepharian";
    const seat = settlements.findIndex((plan) => plan.province === realm.provinces[0]);
    return {
      id: `power-${index + 1}`,
      kind: realm.kind,
      name: realm.kind === "empire" ? "Nephar" : names.create(tongue),
      rulerName: names.create(tongue),
      titleIndex: index,
      culture: cultures[index]!,
      rivalIndex: isRival(realm.kind) ? realms.slice(0, index).filter(({ kind }) => isRival(kind)).length : null,
      capitalId: ids.settlement(seat),
    };
  });

  return {
    seed,
    generatorVersion: GENERATOR_VERSION,
    columns: COLUMNS,
    rows: ROWS,
    cellSize: CELL_SIZE,
    wind: createWind(seed),
    layers: {
      terrain: climate.terrain,
      region: regions.region,
      province: Uint8Array.from(provinces.owner, (owner) => (owner === -1 ? NO_PROVINCE : owner)),
      elevation: Uint16Array.from(relief.elevation, (value) => Math.round(clamp01(value) * 65535)),
      water: toBytes(hydrology.water),
      fertility: toBytes(climate.fertility),
      temperature: toBytes(climate.temperature),
      aquifer: toBytes(hydrology.aquifer),
    },
    regions: regionList,
    provinces: provinceList,
    powers,
    settlements: settlementList,
    landmarks: landmarkPlans.map<Landmark>(({ kind, cell, radius }, index) => ({
      id: `landmark-${index + 1}`,
      kind,
      name: names.create(),
      provinceId: provinceAt(cell),
      position: centerOf(cell),
      radius: toUnits(radius),
    })),
    deposits: deposits.map<Deposit>(({ mineral, richness, cell }) => ({
      mineral,
      richness,
      position: centerOf(cell),
      provinceId: provinceAt(cell),
    })),
    channels: hydrology.channels.map(toWorldPath),
    conduits,
    roads: planRoads(settlements, realms, step),
  };
}

const toBytes = (values: Float32Array) => Uint8Array.from(values, (value) => Math.round(clamp01(value) * 255));

function createWind(seed: string): Point {
  const random = randomFor(seed, "wind");
  const x = random.range(0.55, 1) * (random.chance(0.5) ? 1 : -1);
  const y = random.range(-0.7, 0.7);
  const size = length(x, y);
  return { x: x / size, y: y / size };
}

/** Point de chaque région le plus éloigné de ses limites. */
function regionLabels({ kinds, region, veil }: RegionMap): Point[] {
  const toEdge = distanceTo((cell) => {
    let edge = veil[cell] === 1;
    forNeighbors(cell, 4, (neighbor) => {
      if (region[neighbor] !== region[cell]) edge = true;
    });
    return edge;
  });
  const best = kinds.map(() => ({ cell: 0, distance: -1 }));
  for (let cell = 0; cell < CELLS; cell++) {
    const entry = best[region[cell]!]!;
    if (toEdge[cell]! > entry.distance) best[region[cell]!] = { cell, distance: toEdge[cell]! };
  }
  return best.map(({ cell }) => centerOf(cell));
}

interface Survey {
  region: RegionMap["kinds"][number];
  regionIndex: number;
  terrain: TerrainType;
  fertility: number;
  water: number;
  waterSource: WaterSource;
  minerals: number;
  stocks: MineralStock[];
  temperature: number;
  inland: number;
  mountainShare: number;
}

interface SurveySources {
  regions: RegionMap;
  hydrology: Hydrology;
  climate: ReturnType<typeof generateClimate>;
  deposits: readonly DepositSite[];
  provinces: ProvinceMap;
}

/** Résume les cellules de chaque province. */
function surveyProvinces({ regions, hydrology, climate, deposits, provinces }: SurveySources): Survey[] {
  const inland = distanceToVeil(regions.veil);
  return provinces.shapes.map(({ cells, heart }, index) => {
    const terrains = new Array<number>(TERRAIN_TYPES.length).fill(0);
    const regionCells = new Array<number>(regions.kinds.length).fill(0);
    let fertility = 0;
    let water = 0;
    let aquifer = 0;
    let temperature = 0;
    for (const cell of cells) {
      terrains[climate.terrain[cell]!]!++;
      regionCells[regions.region[cell]!]!++;
      fertility += climate.fertility[cell]!;
      water += hydrology.water[cell]!;
      aquifer += hydrology.aquifer[cell]!;
      temperature += climate.temperature[cell]!;
    }
    const area = cells.length;
    const stocks = new Map<MineralId, number>();
    for (const deposit of deposits) {
      if (provinces.owner[deposit.cell] !== index) continue;
      // Un second gisement du même minerai compte pour moitié.
      const known = stocks.get(deposit.mineral);
      stocks.set(
        deposit.mineral,
        known === undefined ? deposit.richness : Math.min(100, Math.round(Math.max(known, deposit.richness) + Math.min(known, deposit.richness) / 2)),
      );
    }
    const isHere = (cell: number) => provinces.owner[cell] === index;
    const regionIndex = indexOfMax(regionCells);
    return {
      region: regions.kinds[regionIndex]!,
      regionIndex,
      terrain: TERRAIN_TYPES[indexOfMax(terrains)]!,
      // Les meilleures terres comptent plus que la moyenne d'un grand territoire.
      fertility: clamp01((fertility / area) * 1.5),
      water: clamp01((water / area) * 1.5),
      waterSource: findWaterSource(isHere, hydrology, terrains[TERRAIN.lake]!, aquifer / area),
      minerals: clamp01([...stocks.values()].reduce((total, richness) => total + richness, 0) / 160),
      stocks: [...stocks]
        .map(([id, richness]) => ({ id, richness }))
        .sort((a, b) => b.richness - a.richness || (a.id < b.id ? -1 : 1)),
      temperature: temperature / area,
      inland: inland[heart]!,
      mountainShare: terrains[TERRAIN.mountains]! / area,
    };
  });
}

function findWaterSource(
  isHere: (cell: number) => boolean,
  { springs, oases, channels }: Hydrology,
  lakeCells: number,
  aquifer: number,
): WaterSource {
  if (lakeCells >= 12) return "lake";
  if (springs.some(isHere)) return "spring";
  if (oases.some(({ cell }) => isHere(cell))) return "oasis";
  if (aquifer > 0.34) return "aquifer";
  if (channels.some((channel) => channel.filter(isHere).length >= 8)) return "seasonal";
  return "none";
}

const indexOfMax = (values: readonly number[]) =>
  values.reduce((best, value, index) => (value > values[best]! ? index : best), 0);

/** Un peuple établi en terre sèche creuse un réservoir et l'alimente par une conduite. */
function buildWaterworks(
  settlements: readonly SettlementPlan[],
  surveys: readonly Survey[],
  { lake, springs, oases }: Hydrology,
  elevation: Float32Array,
  step: (from: number, to: number) => number,
): { reservoirs: Reservoir[]; conduits: WorldPath[] } {
  const reservoirs: Reservoir[] = [];
  const conduits: WorldPath[] = [];
  const intakes = new Set([...springs, ...oases.map(({ cell }) => cell)]);
  for (let cell = 0; cell < CELLS; cell++) {
    // Une prise d'eau se place sur la rive : les conduites ne traversent pas les lacs.
    if (lake[cell] === -1 && [cell - 1, cell + 1, cell - COLUMNS, cell + COLUMNS].some((other) => (lake[other] ?? -1) !== -1)) {
      intakes.add(cell);
    }
  }
  const supply = spread([...intakes], step);

  for (const { province, cell } of settlements) {
    if (surveys[province]!.water >= DRY_LIMIT) continue;
    if (reservoirs.some((other) => other.province === province)) continue;
    let site = -1;
    for (let other = 0; other < CELLS; other++) {
      const distance = cellDistance(other, cell);
      if (distance < 4 || distance > 6.5 || step(cell, other) > 3.5) continue;
      if (site === -1 || elevation[other]! < elevation[site]!) site = other;
    }
    if (site === -1) continue;
    reservoirs.push({ province, cell: site });
    const path = pathTo(site, supply.parent);
    if (path.length > 3 && path.length < 70) conduits.push(toWorldPath(path));
  }
  return { reservoirs, conduits };
}

function findStrategicTraits(
  index: number,
  survey: Survey,
  { shapes, owner }: ProvinceMap,
  realmOf: ReadonlyMap<number, number>,
  ruins: readonly LandmarkPlan[],
): StrategicTrait[] {
  const { neighbors } = shapes[index]!;
  const traits: StrategicTrait[] = [];
  const own = realmOf.get(index);
  const powers = new Set(neighbors.map((neighbor) => realmOf.get(neighbor.index)).filter((realm) => realm !== undefined));
  if (survey.water > 0.62) traits.push("waterStronghold");
  if (survey.fertility > 0.5) traits.push("breadbasket");
  const walled = neighbors.filter(({ barrier }) => barrier !== null).length;
  if (survey.mountainShare > 0.22 || walled >= Math.max(2, neighbors.length / 2)) traits.push("naturalFortress");
  if (neighbors.length >= 7) traits.push("crossroads");
  if (own === undefined ? powers.size >= 2 : [...powers].some((power) => power !== own)) traits.push("frontier");
  if (survey.minerals > 0.7) traits.push("richVeins");
  if (ruins.some(({ cell }) => owner[cell] === index)) traits.push("ancientRuins");
  return traits;
}

function mainResourceOf({ fertility, stocks }: Survey): ResourceId {
  const from: Record<MineralId, ResourceId> = {
    sandstone: "stone",
    obsidian: "stone",
    gold: "gold",
    salt: "gold",
    crystals: "crystals",
  };
  const best = stocks[0];
  if (!best) return fertility > 0.2 ? "food" : "influence";
  return fertility * 130 > best.richness ? "food" : from[best.id];
}

const CULTURE_OF: Record<RegionKind, CultureId> = {
  golden: "duneborn",
  highlands: "terracers",
  azure: "lakekeepers",
  obsidian: "ashforged",
  shattered: "riftclans",
  verdant: "grovetenders",
  wastes: "stormwalkers",
};

/** La région du siège fait la culture ; deux empires étrangers n'ont jamais la même. */
function chooseCultures(realms: readonly Realm[], surveys: readonly Survey[]): CultureId[] {
  const taken = new Set<CultureId>();
  return realms.map(({ kind, provinces }) => {
    if (kind === "empire") return "sunthrone";
    const native = CULTURE_OF[surveys[provinces[0]!]!.region];
    if (kind === "local") return native;
    const culture = taken.has(native) ? Object.values(CULTURE_OF).find((other) => !taken.has(other))! : native;
    taken.add(culture);
    return culture;
  });
}

/** Memses commence petite ; les terres libres ne portent que quelques nomades. */
function populationOf(capacity: number, kind: PowerKind | undefined, rank: number | undefined): number {
  if (kind === "empire") return Math.min(STARTING_POPULATION, Math.round((capacity * 0.4) / 100) * 100);
  const share = rank === undefined ? 0.03 : kind === "local" ? 0.35 : rank === 0 ? 0.6 : 0.4;
  return Math.max(200, Math.round((capacity * share) / 100) * 100);
}

function developmentOf(kind: PowerKind | undefined, rank: number | undefined, potential: number): DevelopmentLevel {
  if (rank === undefined) return 0;
  if (kind === "empire") return 1;
  if (kind === "local") return potential > 45 ? 2 : 1;
  return rank === 0 ? 3 : potential > 45 ? 2 : 1;
}
