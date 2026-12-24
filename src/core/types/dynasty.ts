export interface Trait {
  name: string;
  effect: string;
}

export type RulerStatId = "statecraft" | "stewardship" | "warfare" | "devotion" | "intrigue";

export interface Ruler {
  name: string;
  epithet: string;
  dynasty: string;
  birthYear: number;
  /** Année d'accession au trône. */
  accessionYear: number;
  /** De 0 à 100. */
  legitimacy: number;
  traits: readonly Trait[];
  /** De 0 à 20. */
  stats: Readonly<Record<RulerStatId, number>>;
}

export interface DynastyMember {
  id: string;
  name: string;
  role: string;
  birthYear: number;
  deathYear?: number;
  /** 0 : parents, 1 : génération régnante, 2 : enfants. */
  generation: 0 | 1 | 2;
  isRuler?: boolean;
  /** Rang dans l'ordre de succession, à partir de 1. */
  successionRank?: number;
  note: string;
}
