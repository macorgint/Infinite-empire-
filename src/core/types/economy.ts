import type { SeasonId } from "@/core/calendar";
import type { BuildingType, CapitalLevel } from "./capital";
import type { CourtModifierId } from "./dynasty";
import type { ResourceAmounts, ResourceId } from "./resources";
import type { DispatchCategory } from "./realm";
import type { TaleModifierId } from "./story";
import type { PowerId, SettlementId } from "./world";

/* ---------- Comptes d'une semaine ---------- */

/** Origine d'une ligne de compte, quand ce n'est pas un bâtiment. */
export type BaseSource =
  | "fields" | "cityWells" | "oldQuarry" | "veins" | "throne" | "heritage"
  | "taxes" | "crownLands" | "oreSales" | "tolls" | "tradeBonus" | "routes"
  | "season" | "morale" | "thirst" | "arrears" | "farming" | "refining"
  | "ruler" | "court" | "salaries"
  | "people" | "farms" | "industry" | "scribes" | "spoilage" | "evaporation"
  | "provinces" | "provinceCosts" | "armyPay" | "rations" | "tribute" | "reparations" | "merchants" | "nobles" | "embassies"
  | "boons" | "mines" | "research" | "caravans" | "workshops" | "customs"
  | "difficulty" | "understaffed" | "cities" | "cityNeeds" | "cityUpkeep" | "roadCare" | "summatWorks"
  | ModifierId;

export type LineSource = BuildingType | BaseSource;

/** Poste du compte. Les quatre derniers sont des dépenses, les autres des rentrées. */
export type LineGroup =
  | "base" | "building" | "bonus" | "tax" | "market" | "trade" | "other"
  | "consumption" | "maintenance" | "administration" | "loss";

export interface LedgerLine {
  resource: ResourceId;
  source: LineSource;
  group: LineGroup;
  /** Signé : une consommation est négative, un malus aussi. */
  amount: number;
}

export interface ResourceFlow {
  /** Production nette des malus, par semaine. */
  income: number;
  expenses: number;
  net: number;
  capacity: number;
  /** Quantité avant et après la semaine. */
  before: number;
  after: number;
  /** Besoin que les réserves n'ont pas pu couvrir. */
  unmet: number;
  /** Production perdue, faute de place. */
  overflow: number;
}

/** Raison d'un changement de population ou d'humeur, avec son poids. */
export interface Factor<Id extends string> {
  id: Id;
  points: number;
}

export type GrowthFactorId = "births" | "deaths" | "migration" | "health" | "employment" | "standards" | "freeHomes" | "prosperity" | "satisfaction" | "stability" | "crowding" | "foodShortage" | "waterShortage" | "limit";
/** Les quatre mouvements d'une population, en habitants par semaine. */
export interface Vitals { births: number; deaths: number; arrivals: number; departures: number }
export type SatisfactionFactorId =
  | "base" | "prosperity" | "culture" | "stability" | "taxes" | "reserves" | "crowding" | "foodShortage" | "waterShortage" | "arrears" | "standards"
  | "ruler" | "court" | "legitimacy" | "reputation" | "war" | "realm" | ModifierId;

export interface PopulationPlan {
  before: number;
  after: number;
  capacity: number;
  /** En pour cent par semaine. */
  rate: number;
  growth: readonly Factor<GrowthFactorId>[];
  /** Naissances, décès, arrivées et départs. Absent des bilans d'avant la version 16. */
  vitals?: Vitals;
  satisfaction: { before: number; after: number; target: number; factors: readonly Factor<SatisfactionFactorId>[] };
}

/** Tout ce que la semaine va produire. Le même calcul sert à la prévision et au passage du temps. */
export interface WeekPlan {
  week: number;
  season: SeasonId;
  lines: readonly LedgerLine[];
  flows: Readonly<Record<ResourceId, ResourceFlow>>;
  population: PopulationPlan;
}

/** Mouvements de monnaie décidés par le joueur pendant la semaine, déjà payés ou encaissés. */
export interface WeekBook {
  opening: number;
  sales: number;
  purchases: number;
  works: number;
  decrees: number;
  /** Armées, diplomatie et provinces. */
  realm: number;
  /** Événements et récompenses : solde signé. */
  fortune: number;
}

export type CompletionEvent =
  | { kind: "built" | "upgraded"; type: BuildingType; level: number }
  | { kind: "expanded"; level: CapitalLevel };

