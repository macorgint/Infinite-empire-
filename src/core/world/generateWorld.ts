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
} from "@/core/types";
import { BIOME, BIOMES, FEATURE, TERRAIN_OF, isWater } from "./biomes";
import { generateClimate, landformAt, type Climate } from "./climate";
import { distanceTo, forEachTile, pathTo, spread } from "./graph";
import { HEX_WIDTH, WORLD_HEIGHT, WORLD_WIDTH, centerOf, neighborsOf, tileId } from "./hex";
import { findLandmarks, type LandmarkPlan } from "./landmarks";
import { clamp01, percent } from "./math";
import { NameSmith } from "./names";
import { generateProvinces, type ProvinceMap } from "./provinces";
import { STATUS_OF, generateRealms, isRival, type Realm } from "./realms";
import { generateRegions, type RegionMap } from "./regions";
import { generateDeposits, isMineral, type DepositSite } from "./resources";
import { planRoads, toWorldPath, travelCost } from "./routes";
import { normalizeSeed, randomFor } from "./seed";
import { placeSettlements, type SettlementPlan } from "./settlements";
import { generateRelief } from "./terrain";
import { NO_PROVINCE } from "./terrainTypes";
import { emptyTiles, isPass } from "./tiles";
import { generateWater, type Hydrology } from "./water";

/** À augmenter dès qu'une même graine ne donne plus exactement le même monde. */
export const GENERATOR_VERSION = 3;

/** Seul endroit où changer le nom de la capitale et de sa province : il est le même dans tous les mondes. */
export const CAPITAL_NAME = "Memses";

/** Noms des personnages déjà écrits, à ne pas redonner à un lieu. */
const RESERVED_NAMES = [
  CAPITAL_NAME, "Nepharis", "Nephar", "Akhemar", "Tahenra", "Rahotep", "Merytes", "Kaelun", "Menkhet", "Iseret", "Sahuren",
];

/** Habitants de la province de Memses au début d'une partie. */
const STARTING_POPULATION = 15_000;
/** Une case couvre autant de terrain que 42 cellules de l'ancienne carte : la capacité des provinces garde son échelle. */
const CELLS_PER_TILE = 42;
/** Ces atouts décrivent un passage : ils pèsent moins que les autres dans la valeur d'une province. */
const MINOR_TRAITS: ReadonlySet<StrategicTrait> = new Set(["mountainPass", "seaAccess"]);
const DRY_LIMIT = 0.3;
const RESERVOIR_WATER = 0.5;

interface Reservoir {
  province: number;
  tile: number;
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
  const isLand = (tile: number) => regions.land[tile] === 1;
  const veins = generateDeposits(seed, relief, hydrology, climate, isLand);
  const provinces = generateProvinces(seed, isLand, regions.region, climate.biome);

  const survey = (deposits: readonly DepositSite[]) => surveyProvinces({ regions, hydrology, climate, deposits, provinces });
  const prospects = survey(veins);
  const realms = generateRealms(provinces.shapes, prospects, randomFor(seed, "realms"));
  const { settlements, sites } = placeSettlements(
    { hydrology, climate, provinces, deposits: veins },
    realms,
    randomFor(seed, "settlements"),
  );

  const vein = findHomeVein(seed, veins, { hydrology, climate, provinces }, realms[0]!.provinces[0]!, [...settlements, ...sites]);
  const minerals = vein ? [...veins, vein] : veins;
  const surveys = vein ? survey(minerals) : prospects;

  const step = travelCost(seed, isLand, climate.biome);
  const { reservoirs, conduits } = buildWaterworks(settlements, surveys, hydrology, relief.elevation, step, minerals);
  const roads = planRoads(settlements, realms, step);

  const landmarkRandom = randomFor(seed, "landmarks");
  const settled = new Set([...settlements, ...sites, ...reservoirs].map(({ tile }) => tile));
  const landmarkPlans: LandmarkPlan[] = [
    ...findLandmarks({ regions, relief, hydrology, climate, provinces, deposits: minerals, settled }, landmarkRandom),
    ...reservoirs.map(({ tile }) => ({ kind: "reservoir" as const, tile, radius: 0.4 })),
    ...sites.map(({ tile }) => ({ kind: "site" as const, tile, radius: 0.4 })),
  ];
  // Les lieux anciens inspirent le respect : ils donnent de l'influence à qui les tient.
  const holy = landmarkPlans.filter(({ kind }) => kind === "ruins" || kind === "monolith");
  const deposits: DepositSite[] = [
    ...minerals,
    ...holy.map(({ tile }) => ({ kind: "sanctum" as const, tile, richness: landmarkRandom.int(35, 95) })),
  ];

