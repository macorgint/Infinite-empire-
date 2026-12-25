"use client";

import { useEffect, useRef } from "react";
import { ICON_SIZE, paintIcon, type IconLook } from "@/game/map/resourceIcons";

/** Le même symbole que sur la carte : la légende ne peut pas s'en écarter. */
export function DepositIcon({ kind, rarity = "common", richness = null, state = "discovered", size = 30 }: Partial<IconLook> & Pick<IconLook, "kind"> & { size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, ICON_SIZE, ICON_SIZE);
    context.drawImage(paintIcon({ kind, rarity, richness, state }), 0, 0);
  }, [kind, rarity, richness, state]);
  return <canvas ref={ref} className="deposit-icon" width={ICON_SIZE} height={ICON_SIZE} style={{ width: size, height: size }} aria-hidden="true" />;
}
