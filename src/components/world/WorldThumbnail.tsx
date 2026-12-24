"use client";

import { useEffect, useRef } from "react";
import type { World } from "@/core/types";
import { paintThumbnail } from "@/game/map/thumbnail";
import { t } from "@/i18n";

/** Carte miniature : une cellule du monde par pixel. */
export function WorldThumbnail({ world }: { world: World }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) paintThumbnail(ref.current, world);
  }, [world]);
  return (
    <canvas
      ref={ref}
      className="world-thumbnail"
      width={world.columns}
      height={world.rows}
      role="img"
      aria-label={t.world.thumbnail(world.seed)}
    />
  );
}
