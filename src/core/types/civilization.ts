import type { ResourceAmounts } from "./resources";
import type { KingdomId } from "./geopolitics";
import type { TransportId } from "./trade";
import type { ProvinceId, SettlementId } from "./world";

/*
 * La civilisation vivante : les villes, leurs ouvrages, les routes posées sur la carte et l'industrie
 * du Summat. Chaque objet a une case et un identifiant qui ne change jamais. Ce qui se déduit (le
 * propriétaire, la taille, la vocation, l'état d'une route) n'est pas enregistré.
 */

/* ---------- Villes ---------- */

export type CityId = SettlementId;
export type PeopleId = "workers" | "farmers" | "artisans" | "merchants" | "scholars" | "soldiers" | "nobles" | "clergy" | "administrators";
/** Classe d'un logement. `common` : les vieux quartiers, où tout le monde se mêle. */
export type HomeClass = "common" | "basic" | "artisan" | "advanced" | "scholarly" | "noble";
/** Quatre âges visibles d'une ville. */
export type CityStage = 1 | 2 | 3 | 4;
export type DistrictId = "residential" | "commercial" | "industrial" | "agricultural" | "military" | "research" | "royal" | "religious";
export type SpecialityId = "agricultural" | "commercial" | "industrial" | "mining" | "military" | "scientific" | "religious" | "administrative" | "frontier";
export type SiteRating = "excellent" | "good" | "average" | "poor" | "unsuitable";
export type SiteFactorId = "water" | "resources" | "terrain" | "elevation" | "climate" | "agriculture" | "defence" | "roads" | "strategy" | "settlements" | "trade";

export interface City {
  id: CityId;
  name: string;
  /** Rang de la case où la ville est bâtie. Son propriétaire est celui de la province. */
  tile: number;
  landId: ProvinceId;
  /** Fondée sur une terre vierge, ou ancienne ville du monde qui a reçu une administration. */
  origin: "founded" | "chartered";
  founded: number;
  /** Jour où les premiers habitants sont installés. */
  ready: number;
  people: Readonly<Record<PeopleId, number>>;
  /** Logements d'origine, avant tout chantier. */
  homes: number;
  /** Les notes suivantes vont de 0 à 100. */
  prosperity: number;
  satisfaction: number;
  stability: number;
  /** Habitants arrivés (ou partis) la dernière semaine. */
  moved: number;
  /** Dernière semaine où un besoin a manqué. */
  strained: number | null;
}

export type WorkId =
  | "workerHousing" | "residentialComplex" | "nobleResidence" | "habitatTower" | "protectedHousing" | "scholarsQuarter"
  | "royalMarket" | "tradeExchange" | "merchantQuarter" | "caravanserai" | "commercialPort" | "customsStation"
  | "resourceWorkshop" | "manufacturingComplex" | "crystalRefinery" | "energyFacility" | "automatedPlant"
  | "agriculturalEstate" | "greenhouse" | "hydroponics" | "irrigationNetwork" | "waterReservoir" | "grainStorage" | "restorationStation"
  | "atmosphericHarvester" | "undergroundExtraction" | "waterDistribution" | "waterRecycling"
  | "recruitmentGrounds" | "barracks" | "armory" | "vehicleAssembly" | "logisticsCenter" | "defensiveWorks"
  | "researchInstitute" | "academy" | "crystalLaboratory" | "computingCenter"
  | "templeOfNephar" | "grandSanctuary" | "royalMonument" | "ceremonialPlaza" | "mausoleum"
  | "governorResidence" | "administrativeComplex" | "provincialArchive" | "taxationOffice" | "regionalCenter"
  | "summField" | "summEstate" | "summIrrigation" | "summStorage" | "summResearch" | "protectedSummEstate"
  | "industrialHousing" | "artisanQuarter" | "technicalCenter" | "manufacturingSchool" | "agriculturalSettlement" | "agriculturalTraining" | "merchantGuild" | "tradeAcademy"
  | "university" | "governmentAcademy" | "militaryAcademy"
  | "summatFacility" | "summatRefinery" | "summatAuthority" | "summatStorage" | "summatLaboratory"
  // Ouvrages nés d'un âge de Nephar.
  | "hallOfLineages" | "dynasticMonument" | "hallOfMeasures" | "houseOfDiscovery" | "harmonicDistrict" | "crystalSpire";

