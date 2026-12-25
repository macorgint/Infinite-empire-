"use client";

import { useEffect, useMemo } from "react";
import { gameEvents } from "@/game/bridge/gameEvents";
import { createMapPlan } from "@/game/map/mapPlan";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

/** Tient la carte au courant du royaume vivant : frontières, armées, guerres et plan choisi. */
export function MapPlanBridge() {
  const { index } = useWorld();
  const { campaign } = useCampaign();
  const { mapMode, economicLens } = useGameUi();
  const plan = useMemo(() => createMapPlan(campaign, index, mapMode, economicLens), [campaign, index, mapMode, economicLens]);
  useEffect(() => {
    const send = () => gameEvents.emit("plan:changed", { plan });
    send();
    // La carte peut démarrer après le premier envoi.
    return gameEvents.on("game:started", send);
  }, [plan]);
  return null;
}
