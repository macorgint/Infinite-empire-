"use client";

import { useEffect, useMemo, useState } from "react";
import { weekOf } from "@/core/calendar";
import { findRoute, marchBoost } from "@/core/realm";
import { pathTo } from "@/core/trade";
import type { Campaign } from "@/core/types";
import { centerOf } from "@/core/world/hex";
import { gameEvents } from "@/game/bridge/gameEvents";
import { DAY_LENGTH } from "@/core/simulation";
import { soilFor } from "@/core/summat";
import { isField, judgeSite, tilesFor } from "@/core/cities";
import { tilesOfProvinces } from "@/core/exploration";
import { SITE_COLORS, SUMM_COLORS, createCivicPlan, createConvoys, summCells, type CellPlan } from "@/game/map/civicPlan";
import { createLivePlan } from "@/game/map/livePlan";
import { createMapPlan } from "@/game/map/mapPlan";
import { createRouteLines } from "@/game/map/routePlan";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useLanguage } from "@/state/settings";
import { useWorld } from "@/state/WorldProvider";

/** Partie telle que la carte la montre : un jour qui passe sans rien y changer ne la fait pas redessiner. */
function useMapCampaign(campaign: Campaign): Campaign {
  const [shown, setShown] = useState(campaign);
  const isSame =
    shown.realm === campaign.realm && shown.exploration.surveyed === campaign.exploration.surveyed && shown.exploration.tiles === campaign.exploration.tiles && shown.exploration.mines === campaign.exploration.mines && shown.trade.embargoes === campaign.trade.embargoes && shown.trade.sanctions === campaign.trade.sanctions && shown.research.done === campaign.research.done && shown.dynasty === campaign.dynasty && shown.statecraft === campaign.statecraft && shown.intelligence === campaign.intelligence && weekOf(shown.day) === weekOf(campaign.day);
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
  const { mapMode, filters, marchingId, selection, routeDraft, siting } = useGameUi();
  const filter = filters[mapMode];
  // Les noms et légendes posés sur la carte suivent la langue.
  const language = useLanguage();

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `language` change les noms, pas les données.
  const plan = useMemo(() => createMapPlan(campaign, index, mapMode, filter), [campaign, index, mapMode, filter, language]);
  useMapFeed(useMemo(() => () => gameEvents.emit("plan:changed", { plan }), [plan]));

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `language`, de même.
  const live = useMemo(() => createLivePlan(current), [current, language]);
  useMapFeed(useMemo(() => () => gameEvents.emit("live:changed", { plan: live }), [live]));

  const lines = useMemo(() => createRouteLines(current, index, mapMode, filter), [current, index, mapMode, filter]);
  useMapFeed(useMemo(() => () => gameEvents.emit("routes:changed", { lines, isBold: mapMode === "trade" }), [lines, mapMode]));

  // Villes, ouvrages et routes changent rarement : un jour ordinaire ne les fait pas repeindre.
  const { cities, roads, industry } = current;
  const ripe = cities.list.filter(({ ready }) => ready <= current.day).length + roads.list.filter(({ ready }) => ready <= current.day).length * 1_000 + current.trade.routes.length * 1_000_000;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `ripe` dit quand un jour change vraiment la carte.
  const civic = useMemo(() => createCivicPlan({ ...campaign, day: current.day, trade: current.trade, atlas: current.atlas, cities, roads, industry }, index, filter), [campaign, cities, roads, industry, index, filter, ripe]);
  useMapFeed(useMemo(() => () => gameEvents.emit("civic:changed", { plan: civic }), [civic]));

  const { paused, speed } = current.clock;
  const convoys = useMemo(() => createConvoys(current, index), [current, index]);
  useMapFeed(useMemo(() => () => gameEvents.emit("convoys:changed", { convoys, pace: paused ? null : DAY_LENGTH[speed] }), [convoys, paused, speed]));

  const cells = useMemo((): readonly CellPlan[] => {
    if (siting?.purpose === "city") return (tilesOfProvinces(campaign.atlas).get(siting.landId) ?? []).map((tile) => ({ tile, color: SITE_COLORS[judgeSite(campaign, tile).rating], alpha: 0.55 }));
    if (siting) return tilesFor(current, siting.cityId, siting.work).map((tile, rank) => ({ tile, color: isField(siting.work) ? SUMM_COLORS[soilFor(current, tile).rating] : SITE_COLORS[rank < 3 ? "excellent" : rank < 9 ? "good" : "average"], alpha: 0.5 }));
    return filter === "summ" ? summCells(campaign) : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- le jour seul ne change pas la valeur d'une case.
  }, [campaign, siting, filter, cities]);
  useMapFeed(useMemo(() => () => gameEvents.emit("cells:changed", { cells, chosen: siting?.tile ?? null, isPicking: siting !== null }), [cells, siting]));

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
