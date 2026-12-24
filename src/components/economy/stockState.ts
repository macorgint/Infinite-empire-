import { NEARLY_FULL } from "@/core/economy";
import type { ResourceStock } from "@/core/types";

export type StockState = "short" | "low" | "full" | "nearlyFull";

const FORESIGHT = 6;

/** Signale une réserve qui demande l'attention du joueur, ou `null` si tout va bien. */
export function shortageOf({ quantity, capacity, income, expenses }: ResourceStock): StockState | null {
  const net = income - expenses;
  if (net < 0 && quantity + net < 0) return "short";
  if (net < 0 && quantity / -net < FORESIGHT) return "low";
  if (net > 0 && quantity >= capacity) return "full";
  return net > 0 && quantity >= capacity * NEARLY_FULL ? "nearlyFull" : null;
}
