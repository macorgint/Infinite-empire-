"use client";

import { thisWeek } from "@/core/realm";
import type { KingdomId } from "@/core/types";
import { kingdomColor } from "@/game/map/mapPlan";
import { useCampaign } from "@/state/CampaignProvider";
import { useWorld } from "@/state/WorldProvider";

/** Le royaume vivant et les ordres que l'on peut y donner. */
export function useRealm() {
  const { campaign, order } = useCampaign();
  const { index } = useWorld();
  const { realm } = campaign;
  return { campaign, realm, playerId: realm.playerId, week: thisWeek(campaign), order, colorOf: (id: KingdomId | null) => kingdomColor(realm, index, id) };
}
