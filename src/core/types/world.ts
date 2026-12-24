import type { ResourceId } from "./resources";

export type ProvinceId = string;
export type SettlementId = string;

export type ProvinceType =
  | "heartland"
  | "delta"
  | "valley"
  | "mountains"
  | "desert"
  | "coast";

export type SettlementType =
  | "capital"
  | "city"
  | "town"
  | "port"
  | "fortress"
  | "mine"
  | "oasis";

/** Statut d'un territoire vis-à-vis de l'empire du joueur. */
export type OwnershipStatus = "imperial" | "vassal" | "rival";

/** De 1 (fondation) à 5 (merveille). */
export type DevelopmentLevel = 1 | 2 | 3 | 4 | 5;

export interface Point {
  x: number;
  y: number;
}

export interface Ownership {
  status: OwnershipStatus;
  /** Nom de la maison ou du souverain qui tient le territoire. */
  holder: string;
}

export interface Province {
  id: ProvinceId;
  name: string;
  type: ProvinceType;
  description: string;
  population: number;
  mainResource: ResourceId;
  development: DevelopmentLevel;
  ownership: Ownership;
  /** Point d'ancrage du territoire sur la carte. */
  seed: Point;
  /** Position du nom sur la carte. */
  label: Point;
}

export interface Settlement {
  id: SettlementId;
  provinceId: ProvinceId;
  name: string;
  type: SettlementType;
  description: string;
  population: number;
  mainResource: ResourceId;
  development: DevelopmentLevel;
  position: Point;
}

export type Selection =
  | { kind: "province"; id: ProvinceId }
  | { kind: "settlement"; id: SettlementId };