export type WorkCategory = "residential" | "commercial" | "industrial" | "agricultural" | "water" | "military" | "scientific" | "religious" | "administrative" | "summ" | "summat";

/** Ce qu'un ouvrage donne à sa ville ou à l'empire, par niveau. */
export type WorkEffectId =
  /** Habitants logés. */
  | "housing" | "services" | "order" | "attraction"
  /** Pour cent de l'impôt, puis de toute la production de la ville. */
  | "tax" | "output"
  /** Caravanes que l'empire peut posséder ; sécurité et chargement des routes. */
  | "caravans" | "caravanSafety" | "caravanLoad" | "tradeIncome"
  | "research" | "manpower" | "defence" | "administration"
  /** Réserve de Summ et de Summat. */
  | "summStorage" | "summatStorage" | "summYield" | "summatOutput" | "control"
  /** Points de sol rendus chaque semaine ; pour cent d'eau économisée. */
  | "soil" | "waterThrift"
  | "foodStorage" | "waterStorage" | "crystalStorage";

export interface WorkDefinition {
  id: WorkId;
  category: WorkCategory;
  district: DistrictId;
  /** `tile` : l'ouvrage occupe sa propre case, visible sur la carte. */
  place: "city" | "tile";
  cost: ResourceAmounts;
  days: number;
  /** Monnaie et eau, par niveau et par semaine. */
  upkeep: number;
  water: number;
  max: number;
  jobs: Readonly<Partial<Record<PeopleId, number>>>;
  yields: ResourceAmounts;
  effects: Readonly<Partial<Record<WorkEffectId, number>>>;
  /** Habitants que l'ouvrage forme à un métier, par niveau. */
  trains: Readonly<Partial<Record<PeopleId, number>>>;
  unique: boolean;
  stage: CityStage;
  /** Ouvrage qui doit déjà exister dans la même ville. */
  after: WorkId | null;
}

export type PlantScale = "small" | "commercial" | "industrial" | "state";

/** Un ouvrage bâti par une ville, dans ses murs ou sur une case voisine. */
export interface Work {
  id: string;
  type: WorkId;
  /** Ville qui l'a bâti ; Memses compte comme une ville. */
  cityId: CityId;
  /** Case occupée ; nulle dans les murs. */
  tile: number | null;
  landId: ProvinceId;
  /** 0 tant que la première construction n'est pas finie. */
  level: number;
  project: { targetLevel: number; startDay: number; endDay: number } | null;
  /** Santé du sol, de 0 à 100 : elle ne compte que pour les cultures. */
  soil: number;
  /** Allure d'une usine de Summat ; nulle pour les autres ouvrages. */
  scale: PlantScale | null;
  paused: boolean;
}

export interface Cities {
  nextId: number;
  list: readonly City[];
  works: readonly Work[];
  /** Dernière semaine jouée par les cours étrangères, pour ne jamais bâtir deux fois. */
  week: number;
}

/* ---------- Routes posées sur la carte ---------- */

export type RoadKind = "track" | "reinforced" | "elevated" | "hover" | "cargo" | "express";
export type RoadUpgradeId = "surfaces" | "beacons" | "stations" | "maintenance" | "checkpoints" | "infrastructure";
/** État affiché : déduit des caravanes, de la guerre et de l'entretien. */
export type RoadState = "building" | "active" | "inactive" | "damaged" | "blockaded" | "abandoned";

export interface Road {
  id: string;
  /** Royaume qui l'a tracée. */
  ownerId: KingdomId;
  /** Tracé, case par case. */
  tiles: readonly number[];
  transport: TransportId;
  upgrades: readonly RoadUpgradeId[];
  /** De 0 à 100. */
  condition: number;
  built: number;
  ready: number;
  /** Dernier jour où une route commerciale s'en servait. */
  used: number;
  abandoned: boolean;
}

