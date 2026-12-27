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
  // Décisions royales et vie de la dynastie.
  nobleExemption: { flat: { gold: -14 } },
  greatWorks: { percent: { stone: -10 }, satisfaction: 2 },
  holySeason: { satisfaction: 8 },
  newConduits: { flat: { water: 14 } },
  austerity: { upkeep: -30, satisfaction: -5 },
  resentment: { percent: { gold: -20 }, satisfaction: -3 },
  royalRest: { flat: { influence: -1 }, upkeep: 5 },
  schoolOfWells: { percent: { stone: 6 }, flat: { water: 6 } },
  openGranaries: { satisfaction: 9 },
  patrolledRoads: { percent: { gold: 15 } },
  mourning: { satisfaction: -4 },
  coronationJoy: { satisfaction: 9 },
  regencyCouncil: { percent: { gold: -15 }, satisfaction: -3 },
  contestedThrone: { percent: { gold: -20, stone: -10 }, satisfaction: -7 },
  goodVenture: { flat: { gold: 13 } },
  // Traces laissées par les récits.
  crystalGuild: { flat: { gold: 14 }, satisfaction: -3 },
  cleanLedgers: { percent: { gold: 8 }, upkeep: -5 },
  openRoads: { percent: { gold: 14 } },
  tariffWall: { percent: { gold: -14 } },
  greatEngine: { percent: { stone: 10 }, flat: { water: -4 } },
  greenCanals: { percent: { food: 8 } },
  newQuarter: { satisfaction: 3, flat: { food: -5 } },
  closedGates: { satisfaction: 2 },
  dividedHouse: { satisfaction: -3, flat: { influence: -0.5 } },
  ironWill: { satisfaction: -4, upkeep: -6 },
  summatStain: { percent: { gold: -7 } },
  burntHall: { satisfaction: -2, upkeep: 6 },
  watchedCourt: { flat: { gold: -5 }, satisfaction: -1 },
};

export const activeModifiers = ({ economy }: Campaign): readonly { id: ModifierId; effects: ModifierEffects }[] =>
  economy.modifiers.map(({ id }) => ({ id, effects: MODIFIERS[id] }));

/** Ajoute un effet daté ; un effet déjà présent est prolongé, jamais doublé. */
export function withModifier(campaign: Campaign, id: ModifierId, until: number | null): Campaign {
  const { economy } = campaign;
  const others = economy.modifiers.filter((modifier) => modifier.id !== id);
  return { ...campaign, economy: { ...economy, modifiers: [...others, { id, until }] } };
}
