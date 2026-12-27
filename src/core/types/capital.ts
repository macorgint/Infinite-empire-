import type { Ages } from "./ages";
import type { Aims } from "./aims";
import type { Annals } from "./annals";
import type { Atlas } from "./atlas";
import type { Cities, Industry, Roads } from "./civilization";
import type { CounselState } from "./counsel";
import type { Difficulty } from "./difficulty";
import type { Dynasty } from "./dynasty";
import type { Economy } from "./economy";
import type { Boons } from "./empire";
import type { Exploration } from "./exploration";
import type { Families } from "./families";
import type { Realm } from "./geopolitics";
import type { Journal } from "./journal";
import type { Lineage } from "./lineage";
import type { Research, TechId } from "./research";
import type { ResourceAmounts, ResourceId, Stocks } from "./resources";
import type { Clock } from "./simulation";
import type { Intelligence, Mentor, Statecraft, Workforce } from "./statecraft";
import type { Story } from "./story";
import type { Covert, Trade } from "./trade";
import type { DevelopmentLevel, MineralStock, ProvinceId, TerrainType, WaterSource } from "./world";

export type BuildingCategory = "economic" | "infrastructure" | "royal" | "military";

export type BuildingType =
  | "estate"
  | "granary"
  | "quarry"
  | "market"
  | "workshop"
  | "warehouse"
  | "wells"
  | "irrigation"
  | "roads"
  | "reservoir"
  | "palace"
  | "administration"
  | "temple"
  | "training"
  | "walls"
  | "observatory"
  | "sunwell"
  | "foundry"
  | "infirmary";

/**
 * Ce qu'un bâtiment améliore. Les ressources sont une production par semaine ;
 * `farming`, `refining`, `trade`, `preservation`, `waterEfficiency`, `research` et `health` sont des pourcentages ; le reste, des points.
 */
export type EffectId =
  | ResourceId
  | "farming"
  | "refining"
  | "trade"
  | "preservation"
  | "goldStorage"
  | "foodStorage"
  | "waterStorage"
  | "stoneStorage"
  | "crystalStorage"
  | "housing"
  | "waterEfficiency"
  | "connectivity"
  | "administration"
  | "culture"
  | "readiness"
  | "security"
  | "prosperity"
  | "stability"
  | "research"
  | "health";

export type Effects = Readonly<Partial<Record<EffectId, number>>>;

/** Niveau de la capitale : elle n'est jamais une terre vierge. */
export type CapitalLevel = Exclude<DevelopmentLevel, 0>;

export type Requirement =
  | { kind: "capitalLevel"; level: CapitalLevel }
  | { kind: "building"; type: BuildingType; level: number }
  | { kind: "buildingCount"; count: number }
  | { kind: "technology"; id: TechId };

/** Règle d'un type de bâtiment. Son nom et sa description sont dans les textes de l'interface. */
export interface BuildingDefinition {
  type: BuildingType;
  category: BuildingCategory;
  /** Un seul exemplaire par ville. */
  unique: boolean;
  maxLevel: number;
  /** Coût et durée (en jours) du premier niveau. */
  cost: ResourceAmounts;
  days: number;
  /** Entretien en monnaie, par niveau et par semaine. */
  upkeep: number;
  /** Eau consommée, par niveau et par semaine. */
  waterUse: number;
  /** Effets gagnés à chaque niveau achevé. */
  effects: Effects;
  requires: readonly Requirement[];
}

/** Chantier en cours, daté en jours de jeu : la vitesse du temps n'y est pas inscrite. */
export interface Project {
  targetLevel: number;
  startDay: number;
  endDay: number;
}

export type ConstructionStatus = "building" | "upgrading" | "active";

export interface Building {
  id: string;
  type: BuildingType;
  /** 0 tant que la première construction n'est pas achevée. */
  level: number;
  /** Emplacement occupé dans la ville. */
  slot: number;
  project: Project | null;
}

/** Terres de la capitale, copiées du monde au début de la partie. */
export interface CapitalLand {
  fertility: number;
  minerals: readonly MineralStock[];
  water: { availability: number; source: WaterSource };
  terrain: TerrainType;
}

export interface Capital {
  provinceId: ProvinceId;
  level: CapitalLevel;
  population: number;
  land: CapitalLand;
  buildings: readonly Building[];
  /** Agrandissement de la ville elle-même. */
  expansion: Project | null;
  /** Effets durables des découvertes et des techniques, réunis en un seul endroit. */
  boons: Boons;
}

/** Partie en cours : tout ce qui change après la création du monde. JSON simple, prêt à sauvegarder. */
export interface Campaign {
  format: number;
  /** Monde auquel cette partie appartient. */
  worldSeed: string;
  /** Niveau choisi avant la partie. */
  difficulty: Difficulty;
  /** Jours écoulés depuis le début de la partie. */
  day: number;
  /** Sert à numéroter les bâtiments. */
  nextId: number;
  stocks: Stocks;
  capital: Capital;
  economy: Economy;
  dynasty: Dynasty;
  /** Grandes maisons, liens, éducations, mariages et intrigues. */
  families: Families;
  /** Vies, foyers, secrets, cours étrangères et unions de couronnes. */
  lineage: Lineage;
  realm: Realm;
  exploration: Exploration;
  research: Research;
  trade: Trade;
  covert: Covert;
  /** Villes et ouvrages de tous les royaumes. */
  cities: Cities;
  /** Routes posées sur les cases de la carte. */
  roads: Roads;
  /** Du Summ au Summat : politique, lois étrangères, acheteurs et affaires. */
  industry: Industry;
  /** Métiers de Memses, métiers encouragés et ordre de service. */
  workforce: Workforce;
  /** Blocs, accords de Summat et suspensions d'exportation. */
  statecraft: Statecraft;
  /** Récits en cours et conséquences qui durent. */
  story: Story;
  /** Âge de l'empire et des autres royaumes, institutions et monuments historiques. */
  ages: Ages;
  annals: Annals;
  counsel: CounselState;
  /** Agents, missions et réseaux. */
  intelligence: Intelligence;
  /** Leçons et aides déjà vues dans cette partie. */
  mentor: Mentor;
  /** Desseins à long terme, tirés de ce que la partie permet vraiment. */
  aims: Aims;
  /** Allure du temps. Le temps lui-même n'est écrit que dans `day`. */
  clock: Clock;
  /** Géographie du monde, gardée en mémoire seulement. */
  atlas: Atlas;
  journal: Journal;
}
