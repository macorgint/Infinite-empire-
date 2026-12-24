"use client";

import { useEffect, useRef } from "react";
import type { Province, World } from "@/core/types";
import { paintProvinceMap } from "@/game/map/thumbnail";
import { t } from "@/i18n";

const SIZE = { width: 640, height: 400 };

/** Petite carte de la province et de ses voisines. */
export function ProvinceMap({ world, province }: { world: World; province: Province }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) paintProvinceMap(ref.current, world, province);
  }, [world, province]);
  return <canvas ref={ref} className="province-map" {...SIZE} role="img" aria-label={t.provinces.map(province.name)} />;
}
