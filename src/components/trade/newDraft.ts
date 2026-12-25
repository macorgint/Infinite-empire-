import { homeTowns, siteAtCapital } from "@/core/trade";
import type { Campaign } from "@/core/types";
import type { RouteDraft } from "@/state/GameUiProvider";

/** Première étape d'une route : son départ se choisit, sauf quand l'empire n'a qu'une ville. */
export const newDraft = (campaign: Campaign): RouteDraft => {
  const home = siteAtCapital(campaign);
  return homeTowns(campaign).some(({ id }) => id !== home) ? { originId: null, siteId: null, picking: "origin" } : { originId: home, siteId: null, picking: "destination" };
};
