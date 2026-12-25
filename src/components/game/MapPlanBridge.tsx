"use client";

import { useEffect, useMemo, useState } from "react";
import { weekOf } from "@/core/calendar";
import { findRoute, marchBoost } from "@/core/realm";
import { pathTo } from "@/core/trade";
import type { Campaign } from "@/core/types";
import { centerOf } from "@/core/world/hex";
import { gameEvents } from "@/game/bridge/gameEvents";
import { createLivePlan } from "@/game/map/livePlan";
import { createMapPlan } from "@/game/map/mapPlan";
import { createRouteLines } from "@/game/map/routePlan";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

/** Partie telle que la carte la montre : un jour qui passe sans rien y changer ne la fait pas redessiner. */
function useMapCampaign(campaign: Campaign): Campaign {
  const [shown, setShown] = useState(campaign);
  const isSame =
    shown.realm === campaign.realm && shown.exploration.surveyed === campaign.exploration.surveyed && shown.exploration.tiles === campaign.exploration.tiles && shown.exploration.mines === campaign.exploration.mines && shown.trade.embargoes === campaign.trade.embargoes && shown.trade.sanctions === campaign.trade.sanctions && shown.research.done === campaign.research.done && shown.dynasty === campaign.dynasty && weekOf(shown.day) === weekOf(campaign.day);
  if (isSame || shown === campaign) return shown;
  setShown(campaign);
  return campaign;
}

/** Envoie une valeur à la carte, tout de suite et quand la carte démarre. */
function useMapFeed(send: () => void): void {
  useEffect(() => {
    send();
    // La carte peut démarrer après le premier envoi.
    return gameEvents.on("game:started", send);
  }, [send]);
}

/** Tient la carte au courant du royaume vivant : frontières, armées, guerres, routes et plan choisi. */
export function MapPlanBridge() {
  const { index } = useWorld();
  const { campaign: current } = useCampaign();
  const campaign = useMapCampaign(current);
  const { mapMode, filters, marchingId, selection, routeDraft } = useGameUi();
  const filter = filters[mapMode];

  const plan = useMemo(() => createMapPlan(campaign, index, mapMode, filter), [campaign, index, mapMode, filter]);
  useMapFeed(useMemo(() => () => gameEvents.emit("plan:changed", { plan }), [plan]));

  const live = useMemo(() => createLivePlan(current), [current]);
  useMapFeed(useMemo(() => () => gameEvents.emit("live:changed", { plan: live }), [live]));

  const lines = useMemo(() => createRouteLines(current, index, mapMode, filter), [current, index, mapMode, filter]);
  useMapFeed(useMemo(() => () => gameEvents.emit("routes:changed", { lines, isBold: mapMode === "trade" }), [lines, mapMode]));

  const target = selection && (selection.kind === "army" ? campaign.realm.armies[selection.id]?.landId : index.provinceOf(selection)?.id);
  const march = useMemo(() => {
    const army = marchingId ? campaign.realm.armies[marchingId] : undefined;
    const route = army && target && army.landId !== target ? findRoute(campaign.realm, army, target, marchBoost(campaign, army)) : null;
    return army && route ? [army.landId, ...route.path] : null;
  }, [campaign, marchingId, target]);
  const draft = useMemo(() => {
    if (!routeDraft?.originId || !routeDraft.siteId) return null;
    return pathTo(campaign, routeDraft.siteId, false, routeDraft.originId)?.map(centerOf) ?? null;
  }, [campaign, routeDraft]);
  useMapFeed(useMemo(() => () => gameEvents.emit("preview:changed", { march, route: draft }), [march, draft]));
  return null;
}
