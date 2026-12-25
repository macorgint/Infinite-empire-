import type { ResourceId } from "./resources";

/** Ressources de l'empire que l'on peut vendre : elles restent dans les réserves ordinaires. */
export type BasicGood = Exclude<ResourceId, "gold" | "influence">;

/** Produits qui n'existent dans aucune réserve ordinaire : l'entrepôt marchand les garde. */
export type AdvancedGood =
  | "components" | "alloys" | "energyCells" | "equipment" | "medicines" | "provisions"
  | "rareMinerals" | "goldwork" | "textiles" | "resonators"
  | "armaments" | "reactorParts" | "prototypes" | "relics";
export type GoodId = BasicGood | AdvancedGood;
export type GoodClass = "basic" | "processed" | "luxury" | "restricted";

export type TransportId = "caravan" | "rail" | "hover" | "air";
