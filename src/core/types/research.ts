import type { BuildingType } from "./capital";
import type { AgeId } from "./ages";
import type { WorkId } from "./civilization";
import type { CharacterId } from "./dynasty";
import type { Boons } from "./empire";
import type { MysteryId } from "./exploration";
import type { UnitId } from "./geopolitics";
import type { AdvancedGood, TransportId } from "./trade";

export type TechBranch =
  | "energy" | "materials" | "transport" | "agriculture" | "military" | "arms" | "armoured" | "medicine" | "computing" | "archaeology" | "architecture" | "space" | "heritage";

export type TechId =
  | "solarCollection" | "crystalCells" | "atmosphericEnergy" | "powerGrid" | "crystalConversion" | "experimentalReactors"
  | "ceramicAlloys" | "mineralProcessing" | "adaptiveMaterials" | "crystalFabrication" | "selfRepair" | "livingForges"
  | "autonomousCargo" | "desertRail" | "hoverTransport" | "magneticTransit" | "atmosphericFlight"
  | "precisionIrrigation" | "waterHarvesting" | "climateFarming" | "desalination" | "aquiferCare" | "desertRestoration"
  | "protectiveArmour" | "reconDrones" | "siegeEngineering" | "energyShields" | "energyWeapons" | "strategicDefence"
  | "diagnostics" | "regeneration" | "adaptation" | "genetics" | "syntheticOrgans"
  | "predictiveAdministration" | "scientificSimulation" | "imperialNetworks" | "autonomousIndustry" | "strategicIntelligence" | "councilOfVoices"
  | "materialAnalysis" | "ancientEngineering" | "forgottenInfrastructure" | "preDynasticArchives" | "lostEnergy"
  | "climateBuildings" | "monumentalEngineering" | "urbanNetworks" | "selfSustainingCity"
  | "focusedLight" | "pulseSystems" | "resonanceWeapons" | "mirrorShields"
  | "compositePlates" | "hoverArmour" | "walkerEngineering" | "sentinelPlatforms" | "adaptiveShells"
  | "modularWeapons" | "reinforcedWorks"
  | "tacticalPrediction" | "battlefieldCoordination" | "droneNetworks"
  | "supplyNetworks" | "guidedConvoys" | "expeditionaryLogistics"
  | "battlefieldMedicine" | "medicalNetworks"
  | "crystalResonance" | "lostNepharianEngineering" | "precursorTechnology"
  | "desertAgriculture" | "summCultivation" | "summYieldOptimization"
  | "advancedStorage" | "crystalSummInteraction" | "summatProcessing" | "industrialRefining" | "qualityControl" | "commercialDistribution"
  | "orbitalObservation" | "longRangeExploration" | "deepSpaceSignals" | "orbitalInfrastructure"
  | "genealogicalArchives" | "monumentalGeometry" | "provincialCodes" | "openScholarship" | "harmonicPlanning" | "crystalHarmony";

export type TechTier = 1 | 2 | 3 | 4 | 5;

/** Ce qu'une technique ouvre, en plus de ses effets durables. */
export type TechUnlock =
  | { kind: "building"; type: BuildingType }
  /** Un niveau de plus au-delà du maximum ordinaire. */
  | { kind: "level"; type: BuildingType }
  | { kind: "unit"; unit: UnitId }
  | { kind: "good"; good: AdvancedGood }
  | { kind: "transport"; transport: TransportId }
  /** Ouvrage d'une ville ou de ses terres. */
  | { kind: "work"; work: WorkId }
  /** Pouvoir militaire nouveau : une façon d'agir, pas un chiffre. */
  | { kind: "power"; power: MilitaryPower };

export type MilitaryPower = "forecast" | "fieldHospital" | "supplyDepots" | "breachCharges" | "convoyGuard" | "rearguard" | "quickMuster";

/** Règle d'une technique. Son nom et son histoire sont dans les textes de l'interface. */
export interface Technology {
  id: TechId;
  branch: TechBranch;
  tier: TechTier;
  /** Rang dans sa branche, quand deux techniques partagent le même âge. */
  lane: 0 | 1 | 2;
  requires: readonly TechId[];
  /** Mystère qu'il faut avoir étudié sur place : aucun laboratoire ne le remplace. */
  mystery: MysteryId | null;
  /** Âge de Nephar avant lequel personne n'y songe. */
  age: AgeId | null;
  boons: Boons;
  unlocks: readonly TechUnlock[];
}

export type Funding = "lean" | "steady" | "generous";

export interface Research {
  /** Techniques acquises, avec le jour. */
  done: readonly { id: TechId; day: number }[];
  current: TechId | null;
  /** Recherches qui suivront d'elles-mêmes. */
  queue: readonly TechId[];
  /** Points déjà gagnés par chaque recherche commencée : en changer n'efface rien. */
  progress: Readonly<Partial<Record<TechId, number>>>;
  /** Savants affectés aux travaux. */
  team: readonly CharacterId[];
  funding: Funding;
  /** Savoir du terrain qui attend d'être exploité. */
  insight: number;
}
