import type { Campaign, ModifierId, ResourceAmounts, TradeGood } from "@/core/types";

/** Effet d'un décret ou d'un événement, tant qu'il dure. */
export interface ModifierEffects {
  /** Production, en pour cent. Pour la monnaie, seuls le marché et le commerce changent. */
  percent?: ResourceAmounts;
  /** Production fixe par semaine. */
  flat?: ResourceAmounts;
  satisfaction?: number;
  /** Eau bue par les habitants, en pour cent. */
  drinking?: number;
  /** Entretien des bâtiments, en pour cent. */
  upkeep?: number;
  /** Prix du marché, en pour cent. */
  price?: Readonly<Partial<Record<TradeGood, number>>>;
}

export const MODIFIERS: Readonly<Record<ModifierId, ModifierEffects>> = {
  rationing: { drinking: -25, satisfaction: -6 },
  harvestCall: { percent: { food: 25, stone: -15 } },
  corvee: { percent: { stone: 40, food: -10 } },
  festival: { satisfaction: 14 },
  charter: { percent: { gold: 30 } },
  hiddenSpring: { flat: { water: 18 } },
  rockfall: { percent: { stone: -40 } },
  demandFood: { price: { food: 40 } },
  demandStone: { price: { stone: 40 } },
  brokenChannels: { percent: { food: -20 } },
  merchantDebt: { flat: { gold: -20 } },
  crystalVein: { flat: { crystals: 0.6 } },
  dustStorm: { percent: { water: -15 } },
  fairAudit: { upkeep: -30 },
  feast: { satisfaction: 10 },
};

export const activeModifiers = ({ economy }: Campaign): readonly { id: ModifierId; effects: ModifierEffects }[] =>
  economy.modifiers.map(({ id }) => ({ id, effects: MODIFIERS[id] }));

/** Ajoute un effet daté ; un effet déjà présent est prolongé, jamais doublé. */
export function withModifier(campaign: Campaign, id: ModifierId, until: number | null): Campaign {
  const { economy } = campaign;
  const others = economy.modifiers.filter((modifier) => modifier.id !== id);
  return { ...campaign, economy: { ...economy, modifiers: [...others, { id, until }] } };
}
