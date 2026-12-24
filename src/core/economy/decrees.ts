import { weekOf } from "@/core/calendar";
import type { Campaign, DecreeId, ResourceAmounts, TaxPolicy } from "@/core/types";
import { missingFor, spend } from "./inventory";
import { withModifier } from "./modifiers";

export interface DecreeDefinition {
  id: DecreeId;
  cost: ResourceAmounts;
  weeks: number;
}

/** Décisions temporaires, payées surtout en influence. Leurs effets sont dans `modifiers.ts`. */
export const DECREES: readonly DecreeDefinition[] = [
  { id: "rationing", cost: { influence: 12 }, weeks: 6 },
  { id: "harvestCall", cost: { influence: 20 }, weeks: 6 },
  { id: "corvee", cost: { influence: 20 }, weeks: 6 },
  { id: "festival", cost: { influence: 10, gold: 80, food: 250 }, weeks: 5 },
  { id: "charter", cost: { influence: 25 }, weeks: 6 },
];
export const MAX_DECREES = 2;

const byId = new Map(DECREES.map((decree) => [decree.id, decree]));
export const decreeDefinition = (id: DecreeId): DecreeDefinition => byId.get(id)!;
const isDecree = (id: string): id is DecreeId => byId.has(id as DecreeId);

export type DecreeRefusal = { reason: "active" } | { reason: "council" } | { reason: "resources"; missing: ResourceAmounts };
export type DecreeResult = { ok: true; campaign: Campaign } | { ok: false; refusal: DecreeRefusal };

export function checkDecree({ economy, stocks }: Campaign, id: DecreeId): DecreeRefusal | null {
  const active = economy.modifiers.filter((modifier) => isDecree(modifier.id));
  if (active.some((modifier) => modifier.id === id)) return { reason: "active" };
  if (active.length >= MAX_DECREES) return { reason: "council" };
  const missing = missingFor(stocks, decreeDefinition(id).cost);
  return missing && { reason: "resources", missing };
}

export function orderDecree(campaign: Campaign, id: DecreeId): DecreeResult {
  const refusal = checkDecree(campaign, id);
  if (refusal) return { ok: false, refusal };
  const { cost, weeks } = decreeDefinition(id);
  return { ok: true, campaign: withModifier(spend(campaign, cost, "decrees"), id, weekOf(campaign.day) + weeks) };
}

/** L'impôt se change librement ; l'humeur des habitants, elle, met des semaines à suivre. */
export const setTax = (campaign: Campaign, tax: TaxPolicy): Campaign => ({ ...campaign, economy: { ...campaign.economy, tax } });
