/** `gold` est la monnaie : le joueur la voit sous le nom choisi par `CURRENCY_NAME` dans les textes. */
export type ResourceId = "gold" | "food" | "water" | "stone" | "influence" | "crystals";

export type ResourceAmounts = Readonly<Partial<Record<ResourceId, number>>>;
export type Stocks = Readonly<Record<ResourceId, number>>;

export interface ResourceStock {
  id: ResourceId;
  quantity: number;
  /** Quantité maximale que l'empire peut stocker. */
  capacity: number;
  /** Rentrées et dépenses par semaine. */
  income: number;
  expenses: number;
}