export interface WeekReport extends WeekPlan {
  book: WeekBook;
  completed: readonly CompletionEvent[];
}

/** Résumé d'une semaine passée, pour les graphiques. */
export interface WeekSummary {
  week: number;
  gold: number;
  income: number;
  expenses: number;
  population: number;
  satisfaction: number;
}

/* ---------- Politique ---------- */

export type TaxPolicy = "low" | "fair" | "high";
export type DecreeId = "rationing" | "harvestCall" | "corvee" | "festival" | "charter";
export type EventModifierId =
  | "hiddenSpring" | "rockfall" | "demandFood" | "demandStone" | "brokenChannels" | "merchantDebt" | "crystalVein" | "dustStorm"
  | "fairAudit" | "feast";
export type ModifierId = DecreeId | EventModifierId | CourtModifierId | TaleModifierId;

export interface ActiveModifier {
  id: ModifierId;
  /** Première semaine sans effet ; `null` si l'effet est définitif. */
  until: number | null;
}

/* ---------- Marché ---------- */

export type TradeGood = "food" | "water" | "stone" | "crystals";
export type PriceFactorId = "region" | "stock" | "balance" | "event" | "pressure";

export interface MarketState {
  /** Effet des ventes et achats passés sur le prix ; il s'efface avec le temps. */
  pressure: Readonly<Record<TradeGood, number>>;
  traded: Readonly<Record<TradeGood, { bought: number; sold: number }>>;
  history: Readonly<Record<TradeGood, readonly number[]>>;
}

/* ---------- Commerce futur ---------- */

/** Caravane, conduite ou accord : prévu pour une phase suivante, aucune route n'est encore créée. */
export interface TradeRoute {
  id: string;
  kind: "province" | "independent" | "foreign";
  from: SettlementId;
  to: SettlementId;
  partner: PowerId | null;
  exports: ResourceAmounts;
  imports: ResourceAmounts;
  /** Revenu hebdomadaire en monnaie. */
  revenue: number;
  /** De 0 à 100. */
  risk: number;
  status: "planned" | "active" | "interrupted";
}

/* ---------- Événements et objectifs ---------- */

export type EconomicEventId =
  | "harvest" | "spring" | "caravan" | "rockfall" | "foodDemand" | "stoneDemand" | "channels" | "investor" | "vein" | "pilgrims"
  | "dustStorm" | "newcomers" | "vault" | "audit";

export interface EventChoice {
  id: string;
  cost?: ResourceAmounts;
  gain?: ResourceAmounts;
  residents?: number;
  modifiers?: readonly { id: EventModifierId; weeks: number | null }[];
}

export interface EconomicEvent {
  id: EconomicEventId;
  category: DispatchCategory;
  tone: "good" | "bad" | "offer";
  once?: boolean;
  choices: readonly EventChoice[];
}

export type ObjectiveId =
  | "firstWorks" | "deepWater" | "firstTrade" | "fullFields" | "quarryWork" | "bigGranary" | "crystalStock"
  | "secondCity" | "steadyBooks" | "growingCity" | "happyCity" | "waterReserve" | "channels" | "prosperity"
  | "royalCity" | "richTreasury" | "greatCity" | "weeklyIncome" | "eternalCity";
export type ObjectiveTier = "short" | "medium" | "long";

/* ---------- État sauvegardé ---------- */

export type GuideStep = "resources" | "buildings" | "needs" | "treasury" | "market" | "cycle";

export interface Economy {
  /** De 0 à 100. */
  satisfaction: number;
  tax: TaxPolicy;
  /** Semaines de pénurie d'affilée. */
  streaks: Readonly<Record<"food" | "water" | "gold", number>>;
  /** Production des ouvrages d'avant l'économie, pour qu'une ancienne partie ne commence pas en crise. */
  heritage: ResourceAmounts;
  modifiers: readonly ActiveModifier[];
  market: MarketState;
  routes: readonly TradeRoute[];
  book: WeekBook;
  /** Chantiers achevés depuis le début de la semaine, pour son bilan. */
  finished: readonly CompletionEvent[];
  /** Événement qui attend une réponse. */
  event: EconomicEventId | null;
  eventLog: readonly { id: EconomicEventId; week: number }[];
  completed: readonly ObjectiveId[];
  counters: { trades: number; surplusWeeks: number };
  report: WeekReport | null;
  history: readonly WeekSummary[];
  guide: { seen: readonly GuideStep[]; hidden: boolean };
}
