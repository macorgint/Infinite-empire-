"use client";

import { useEffect, useRef } from "react";
import type { World } from "@/core/types";
import { paintThumbnail } from "@/game/map/thumbnail";
import { t } from "@/i18n";

/** Même proportion que le monde. */
const SIZE = { width: 384, height: 288 };

/** Carte miniature : le vrai terrain, à petite échelle. */
export function WorldThumbnail({ world }: { world: World }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) paintThumbnail(ref.current, world);
  }, [world]);
  return (
    <canvas
      ref={ref}
      className="world-thumbnail"
      width={SIZE.width}
      height={SIZE.height}
      role="img"
      aria-label={t.world.thumbnail(world.seed)}
    />
  );
}
