import type { BuildingType } from "./capital";
import type { WorkId } from "./civilization";
import type { KingdomId } from "./geopolitics";
import type { TechId } from "./research";

/* ---------- Âges de Nephar ---------- */

export type AgeId = "firstCrowns" | "greatDynasties" | "monumentalExpansion" | "imperialConsolidation" | "scientificAwakening" | "advancedCivilization" | "crystalRenaissance";

/** Institution fondée au seuil d'un âge. Une seule par âge, et pour toujours. */
export type InstitutionId =
  | "councilOfHouses" | "crownCourt" | "scribalOrder" | "guildOfMasons" | "sacredEnclosures" | "royalRoads" | "provincialGovernors" | "codeOfLaws" | "standingHost"
  | "freeAcademies" | "royalLaboratories" | "militarySciences" | "civicAssemblies" | "grandMarkets" | "hiddenService" | "crystalConcord" | "eternalArchive" | "radiantGuard";

/** Ce que l'empire doit être devenu. Chaque mesure se lit dans la partie elle-même. */
export type AgeMeasure =
  | "maturity" | "techs" | "keyTechs" | "people" | "cities" | "lands" | "works" | "calm" | "order" | "legitimacy" | "line"
  | "army" | "treaties" | "routes" | "discoveries" | "monuments" | "prestige" | "knowledge" | "houses";

/** Ce qui a vraiment marqué l'empire pendant un âge. */
export type HistoricPath = "military" | "scholarly" | "diplomatic" | "commercial" | "builder" | "dynastic" | "balanced";

export interface AgeRecord {
  id: AgeId;
  /** Semaine de la proclamation. */
  week: number;
  /** Nulle tant que le trône n'a pas choisi : un âge reconnu d'une ancienne partie attend encore la sienne. */
  institution: InstitutionId | null;
  /** Voie que l'empire a suivie jusqu'à ce seuil. */
  path: HistoricPath | null;
  /** Âge déduit de l'état d'une ancienne partie, et non proclamé. */
  inferred: boolean;
  /** Souverain qui l'a proclamé. */
  ruler: string | null;
}

/** Un vieil ouvrage devenu symbole. `ref` est le numéro de l'ouvrage ou du bâtiment. */
export interface HistoricMonument {
  ref: string;
  type: WorkId | BuildingType;
  place: string;
  week: number;
}

export interface CourtAge {
  id: AgeId;
  since: number;
}

export interface Ages {
  /** Du premier âge à celui d'aujourd'hui. */
  log: readonly AgeRecord[];
  monuments: readonly HistoricMonument[];
  /** Âge de chaque royaume étranger. */
  courts: Readonly<Record<KingdomId, CourtAge>>;
  /** Dernier âge dont le trône a appris qu'il était à sa portée. */
  heralded: AgeId | null;
}

export interface AgeNeed {
  id: AgeMeasure;
  /** Un socle est exigé ; une voie peut être remplacée par une autre. */
  kind: "foundation" | "path";
  value: number;
  target: number;
  met: boolean;
  /** Techniques exigées par leur nom. */
  techs?: readonly TechId[];
}