export interface Roads {
  nextId: number;
  list: readonly Road[];
}

/* ---------- Caravanes possédées ---------- */

export type CaravanMode = "dedicated" | "flexible";
export type CaravanStatus = "available" | "preparing" | "departing" | "travelling" | "loading" | "unloading" | "returning" | "disrupted" | "repairing" | "destroyed" | "completed";

/** Une caravane appartient à l'empire : elle sert une route, rentre à son dépôt et peut en servir une autre. */
export interface Caravan {
  id: string;
  /** Rang, pour la nommer. */
  ordinal: number;
  transport: TransportId;
  /** De 1 à 3. */
  level: number;
  condition: number;
  /** Ville où elle rentre. */
  depotId: SettlementId;
  mode: CaravanMode;
  routeId: string | null;
  trips: number;
  commissioned: number;
  /** Fin de la réparation en cours. */
  repairUntil: number | null;
  /** Jour du dernier retour, et jour de sa perte. */
  home: number | null;
  lost: number | null;
}

export interface Fleet {
  nextId: number;
  caravans: readonly Caravan[];
}

/* ---------- Summ et Summat ---------- */

export type SummRating = "exceptional" | "highly" | "suitable" | "marginal" | "unsuitable";
export type SummFactorId = "climate" | "temperature" | "soil" | "elevation" | "moisture" | "water" | "environment" | "technology" | "minerals";
export type SummatLaw = "legal" | "restricted" | "controlled" | "illegal" | "prohibited";
export type SummatPolicy = "monopoly" | "licensed" | "mixed" | "expansion" | "strict" | "quotas";
/** Ce que la couronne fait des réseaux privés. */
export type NetworkStance = "tolerate" | "watch" | "crackdown";
export type SummatOrigin = "official" | "licensed" | "merchants" | "network" | "state";
export type DemandFactorId = "population" | "wealth" | "cities" | "culture" | "availability" | "attitude" | "enforcement" | "shortage";

/** Délégation étrangère venue acheter du Summat. */
export interface Delegation {
  id: string;
  kingdomId: KingdomId;
  siteId: SettlementId;
  merchant: string;
  quantity: number;
  price: number;
  deliveries: number;
  interval: number;
  since: number;
  until: number;
}

export type SummatAffairId =
  | "agriculturalDiscovery" | "crystalShortage" | "merchantDelegation" | "prohibitionCrisis" | "smugglingScandal"
  | "diplomaticAccusation" | "industrialBreakthrough" | "merchantLobbying" | "stateRegulation";
export interface SummatAffair {
  id: string;
  kind: SummatAffairId;
  kingdomId: KingdomId | null;
  day: number;
  until: number;
}

export interface SummatWeek {
  summ: number;
  summat: number;
  crystals: number;
  domestic: number;
  exports: number;
  exported: number;
  leaked: number;
}

export interface Industry {
  nextId: number;
  policy: SummatPolicy;
  networks: NetworkStance;
  /** Jour du dernier changement de politique. */
  decided: number;
  /** Le Summat se vend-il dans l'empire ? */
  domestic: boolean;
  /** Livraisons officielles permises par saison, sous un régime de quotas. */
  quota: number;
  /** Cristaux que le Summat et les caravanes ne toucheront jamais. */
  reserves: { research: number; industry: number };
  laws: Readonly<Record<KingdomId, { status: SummatLaw; since: number }>>;
  delegations: readonly Delegation[];
  affairs: readonly SummatAffair[];
  /** Dernière semaine où chaque sorte d'affaire est survenue. */
  seen: Readonly<Partial<Record<SummatAffairId, number>>>;
  /** Réseaux clandestins qu'un royaume a démasqués : eux seuls paraissent sur la carte. */
  exposed: readonly { kingdomId: KingdomId; siteId: SettlementId; day: number }[];
  week: SummatWeek;
  history: readonly SummatWeek[];
  incidents: number;
}
