import type { ResourceId } from "./resources";

export type RegionId = string;
export type ProvinceId = string;
export type SettlementId = string;
export type LandmarkId = string;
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

/** `veil` est le mur de tempêtes qui ferme le monde connu : aucun territoire n'y existe. */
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
  | "ancientRuins";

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
  /** Surface en cellules de la grille du monde. */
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

export interface Deposit {
  mineral: MineralId;
  richness: number;
  position: Point;
  provinceId: ProvinceId;
}

/** Tracé sur la carte : lit saisonnier, route de caravanes ou conduite d'eau. */
export type WorldPath = readonly Point[];

/**
 * Grilles du monde, une valeur par cellule, ligne par ligne.
 * Les valeurs sont entières : un monde relu depuis une sauvegarde est identique à l'original.
 */
export interface WorldLayers {
  /** Index dans `TERRAIN_TYPES`. */
  terrain: Uint8Array;
  /** Index dans `World.regions`. */
  region: Uint8Array;
  /** Index dans `World.provinces`, ou `NO_PROVINCE`. */
  province: Uint8Array;
  /** Les couches suivantes couvrent toute l'étendue de leur type. */
  elevation: Uint16Array;
  water: Uint8Array;
  fertility: Uint8Array;
  temperature: Uint8Array;
  aquifer: Uint8Array;
}

export interface World {
  seed: string;
  /** Version du générateur qui a produit ce monde. */
  generatorVersion: number;
  columns: number;
  rows: number;
  /** Côté d'une cellule, en unités du monde. */
  cellSize: number;
  /** Direction du vent dominant (vecteur unitaire), qui oriente les dunes. */
  wind: Point;
  layers: WorldLayers;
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

export type Selection =
  | { kind: "province"; id: ProvinceId }
  | { kind: "settlement"; id: SettlementId }
  | { kind: "landmark"; id: LandmarkId };
