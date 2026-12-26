import { quartersOf } from "@/game/map/civicPlan";
import { ownerOfCity, stageOf } from "@/core/cities";
import type { Campaign, City } from "@/core/types";
import type { CityLook } from "@/game/map/civicPlan";

/** Aspect d'une ville dans son panneau : le même que sur la carte. */
export const lookOf = (campaign: Campaign, city: City): CityLook => ({
  stage: stageOf(campaign, city), isRising: campaign.day < city.ready, quarters: quartersOf(campaign, city.id), isSeat: Object.values(campaign.realm.kingdoms).some(({ seatId }) => seatId === city.id),
  culture: city.origin === "founded" && ownerOfCity(campaign, city) === campaign.realm.playerId ? "sunthrone" : (campaign.realm.lands[city.landId]?.culture ?? "sunthrone"),
});
