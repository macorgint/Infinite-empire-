"use client";

import { landOf } from "@/core/realm";
import type { ProvinceId } from "@/core/types";
import { useCampaign } from "@/state/CampaignProvider";
import { CountryCard } from "./CountryCard";
import { LandInsight } from "./LandInsight";
import { LandActions } from "./LandActions";

/** Qui tient cette terre et ce que l'on peut y faire. Identique quel que soit le lieu touché dans la province. */
export function LandContext({ landId }: { landId: ProvinceId }) {
  const { realm } = useCampaign().campaign;
  const { ownerId } = landOf(realm, landId);
  return (
    <>
      {ownerId !== null && ownerId !== realm.playerId && <CountryCard id={ownerId} />}
      <LandInsight landId={landId} />
      <LandActions key={landId} landId={landId} />
    </>
  );
}
