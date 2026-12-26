import type { ResourceId } from "./resources";
import type { DepositKind, LandmarkKind, ProvinceId, RegionId, RegionKind, SettlementType, TileLayers } from "./world";

/** Lieu de la carte qu'une expédition peut trouver ou étudier. */
export interface Site {
  /** Identifiant du lieu dans le monde : ville, gisement ou lieu remarquable. */
  id: string;
  kind: "settlement" | "deposit" | "landmark";
  type: SettlementType | DepositKind | LandmarkKind;
  name: string;
  tile: number;
  provinceId: ProvinceId;
  /** Vaut pour un gisement ; 0 sinon. */
  richness: number;
  mainResource: ResourceId | null;
}

/**
 * Géographie utile aux règles du jeu, lue une fois dans le monde. Elle accompagne la partie en
 * mémoire mais n'est jamais sauvegardée : le monde suffit à la refaire.
 */
export interface Atlas {
  /** Province de chaque case ; nul en mer et dans le voile. */
  provinces: readonly (ProvinceId | null)[];
  /** Jours pour traverser chaque case ; 0 quand elle est infranchissable. */
  costs: readonly number[];
  roads: readonly boolean[];
  /** Danger du terrain, de 0 à 10. */
  hazards: readonly number[];
  regions: readonly { id: RegionId; kind: RegionKind; name: string | null }[];
  /** Rang de région de chaque case. */
  regionOf: readonly number[];
  sites: Readonly<Record<string, Site>>;
  /** Lieux posés sur chaque case qui en porte. */
  sitesAt: Readonly<Record<number, readonly string[]>>;
  capitalTile: number;
  /** Couches du monde, lues telles quelles : le sol d'une ville ou d'un champ s'y juge. */
  ground: Pick<TileLayers, "biome" | "landform" | "elevation" | "water" | "fertility" | "rainfall" | "temperature">;
  /** Géographie d'avant les villes et les routes de la partie ; nulle quand rien ne s'y ajoute. */
  base: Atlas | null;
}
