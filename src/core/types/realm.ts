import type { CultureId, Selection, SettlementId } from "./world";

export type ViewId =
  | "map"
  | "capital"
  | "provinces"
  | "economy"
  | "dynasty"
  | "military"
  | "diplomacy"
  | "chronicle";

/** Date écrite dans la chronique ; la date courante vient de `core/calendar`. */
export interface CalendarDate {
  year: number;
  season: string;
}

export type DispatchCategory = "court" | "trade" | "war" | "works" | "omen";

/** Ce que l'interface ouvre quand le joueur choisit une dépêche. */
export type DispatchTarget =
  | { kind: "selection"; selection: Selection }
  | { kind: "view"; view: ViewId };

export interface Dispatch {
  id: string;
  category: DispatchCategory;
  title: string;
  body: string;
  urgent?: boolean;
  target: DispatchTarget;
}

export interface Monument {
  name: string;
  description: string;
  /** De 0 à 100. */
  progress: number;
  seasonsLeft: number;
}

export interface Army {
  id: string;
  name: string;
  commander: string;
  strength: number;
  maxStrength: number;
  /** De 0 à 100. */
  morale: number;
  stationedAt: SettlementId;
  orders: string;
}

export interface ForeignPower {
  id: string;
  culture: CultureId;
  name: string;
  ruler: string;
  stance: "friendly" | "neutral" | "hostile";
  /** De -100 à 100. */
  opinion: number;
  treaties: readonly string[];
  note: string;
}

export interface ChronicleEntry {
  id: string;
  date: CalendarDate;
  category: DispatchCategory;
  title: string;
  text: string;
}
