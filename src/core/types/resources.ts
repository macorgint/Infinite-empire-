export type ResourceId = "gold" | "food" | "stone" | "influence" | "crystals";

export interface ResourceStock {
  id: ResourceId;
  quantity: number;
  /** Quantité maximale que l'empire peut stocker. */
  capacity: number;
  /** Rentrées et dépenses par saison. */
  income: number;
  expenses: number;
}
