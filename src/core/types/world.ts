import type { ResourceId } from "./resources";

export type RegionId = string;
export type ProvinceId = string;
export type SettlementId = string;
export type LandmarkId = string;
/** Coordonnées axiales d'une case, écrites « q,r ». Elles ne changent jamais. */
export type TileId = string;
export type DepositId = string;
export type PowerId = string;

export interface Point {
  x: number;
  y: number;
}

/** Identités géographiques. Leur place, leur forme et leur taille changent dans chaque monde. */
export type RegionKind =
  | "golden"
  | "highlands"
  | "azure"
  | "obsidian"
  | "shattered"
  | "verdant"
  | "wastes";

export interface Region {
  id: RegionId;
  kind: RegionKind;
  /** Nom propre d'une région secondaire ; `null` pour la principale de son genre. */
  name: string | null;
  label: Point;
}

/** Milieu naturel d'une case. `veil` est le mur de tempêtes qui ferme le monde connu, `sea` la mer. */
export type BiomeId =
  | "veil"
  | "sea"
  | "lake"
  | "deepDesert"
  | "dunes"
  | "rocky"
  | "highlands"
  | "mountains"
  | "volcanic"
  | "oasis"
  | "fertile"
  | "salt"
  | "canyon"
  | "basin"
  | "coast"
  | "crystal"
  | "steppe";

/** Forme du relief, indépendante du milieu. */
export type LandformId = "plain" | "hills" | "plateau" | "mountains" | "valley" | "basin" | "canyon" | "shore" | "water";

/** Terrain dominant d'une province : il règle les marches et les combats. */
export type TerrainType =
  | "veil"
  | "goldenSand"
  | "dunes"
  | "rockyDesert"
  | "plateau"
  | "mountains"
  | "canyon"
  | "fertile"
  | "oasis"
  | "lake"
  | "aquifer"
  | "volcanic"
  | "ruins";

export type WaterSource = "lake" | "spring" | "oasis" | "aquifer" | "seasonal" | "reservoir" | "none";
export type MineralId = "sandstone" | "gold" | "crystals" | "obsidian" | "salt";
export type NaturalBarrier = "mountains" | "canyon";

export type StrategicTrait =
  | "waterStronghold"
  | "breadbasket"
  | "naturalFortress"
  | "crossroads"
  | "frontier"
  | "richVeins"
  | "ancientRuins"
  | "mountainPass"
  | "seaAccess";

/** Atout d'une seule case, lu dans la géographie qui l'entoure. */
export type TileTrait =
  | "pass"
  | "highGround"
  | "waterSource"
  | "farmland"
  | "tradeRoute"
  | "junction"
  | "borderland"
  | "seaAccess"
  | "richVein"
  | "ruins";

/** Statut d'un territoire vis-à-vis de l'empire du joueur. */
export type OwnershipStatus = "imperial" | "neutral" | "independent" | "foreign";

/** `empire` est le joueur ; `kingdom` et `hostile` sont des empires étrangers ; `local`, une cité libre. */
export type PowerKind = "empire" | "kingdom" | "hostile" | "local";

/** Identité d'une civilisation, née de la région où elle s'est établie. */
export type CultureId =
  | "sunthrone"
  | "duneborn"
  | "terracers"
  | "lakekeepers"
  | "ashforged"
  | "riftclans"
  | "grovetenders"
  | "stormwalkers";

/** Puissance politique : l'empire du joueur, un empire étranger ou une cité libre. */
export interface Power {
  id: PowerId;
  kind: PowerKind;
  name: string;
  rulerName: string;
  /** Choisit une forme de titre parmi celles de l'interface. */
  titleIndex: number;
  culture: CultureId;
  /** Rang parmi les empires étrangers : il donne à chacun sa couleur. Nul pour les autres puissances. */
  rivalIndex: number | null;
  capitalId: SettlementId;
}

export interface Ownership {
  status: OwnershipStatus;
  powerId: PowerId | null;
}

/** De 0 (terre vierge) à 5 (merveille). */
export type DevelopmentLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface MineralStock {
  id: MineralId;
  /** De 1 à 100. */
  richness: number;
}

export interface Neighbor {
  id: ProvinceId;
  /** Obstacle naturel qui suit la frontière, s'il y en a un. */
  barrier: NaturalBarrier | null;
}

export interface Province {
  id: ProvinceId;
  name: string;
  regionId: RegionId;
  /** Terrain dominant. */
  terrain: TerrainType;
  /** Surface, en cases. */
  area: number;
  population: number;
  populationCapacity: number;
  /** Les notes suivantes vont de 0 à 100. */
  fertility: number;
  water: { availability: number; source: WaterSource };
  minerals: readonly MineralStock[];
  strategicValue: number;
  strategicTraits: readonly StrategicTrait[];
  developmentPotential: number;
  /** Température moyenne en degrés Celsius. */
  temperature: number;
  mainResource: ResourceId;
  development: DevelopmentLevel;
  ownership: Ownership;
  neighbors: readonly Neighbor[];
  /** Point le plus éloigné des frontières : position du nom sur la carte. */
  label: Point;
}

