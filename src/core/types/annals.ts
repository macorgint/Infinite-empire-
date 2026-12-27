import type { LegacyId } from "./story";

export type AnnalCategory = "dynastic" | "military" | "diplomacy" | "economy" | "construction" | "technology" | "political" | "ages" | "marriages" | "succession" | "characters";

/** Mesures de l'empire à un instant du règne. */
export interface ReignMeasure {
  lands: number;
  cities: number;
  techs: number;
  summat: number;
  /** Traces de décisions encore vives. */
  legacies: readonly LegacyId[];
}

/** Seuil franchi pour la première fois : `mesure|valeur`. */
export type MilestoneKind = "summat" | "lands" | "people" | "cities";

export interface Annals {
  /** Dernière note du registre déjà lue par l'historien. */
  lastNote: number;
  /** Semaine de ses premières lignes ; nulle tant qu'il n'a pas commencé. */
  since: number | null;
  /** Unités de Summat produites depuis `since`. */
  summat: number;
  milestones: readonly string[];
  marks: Readonly<Record<string, { opening: ReignMeasure | null; closing: ReignMeasure | null }>>;
}
