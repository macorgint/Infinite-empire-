"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { OwnershipTag } from "@/components/ui/Tags";
import { WorldDialog } from "@/components/world/WorldDialog";
import { gameEvents } from "@/game/bridge/gameEvents";
import { t } from "@/i18n";

/** Commandes HTML posées sur la carte : zoom, retour à la capitale et légende. */
export function MapOverlay() {
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const unsubscribers = [
      gameEvents.on("game:ready", () => setReady(true)),
      gameEvents.on("game:stopped", () => setReady(false)),
      gameEvents.on("camera:changed", (camera) => setZoom(camera.zoom)),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, []);

  return (
    <>
      <p className={ready ? "visually-hidden" : "map-message"} role="status">
        {ready ? t.map.ready : t.map.loading}
      </p>
      <div className="map-legend" role="group" aria-label={t.map.legend}>
        <OwnershipTag status="imperial" />
        <OwnershipTag status="vassal" />
        <OwnershipTag status="foreign" />
        <OwnershipTag status="hostile" />
        <OwnershipTag status="unclaimed" />
      </div>
      <WorldDialog />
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
        <output aria-label={t.map.zoomLevel}>{Math.round(zoom * 100)}%</output>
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
    </>
  );
}
