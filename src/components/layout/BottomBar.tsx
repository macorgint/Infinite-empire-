"use client";

import { useEffect, useState } from "react";
import { gameEvents } from "@/game/bridge/gameEvents";

/** Montre la communication dans les deux sens entre l'interface et Phaser. */
export function BottomBar() {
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
    <footer className="bottombar">
      <p role="status">{ready ? "Moteur prêt" : "Chargement du moteur…"}</p>
      <div className="camera" role="group" aria-label="Caméra">
        <button
          type="button"
          disabled={!ready}
          aria-label="Dézoomer"
          onClick={() => gameEvents.emit("camera:zoom", { direction: -1 })}
        >
          −
        </button>
        <output aria-label="Niveau de zoom">{Math.round(zoom * 100)} %</output>
        <button
          type="button"
          disabled={!ready}
          aria-label="Zoomer"
          onClick={() => gameEvents.emit("camera:zoom", { direction: 1 })}
        >
          +
        </button>
        <button type="button" disabled={!ready} onClick={() => gameEvents.emit("camera:reset")}>
          Recentrer
        </button>
      </div>
    </footer>
  );
}
