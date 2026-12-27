import { TRADE_GOODS } from "@/core/economy/resources";
import { knows } from "@/core/research/effects";
import { techForGood } from "@/core/research/technologies";
import type { AdvancedGood, BasicGood, Campaign, GoodClass, GoodId, ResourceAmounts, TechId } from "@/core/types";

export interface GoodDefinition {
  class: GoodClass;
  /** Valeur de référence d'une unité, en monnaie. */
  value: number;
  /** Place qu'une unité prend dans une caravane. */
  bulk: number;
}
const good = (kind: GoodClass, value: number, bulk: number): GoodDefinition => ({ class: kind, value, bulk });

/** Toutes les marchandises. Les ressources de base gardent leur prix du Marché royal. */
export const CATALOGUE: Readonly<Record<GoodId, GoodDefinition>> = {
  food: good("basic", 0.6, 1), water: good("basic", 0.6, 1), stone: good("basic", 0.9, 1.4), crystals: good("basic", 40, 8),
  components: good("processed", 9, 5), alloys: good("processed", 26, 8), energyCells: good("processed", 34, 8), equipment: good("processed", 18, 7), medicines: good("processed", 22, 5), provisions: good("processed", 4, 2.5),
  rareMinerals: good("luxury", 30, 6), goldwork: good("luxury", 40, 5), textiles: good("luxury", 14, 4), resonators: good("luxury", 85, 10),
  armaments: good("restricted", 45, 9), reactorParts: good("restricted", 140, 18), prototypes: good("restricted", 110, 12), relics: good("restricted", 220, 14),
  summ: good("processed", 9, 3), summat: good("luxury", 76, 4),
};
export const GOOD_IDS = Object.keys(CATALOGUE) as GoodId[];
export const GOOD_CLASSES: readonly GoodClass[] = ["basic", "processed", "luxury", "restricted"];
export const isBasic = (id: GoodId): id is BasicGood => (TRADE_GOODS as readonly GoodId[]).includes(id);
export const ADVANCED_GOODS = GOOD_IDS.filter((id): id is AdvancedGood => !isBasic(id));

/** Les marchands de Memphis achètent sans voyage ni risque, mais moins cher que l'étranger. */
export const HOME_SHARE = 0.78;

/** Ce qu'un atelier fabrique en une semaine, et ce qu'il consomme. */
export interface Recipe {
  output: number;
  input: ResourceAmounts;
}
export const RECIPES: Readonly<Partial<Record<AdvancedGood, Recipe>>> = {
  components: { output: 6, input: { stone: 30 } },
  provisions: { output: 14, input: { food: 40, water: 10 } },
  textiles: { output: 5, input: { food: 25, water: 25 } },
  goldwork: { output: 2, input: { gold: 36 } },
  equipment: { output: 6, input: { stone: 40, gold: 18 } },
  medicines: { output: 5, input: { food: 35, water: 20, crystals: 0.4 } },
  alloys: { output: 4, input: { stone: 60 } },
  energyCells: { output: 3, input: { crystals: 1, water: 10 } },
  resonators: { output: 1.5, input: { crystals: 1, gold: 15 } },
  armaments: { output: 3, input: { stone: 40, gold: 30 } },
  reactorParts: { output: 1, input: { crystals: 1.2, stone: 40 } },
  prototypes: { output: 1.2, input: { crystals: 1.2, gold: 25 } },
};
export const CRAFTED = Object.keys(RECIPES) as AdvancedGood[];

/** Technique qu'il faut maîtriser pour fabriquer ce produit ; nulle quand le savoir des artisans suffit. */
export const techNeeded = (id: AdvancedGood): TechId | null => techForGood(id);
export function canCraft({ research }: Pick<Campaign, "research">, id: AdvancedGood): boolean {
  const tech = techNeeded(id);
  return RECIPES[id] !== undefined && (tech === null || knows(research, tech));
}

const tenth = (value: number) => Math.round(value * 10) / 10;
export const heldOf = ({ stocks, trade }: Pick<Campaign, "stocks" | "trade">, id: GoodId): number => (isBasic(id) ? stocks[id] : (trade.goods[id] ?? 0));

/** Ajoute (ou retire) une marchandise, là où elle se garde : les ressources dans les réserves, le reste à l'entrepôt. */
export function moveGood(campaign: Campaign, id: GoodId, quantity: number): Campaign {
  const after = tenth(Math.max(0, heldOf(campaign, id) + quantity));
  return isBasic(id) ? { ...campaign, stocks: { ...campaign.stocks, [id]: after } } : { ...campaign, trade: { ...campaign.trade, goods: { ...campaign.trade.goods, [id]: after } } };
}
