"use client";

import { useEffect, useMemo, useRef } from "react";
import type { Province } from "@/core/types";
import { createMapPlan } from "@/game/map/mapPlan";
import { paintProvinceMap } from "@/game/map/thumbnail";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useWorld } from "@/state/WorldProvider";

const SIZE = { width: 640, height: 400 };

/** Petite carte de la province et de ses voisines, avec leurs frontières du moment. */
export function ProvinceMap({ province }: { province: Province }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { world, index } = useWorld();
  const { campaign } = useCampaign();
  const plan = useMemo(() => createMapPlan(campaign, index, "political"), [campaign, index]);
  useEffect(() => {
    if (ref.current) paintProvinceMap(ref.current, world, province, plan);
  }, [world, province, plan]);
  return <canvas ref={ref} className="province-map" {...SIZE} role="img" aria-label={t.provinces.map(province.name)} />;
}
