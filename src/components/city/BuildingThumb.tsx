"use client";

import { useEffect, useRef } from "react";
import type { BuildingType, WorkId } from "@/core/types";
import { BUILDING_ART } from "@/game/city/buildings";
import { Kit } from "@/game/city/kit";

/** Portrait d'un bâtiment : exactement le volume qui se dressera dans la maquette. */
export function BuildingThumb({ type, level = 1, size = 64 }: { type: BuildingType | WorkId; level?: number; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const density = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = size * density;
    context.setTransform(density, 0, 0, density, 0, 0);
    context.clearRect(0, 0, size, size);
    context.lineJoin = "round";
    BUILDING_ART[type](new Kit(context, size * 0.27, size * 0.5, size * 0.76, "sunthrone"), { u: 0, v: 0, s: 1.42, level: Math.min(2, level) });
  }, [type, level, size]);
  return <canvas ref={ref} className="building-thumb" style={{ width: size, height: size }} aria-hidden="true" />;
}
