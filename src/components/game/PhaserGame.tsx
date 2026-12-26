"use client";

import { useEffect, useRef, useState } from "react";
import { gameEvents } from "@/game/bridge/gameEvents";
import { MAP_FONT } from "@/game/config/constants";
import { createGame, type GameHandle } from "@/game/createGame";
import { t } from "@/i18n";
import { useLanguage, useSettings } from "@/state/settings";
import { useWorld } from "@/state/WorldProvider";

/** Relie le cycle de vie de Phaser à celui de React. */
export function PhaserGame({ active }: { active: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<GameHandle | null>(null);
  const activeRef = useRef(active);
  const { world } = useWorld();
  const { quality, motion } = useSettings();
  useLanguage();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;

    const start = () => {
      if (cancelled) return;
      try {
        gameRef.current = createGame(container, world, { quality, motion });
      } catch (error) {
        console.error(error);
        setFailed(true);
      }
    };
    const unsubscribe = gameEvents.on("game:ready", () =>
      gameRef.current?.setActive(activeRef.current),
    );
    // La carte dessine ses noms une seule fois : la police doit être prête avant.
    document.fonts.load(`16px ${MAP_FONT}`).then(start, start);

    return () => {
      cancelled = true;
      unsubscribe();
      gameRef.current?.destroy();
      gameRef.current = null;
      gameEvents.emit("game:stopped");
    };
  }, [world, quality, motion]);

  useEffect(() => {
    activeRef.current = active;
    gameRef.current?.setActive(active);
  }, [active]);

  return (
    <div ref={containerRef} className="game-container">
      {failed && (
        <p className="map-message" role="alert">
          {t.map.failed}
        </p>
      )}
    </div>
  );
}
