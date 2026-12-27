import { isPlayerSeat, landOf, landsOf, populationOfLand } from "./realm/query";
import type { Campaign, DevelopmentLevel, ProvinceId, Settlement } from "./types";

export interface RealmSummary {
  provinces: number;
  settlements: number;
  population: number;
}

/** Habitants d'une province, ville de Memphis comprise. */
export const populationOf = (id: ProvinceId, campaign: Campaign): number => Math.round(populationOfLand(campaign, landOf(campaign.realm, id)));

/** Niveau de développement : celui de Memphis est le niveau de la capitale. */
export const developmentOf = (id: ProvinceId, campaign: Campaign): DevelopmentLevel => (isPlayerSeat(campaign, id) ? campaign.capital.level : landOf(campaign.realm, id).development);

/** Résumé du royaume : seules les terres du joueur sont comptées. */
export function summarizeRealm(settlements: readonly Settlement[], campaign: Campaign): RealmSummary {
  const held = landsOf(campaign.realm, campaign.realm.playerId);
  const heldIds = new Set(held.map(({ id }) => id));
  return {
    provinces: held.length,
    settlements: settlements.filter(({ provinceId }) => heldIds.has(provinceId)).length,
    population: held.reduce((total, { id }) => total + populationOf(id, campaign), 0),
  };
}
