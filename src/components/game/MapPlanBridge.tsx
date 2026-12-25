"use client";

import { useEffect, useMemo, useState } from "react";
import { weekOf } from "@/core/calendar";
import type { Campaign } from "@/core/types";
import { gameEvents } from "@/game/bridge/gameEvents";
import { createLivePlan } from "@/game/map/livePlan";
import { createMapPlan } from "@/game/map/mapPlan";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

/** Partie telle que la carte la montre : un jour qui passe sans rien y changer ne la fait pas redessiner. */
function useMapCampaign(campaign: Campaign): Campaign {
  const [shown, setShown] = useState(campaign);
  const isSame =
    shown.realm === campaign.realm && shown.exploration.surveyed === campaign.exploration.surveyed && shown.exploration.tiles === campaign.exploration.tiles && shown.exploration.mines === campaign.exploration.mines && shown.economy.routes === campaign.economy.routes && shown.dynasty === campaign.dynasty && weekOf(shown.day) === weekOf(campaign.day);
  if (isSame || shown === campaign) return shown;
  setShown(campaign);
  return campaign;
}

/** Tient la carte au courant du royaume vivant : frontières, armées, guerres et plan choisi. */
export function MapPlanBridge() {
  const { index } = useWorld();
  const { campaign: current } = useCampaign();
  const campaign = useMapCampaign(current);
  const { mapMode, economicLens } = useGameUi();
  const plan = useMemo(() => createMapPlan(campaign, index, mapMode, economicLens), [campaign, index, mapMode, economicLens]);
  useEffect(() => {
    const send = () => gameEvents.emit("plan:changed", { plan });
    send();
    // La carte peut démarrer après le premier envoi.
    return gameEvents.on("game:started", send);
  }, [plan]);
  const live = useMemo(() => createLivePlan(current), [current]);
  useEffect(() => {
    const send = () => gameEvents.emit("live:changed", { plan: live });
    send();
    return gameEvents.on("game:started", send);
  }, [live]);
  return null;
}
