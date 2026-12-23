"use client";

import { useEffect, useRef } from "react";
import { gameEvents } from "@/game/bridge/gameEvents";
import { createGame } from "@/game/createGame";

/** Relie le cycle de vie de Phaser à celui de React. */
export function PhaserGame() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const game = createGame(container);
    return () => {
      game.destroy(true);
      gameEvents.emit("game:stopped");
    };
  }, []);

  return <div ref={containerRef} className="game-container" />;
}
