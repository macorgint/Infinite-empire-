"use client";

import { useEffect, useRef } from "react";
import type { CultureId, TransportId, WorkId } from "@/core/types";
import { paintCity, paintVehicle, paintWork } from "@/game/map/cityArt";
import type { CityLook } from "@/game/map/civicPlan";

/** Le même dessin que sur la carte : ce que l'on ouvre est ce que l'on a touché. */
function MapArt({ paint, stamp, className }: { paint: () => HTMLCanvasElement; stamp: string; className: string }) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const canvas = paint();
    canvas.setAttribute("aria-hidden", "true");
    place.current?.replaceChildren(canvas);
    // `stamp` dit tout ce qui change le dessin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp]);
  return <div ref={place} className={className} />;
}

export const CityArt = ({ look }: { look: CityLook }) => <MapArt className="civic-art" stamp={JSON.stringify(look)} paint={() => paintCity(look)} />;
export const WorkArt = ({ type, isBuilding = false }: { type: WorkId; isBuilding?: boolean }) => <MapArt className="civic-art" stamp={`${type}${isBuilding}`} paint={() => paintWork(type, isBuilding)} />;
export const CaravanArt = ({ transport, foreign = null }: { transport: TransportId; foreign?: CultureId | null }) => (
  <div className="convoy-art" aria-hidden="true">
    {[0, 1, 2].map((rank) => <MapArt key={rank} className="convoy-car" stamp={`${transport}${foreign}${rank === 0}`} paint={() => paintVehicle(transport, rank === 0, foreign)} />)}
  </div>
);
