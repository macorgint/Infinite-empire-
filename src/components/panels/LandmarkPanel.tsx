"use client";

import { Rich } from "@/components/text/Rich";
import { Facts } from "@/components/ui/Facts";
import { LandHolder } from "@/components/ui/Tags";
import type { Landmark, Province } from "@/core/types";
import { t } from "@/i18n";
import { landmarkName, regionName } from "@/i18n/worldNames";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { Actions } from "./Actions";
import { LandContext } from "./LandContext";
import { PanelHeading } from "./PanelHeading";

/** Lieu géographique remarquable : montagne, lac, ruines, emplacement libre… */
export function LandmarkPanel({ landmark, province }: { landmark: Landmark; province: Province }) {
  const { select, showOnMap } = useGameUi();
  const { index } = useWorld();
  const { type, description } = t.landmarks[landmark.kind];
  const region = index.region(province.regionId);
  return (
    <>
      <PanelHeading title={landmarkName(landmark)} subtitle={type} />
      <p className="lead"><Rich text={description} /></p>
      <Facts
        items={[
          { label: t.info.inProvince, value: province.name },
          { label: t.info.region, value: region && regionName(region) },
          { label: t.info.ownership, value: <LandHolder landId={province.id} /> },
        ]}
      />
      <LandContext landId={province.id} />
      <Actions
        actions={[
          {
            label: t.info.showOnMap,
            icon: "locate",
            onSelect: () => showOnMap({ kind: "landmark", id: landmark.id }),
          },
          {
            label: t.info.viewProvince,
            icon: "provinces",
            onSelect: () => select({ kind: "province", id: province.id }),
          },
        ]}
      />
    </>
  );
}