export type SettlementType =
  | "capital"
  | "city"
  | "town"
  | "cistern"
  | "fortress"
  | "mine"
  | "oasis";

export interface Settlement {
  id: SettlementId;
  provinceId: ProvinceId;
  name: string;
  type: SettlementType;
  population: number;
  mainResource: ResourceId;
  development: DevelopmentLevel;
  position: Point;
}

export type LandmarkKind =
  | "range"
  | "canyon"
  | "duneSea"
  | "lake"
  | "volcano"
  | "oasis"
  | "spring"
  | "reservoir"
  | "ruins"
  | "crystalField"
  | "monolith"
  | "crater"
  | "mesa"
  | "basin"
  | "site";

/** Lieu géographique remarquable. `site` est un emplacement libre où fonder une ville. */
export interface Landmark {
  id: LandmarkId;
  kind: LandmarkKind;
  name: string;
  provinceId: ProvinceId;
  position: Point;
  /** Étendue approximative, en unités du monde. */
  radius: number;
}

/**
 * Ce qu'une case peut porter : les minerais, et les richesses de surface.
 * Un gisement décrit la géographie. Les réserves du royaume restent dans l'économie.
 */
export type DepositKind = MineralId | "grain" | "water" | "sanctum";
export type Rarity = "common" | "uncommon" | "rare" | "legendary";

export interface Deposit {
  id: DepositId;
  kind: DepositKind;
  tile: TileId;
  /** De 1 à 100. */
  richness: number;
  position: Point;
  provinceId: ProvinceId;
}

/** Ce que le joueur sait d'un gisement. */
export type DepositState = "undiscovered" | "discovered" | "active" | "exhausted";

/** Tracé sur la carte : lit saisonnier, route de caravanes ou conduite d'eau. */
export type WorldPath = readonly Point[];

/**
 * Cases hexagonales du monde, ligne par ligne : la case est la plus petite unité de territoire.
 * Les valeurs sont entières : un monde relu depuis une sauvegarde est identique à l'original.
 */
export interface TileLayers {
  /** Index dans `BIOMES`. */
  biome: Uint8Array;
  /** Index dans `LANDFORMS`. */
  landform: Uint8Array;
  /** Les cinq couches suivantes vont de 0 à 100. */
  elevation: Uint8Array;
  water: Uint8Array;
  fertility: Uint8Array;
  rainfall: Uint8Array;
  temperature: Uint8Array;
  /** Index dans `World.regions`. */
  region: Uint8Array;
  /** Index dans `World.provinces`, ou `NO_PROVINCE`. */
  province: Uint8Array;
  /** Somme de `FEATURE` : lit de crue, route, conduite, col. */
  features: Uint8Array;
}

/** Une case, lue dans les couches du monde. */
export interface Tile {
  id: TileId;
  /** Rang dans les couches. */
  index: number;
  q: number;
  r: number;
  center: Point;
  biome: BiomeId;
  landform: LandformId;
  elevation: number;
  water: number;
  fertility: number;
  rainfall: number;
  /** En degrés Celsius. */
  temperature: number;
  regionId: RegionId;
  /** Nul en mer, sur un îlot et dans le voile. */
  provinceId: ProvinceId | null;
  features: { riverbed: boolean; road: boolean; conduit: boolean };
}

export interface World {
  seed: string;
  /** Version du générateur qui a produit ce monde. */
  generatorVersion: number;
  /** Étendue du monde, dans ses propres unités. */
  width: number;
  height: number;
  /** Direction du vent dominant (vecteur unitaire), qui oriente les dunes. */
  wind: Point;
  tiles: TileLayers;
  regions: readonly Region[];
  provinces: readonly Province[];
  powers: readonly Power[];
  settlements: readonly Settlement[];
  landmarks: readonly Landmark[];
  deposits: readonly Deposit[];
  channels: readonly WorldPath[];
  conduits: readonly WorldPath[];
  roads: readonly WorldPath[];
}

/** Ce que l'on peut choisir sur la carte : un lieu, une armée, une route de l'empire ou une route étrangère. */
export type Selection =
  | { kind: "army"; id: string }
  | { kind: "route"; id: string }
  | { kind: "lane"; id: string }
  | { kind: "city"; id: SettlementId }
  | { kind: "work"; id: string }
  | { kind: "road"; id: string }
  | { kind: "caravan"; id: string }
  | { kind: "tile"; id: TileId }
  | { kind: "province"; id: ProvinceId }
  | { kind: "settlement"; id: SettlementId }
  | { kind: "landmark"; id: LandmarkId };
