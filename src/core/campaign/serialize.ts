import { buildingDefinition, BUILDING_TYPES, CAPITAL_STAGES } from "@/core/capital";
import type { Campaign } from "@/core/types";
import { CAMPAIGN_FORMAT } from "./start";

/** Relit une partie sauvegardée ; lève une erreur si elle est abîmée ou d'un autre monde. */
export function decodeCampaign(text: string, worldSeed: string): Campaign {
  const campaign = JSON.parse(text) as Campaign;
  if (campaign?.format !== CAMPAIGN_FORMAT) throw new Error(`Format de partie inconnu : ${campaign?.format}`);
  if (campaign.worldSeed !== worldSeed) throw new Error("Cette partie appartient à un autre monde");
  const { capital, stocks, day, nextId } = campaign;
  const numbers = [day, nextId, capital.population, capital.land.fertility, stocks.gold, stocks.food, stocks.stone, stocks.influence, stocks.crystals];
  const valid =
    numbers.every((value) => Number.isFinite(value) && value >= 0) &&
    CAPITAL_STAGES.some(({ level }) => level === capital.level) &&
    capital.buildings.every(
      ({ type, level }) => BUILDING_TYPES.includes(type) && level >= 0 && level <= buildingDefinition(type).maxLevel,
    );
  if (!valid) throw new Error("La partie sauvegardée est abîmée");
  return campaign;
}

export const encodeCampaign = (campaign: Campaign): string => JSON.stringify(campaign);
