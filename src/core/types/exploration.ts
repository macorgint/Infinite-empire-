import type { DepositId, ProvinceId } from "./world";

/** Ce que le joueur voit d'une province : ses armées, seulement sa géographie, ou rien. */
export type Visibility = "visible" | "discovered" | "unknown";

/** Connaissance du monde. Le relief et les royaumes sont sur les cartes ; les richesses rares se cherchent. */
export interface Exploration {
  /** Provinces dont la géographie est connue ; nul quand tout le monde connu est cartographié. */
  charted: readonly ProvinceId[] | null;
  /** Provinces parcourues : leurs gisements rares et leurs lieux cachés sont révélés pour toujours. */
  surveyed: readonly ProvinceId[];
  /** Gisements épuisés. */
  exhausted: readonly DepositId[];
}
