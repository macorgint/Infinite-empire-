"use client";

import { Fragment, useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { MarchBanner } from "@/components/realm/March";
import { DevelopmentPanel } from "@/components/mentor/DevelopmentPanel";
import { gameEvents } from "@/game/bridge/gameEvents";
import { t } from "@/i18n";
import { useLanguage } from "@/state/settings";
import { MapModes } from "./MapModes";
import { TileTip } from "./TileTip";

/** Commandes HTML posées sur la carte : zoom, retour à la capitale, plans et légende. */
export function MapOverlay() {
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(1);
  const language = useLanguage();

  useEffect(() => {
    const unsubscribers = [
      gameEvents.on("game:ready", () => setReady(true)),
      gameEvents.on("game:stopped", () => setReady(false)),
      gameEvents.on("camera:changed", (camera) => setZoom(camera.zoom)),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, []);

  return (
    <Fragment key={language}>
      <p className={ready ? "visually-hidden" : "map-message"} role="status">
        {ready ? t.map.ready : t.map.loading}
      </p>
      <MapModes />
      <TileTip />
      <MarchBanner />
      <DevelopmentPanel />
      <div className="map-controls" role="group" aria-label={t.map.label}>
        <button
          type="button"
          disabled={!ready}
          aria-label={t.map.zoomIn}
          title={t.map.zoomIn}
          onClick={() => gameEvents.emit("camera:zoom", { direction: 1 })}
        >
          <Icon name="plus" />
        </button>
        <output aria-label={t.map.zoomLevel}>{Math.round(zoom * 100)}{t.percent}</output>
        <button
          type="button"
          disabled={!ready}
          aria-label={t.map.zoomOut}
          title={t.map.zoomOut}
          onClick={() => gameEvents.emit("camera:zoom", { direction: -1 })}
        >
          <Icon name="minus" />
        </button>
        <button
          type="button"
          disabled={!ready}
          aria-label={t.map.recenter}
          title={t.map.recenter}
          onClick={() => gameEvents.emit("camera:reset")}
        >
          <Icon name="home" />
        </button>
      </div>
    </Fragment>
  );
}