  const names = new NameSmith(randomFor(seed, "names"), RESERVED_NAMES);
  const ids = {
    province: (index: number) => `province-${index + 1}`,
    region: (index: number) => `region-${index + 1}`,
    settlement: (index: number) => `settlement-${index + 1}`,
  };
  const provinceAt = (tile: number) => ids.province(provinces.owner[tile]!);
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
    const area = shape.tiles.length;
    const populationCapacity =
      Math.round((area * CELLS_PER_TILE * (8 + survey.fertility * 260 + water * 130 + survey.minerals * 40)) / 1000) * 1000;
    const strategicTraits = findStrategicTraits(index, { ...survey, water }, provinces, realmOf, holy);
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
        0.12 + strategicTraits.reduce((total, trait) => total + (MINOR_TRAITS.has(trait) ? 0.06 : 0.15), 0) + water * 0.2 + survey.minerals * 0.2 + survey.fertility * 0.15,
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
      position: centerOf(plan.tile),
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

  const tiles = emptyTiles();
  forEachTile((tile) => {
    tiles.biome[tile] = climate.biome[tile]!;
    tiles.region[tile] = regions.region[tile]!;
    tiles.province[tile] = provinces.owner[tile] === -1 ? NO_PROVINCE : provinces.owner[tile]!;
    tiles.elevation[tile] = percent(relief.elevation[tile]!);
    tiles.water[tile] = percent(hydrology.water[tile]!);
    tiles.fertility[tile] = percent(climate.fertility[tile]!);
    tiles.rainfall[tile] = percent(hydrology.rainfall[tile]!);
    tiles.temperature[tile] = toCelsius(climate.temperature[tile]!);
    tiles.landform[tile] = landformAt(tile, climate.biome, relief.elevation);
  });
  const mark = (paths: readonly (readonly number[])[], flag: number) => {
    for (const tile of paths.flat()) tiles.features[tile]! |= flag;
  };
  mark(hydrology.channels, FEATURE.riverbed);
  mark(roads, FEATURE.road);
  mark(conduits, FEATURE.conduit);

  return {
    seed,
    generatorVersion: GENERATOR_VERSION,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    wind: regions.wind,
    tiles,
    regions: regionList,
    provinces: provinceList,
    powers,
    settlements: settlementList,
    landmarks: landmarkPlans.map<Landmark>(({ kind, tile, radius }, index) => ({
      id: `landmark-${index + 1}`,
      kind,
      name: names.create(),
      provinceId: provinceAt(tile),
      position: centerOf(tile),
      radius: Math.round(radius * HEX_WIDTH),
    })),
    deposits: deposits.map<Deposit>(({ kind, richness, tile }, index) => ({
      id: `deposit-${index + 1}`,
      kind,
      tile: tileId(tile),
      richness,
      position: centerOf(tile),
      provinceId: provinceAt(tile),
    })),
    channels: hydrology.channels.map(toWorldPath),
    conduits: conduits.map(toWorldPath),
    roads: roads.map(toWorldPath),
  };
}

const toCelsius = (heat: number) => Math.round(12 + heat * 46);

/** Point de chaque région le plus éloigné de ses limites. */
function regionLabels({ kinds, region, land }: RegionMap): Point[] {
  const toEdge = distanceTo((tile) => land[tile] !== 1 || neighborsOf(tile).some((other) => region[other] !== region[tile]));
  const best = kinds.map(() => ({ tile: 0, distance: -1 }));
  forEachTile((tile) => {
    const entry = best[region[tile]!]!;
    if (land[tile] === 1 && toEdge[tile]! > entry.distance) best[region[tile]!] = { tile, distance: toEdge[tile]! };
  });
  return best.map(({ tile }) => centerOf(tile));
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
  hasPass: boolean;
  hasCoast: boolean;
}

/**
 * Les grands ouvrages de Memses demandent des cristaux : sans veine chez elle, la capitale ne
 * pourrait jamais atteindre son sommet. Si la géologie l'a oubliée, une veine moyenne affleure
 * là où l'eau profonde est la plus proche.
 */
function findHomeVein(
  seed: string,
  deposits: readonly DepositSite[],
  { hydrology, climate, provinces }: Pick<SurveySources, "hydrology" | "climate" | "provinces">,
  home: number,
  settled: readonly { tile: number }[],
): DepositSite | null {
  if (deposits.some(({ kind, tile }) => kind === "crystals" && provinces.owner[tile] === home)) return null;
  const taken = new Set([...deposits, ...settled].map(({ tile }) => tile));
  const open = provinces.shapes[home]!.tiles.filter((tile) => !taken.has(tile) && !isWater(climate.biome[tile]!));
  if (open.length === 0) return null;
  const tile = open.reduce((best, other) => (hydrology.aquifer[other]! > hydrology.aquifer[best]! ? other : best));
  return { kind: "crystals", tile, richness: randomFor(seed, "home-vein").int(45, 65) };
}

interface SurveySources {
  regions: RegionMap;
  hydrology: Hydrology;
  climate: Climate;
  deposits: readonly DepositSite[];
  provinces: ProvinceMap;
}

