import type { CharacterId } from "./dynasty";
import type { ResourceAmounts } from "./resources";
import type { DepositId, ProvinceId } from "./world";

/** Ce que le joueur voit d'une province ou d'une case : ce qui s'y passe, seulement sa géographie, ou rien. */
export type Visibility = "visible" | "discovered" | "unknown";

/** Comment une terre a été connue. */
export type ChartedBy = "home" | "patrol" | "envoy" | "expedition" | "archive";
export interface TileRecord {
  day: number;
  by: CharacterId | null;
  how: ChartedBy;
}

/* ---------- Expéditions ---------- */

export type ExplorerRole = "royalExplorer" | "cartographer" | "desertScout" | "archaeologist" | "researcher" | "reconnaissance";
/** Dresser une carte, chercher des gisements, étudier un lieu, observer un royaume, ou rapporter ce qu'un mystère garde. */
export type ExpeditionGoal = "chart" | "prospect" | "study" | "scout" | "recover";
export type EscortId = "none" | "guides" | "guards" | "company";
export type SupplyId = "light" | "standard" | "ample" | "equipped";
export type RiskLevel = "low" | "moderate" | "high" | "extreme";
export type TroubleId = "storm" | "thirst" | "raiders" | "illness" | "trespass" | "lostTrail";

export interface ExpeditionReport {
  day: number;
  tile: number;
  /** `site` : lieu trouvé ; `mystery` : étape d'un mystère ; `trouble` : incident ; `turned` : demi-tour forcé. */
  kind: "left" | "province" | "site" | "mystery" | "trouble" | "arrived" | "studied" | "turned" | "back";
  detail: string | null;
}

export interface Expedition {
  id: string;
  leaderId: CharacterId;
  role: ExplorerRole;
  goal: ExpeditionGoal;
  escort: EscortId;
  supplies: SupplyId;
  /** Lieu visé, quand l'objectif en demande un. */
  siteId: string | null;
  start: number;
  /** Cases de l'aller, départ compris, et jour d'arrivée sur chacune. */
  path: readonly number[];
  arrivals: readonly number[];
  /** Rang de la dernière case atteinte. */
  step: number;
  workUntil: number;
  returnDay: number;
  stage: "outbound" | "working" | "returning" | "back";
  /** De 0 à 100, tel qu'il a été annoncé au départ. */
  risk: number;
  troubles: number;
  charted: number;
  found: readonly string[];
  gains: ResourceAmounts;
  prestige: number;
  insight: number;
  reports: readonly ExpeditionReport[];
}

/* ---------- Découvertes ---------- */

export type DiscoveryKind = "geographical" | "historical" | "scientific" | "strategic";
export interface Discovery {
  /** Identifiant du lieu dans le monde. */
  siteId: string;
  day: number;
  by: CharacterId | null;
  expeditionId: string | null;
  /** Jour où une expédition l'a étudié à fond. */
  studied: number | null;
}

/** Gisement ouvert par le joueur : il donne chaque semaine tant que la terre lui appartient. */
export interface Mine {
  depositId: DepositId;
  opened: number;
}

/* ---------- Mystères ---------- */

export type MysteryId = "buriedComplex" | "ancientEngine" | "sunkenCity" | "silentMonument" | "sealedArchive" | "lostRoads";
export type MysteryStage = "hidden" | "rumoured" | "located" | "investigated" | "recovered" | "settled";
export type MysteryChoice = "exploit" | "preserve" | "study";
export interface Mystery {
  id: MysteryId;
  siteId: string;
  stage: MysteryStage;
  /** Jour de la dernière étape. */
  day: number;
  choice: MysteryChoice | null;
}

/** Connaissance du monde. Les royaumes sont connus de nom ; leurs terres et leurs richesses se découvrent. */
export interface Exploration {
  nextId: number;
  /** Une entrée par case : 0 pour l'inconnu, sinon le rang (à partir de 1) de sa fiche dans `records`. */
  tiles: readonly number[];
  records: readonly TileRecord[];
  /** Provinces parcourues : leurs gisements rares et leurs lieux cachés sont révélés pour toujours. */
  surveyed: readonly ProvinceId[];
  /** Gisements épuisés. */
  exhausted: readonly DepositId[];
  expeditions: readonly Expedition[];
  discoveries: readonly Discovery[];
  mines: readonly Mine[];
  mysteries: readonly Mystery[];
  /** Voyages menés à bien par chaque explorateur. */
  journeys: Readonly<Record<CharacterId, number>>;
}