/** Résume les cases de chaque province. */
function surveyProvinces({ regions, hydrology, climate, deposits, provinces }: SurveySources): Survey[] {
  const inland = distanceTo((tile) => regions.land[tile] !== 1);
  return provinces.shapes.map(({ tiles, heart }, index) => {
    const biomes = new Array<number>(BIOMES.length).fill(0);
    const regionTiles = new Array<number>(regions.kinds.length).fill(0);
    let fertility = 0;
    let water = 0;
    let aquifer = 0;
    let temperature = 0;
    for (const tile of tiles) {
      biomes[climate.biome[tile]!]!++;
      regionTiles[regions.region[tile]!]!++;
      fertility += climate.fertility[tile]!;
      water += hydrology.water[tile]!;
      aquifer += hydrology.aquifer[tile]!;
      temperature += climate.temperature[tile]!;
    }
    const area = tiles.length;
    const stocks = new Map<MineralId, number>();
    for (const { kind, tile, richness } of deposits) {
      if (provinces.owner[tile] !== index || !isMineral(kind)) continue;
      // Un second gisement du même minerai compte pour moitié.
      const known = stocks.get(kind);
      stocks.set(kind, known === undefined ? richness : Math.min(100, Math.round(Math.max(known, richness) + Math.min(known, richness) / 2)));
    }
    const isHere = (tile: number) => provinces.owner[tile] === index;
    const regionIndex = indexOfMax(regionTiles);
    // Un lac ne donne pas son nom à une province : on y vit sur les rives.
    const ground = biomes.map((count, biome) => (isWater(biome) ? 0 : count));
    return {
      region: regions.kinds[regionIndex]!,
      regionIndex,
      terrain: TERRAIN_OF[BIOMES[indexOfMax(ground)]!],
      // Les meilleures terres comptent plus que la moyenne d'un grand territoire.
      fertility: clamp01((fertility / area) * 1.75),
      water: clamp01((water / area) * 1.5),
      waterSource: findWaterSource(isHere, hydrology, biomes[BIOME.lake]!, aquifer / area),
      minerals: clamp01([...stocks.values()].reduce((total, richness) => total + richness, 0) / 160),
      stocks: [...stocks]
        .map(([id, richness]) => ({ id, richness }))
        .sort((a, b) => b.richness - a.richness || (a.id < b.id ? -1 : 1)),
      temperature: temperature / area,
      inland: inland[heart]!,
      mountainShare: biomes[BIOME.mountains]! / area,
      hasPass: tiles.some((tile) => provinces.toBorder[tile] === 0 && isPass(climate.biome, tile)),
      hasCoast: tiles.some((tile) => neighborsOf(tile).some((other) => climate.biome[other] === BIOME.sea)),
    };
  });
}

function findWaterSource(isHere: (tile: number) => boolean, { springs, oases, channels }: Hydrology, lakeTiles: number, aquifer: number): WaterSource {
  if (lakeTiles >= 1) return "lake";
  if (springs.some(isHere)) return "spring";
  if (oases.some(isHere)) return "oasis";
  if (aquifer > 0.34) return "aquifer";
  if (channels.some((channel) => channel.filter(isHere).length >= 2)) return "seasonal";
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
  deposits: readonly DepositSite[],
): { reservoirs: Reservoir[]; conduits: number[][] } {
  const reservoirs: Reservoir[] = [];
  const conduits: number[][] = [];
  const intakes = new Set([...springs, ...oases]);
  // Une prise d'eau se place sur la rive : les conduites ne traversent pas les lacs.
  forEachTile((tile) => {
    if (lake[tile] === -1 && step(tile, tile) < Infinity && neighborsOf(tile).some((other) => lake[other] !== -1)) intakes.add(tile);
  });
  const supply = spread([...intakes], step);
  const taken = new Set([...settlements, ...deposits].map(({ tile }) => tile));

  for (const { province, tile } of settlements) {
    if (surveys[province]!.water >= DRY_LIMIT) continue;
    if (reservoirs.some((other) => other.province === province)) continue;
    let site = -1;
    for (const other of neighborsOf(tile)) {
      if (taken.has(other) || step(tile, other) > 4) continue;
      if (site === -1 || elevation[other]! < elevation[site]!) site = other;
    }
    if (site === -1) continue;
    taken.add(site);
    reservoirs.push({ province, tile: site });
    const path = pathTo(site, supply.parent);
    if (path.length > 1 && path.length < 11) conduits.push(path);
  }
  return { reservoirs, conduits };
}

function findStrategicTraits(
  index: number,
  survey: Survey,
  { shapes, owner }: ProvinceMap,
  realmOf: ReadonlyMap<number, number>,
  holy: readonly LandmarkPlan[],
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
  if (holy.some(({ kind, tile }) => kind === "ruins" && owner[tile] === index)) traits.push("ancientRuins");
  if (survey.hasPass) traits.push("mountainPass");
  if (survey.hasCoast) traits.push("seaAccess");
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
