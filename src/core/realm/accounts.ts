import { missingFor, receive, spend } from "@/core/economy/inventory";
import { roundAmount } from "@/core/economy/resources";
import type { Campaign, KingdomId, ResourceAmounts, ResourceId, Stocks } from "@/core/types";
import { editKingdom, withRealm } from "./edit";
import { kingdomOf } from "./query";

/*
 * Un seul guichet pour tous les royaumes : les ordres du joueur et ceux des souverains
 * étrangers sont payés avec les mêmes prix, chacun dans ses propres réserves.
 */

export const stocksOf = ({ realm, stocks }: Campaign, id: KingdomId): Stocks => (id === realm.playerId ? stocks : kingdomOf(realm, id).stocks);
export const missingOf = (campaign: Campaign, id: KingdomId, cost: ResourceAmounts): ResourceAmounts | null => missingFor(stocksOf(campaign, id), cost);
export const canPay = (campaign: Campaign, id: KingdomId, cost: ResourceAmounts): boolean => missingOf(campaign, id, cost) === null;

function move(campaign: Campaign, id: KingdomId, amounts: ResourceAmounts, sign: 1 | -1): Campaign {
  const stocks = { ...kingdomOf(campaign.realm, id).stocks };
  for (const [resource, amount] of Object.entries(amounts) as [ResourceId, number][]) stocks[resource] = Math.max(0, roundAmount(resource, stocks[resource] + sign * amount));
  return withRealm(campaign, editKingdom(campaign.realm, id, { stocks }));
}

export const pay = (campaign: Campaign, id: KingdomId, cost: ResourceAmounts): Campaign =>
  id === campaign.realm.playerId ? spend(campaign, cost, "realm") : move(campaign, id, cost, -1);
export const earn = (campaign: Campaign, id: KingdomId, gain: ResourceAmounts): Campaign =>
  id === campaign.realm.playerId ? receive(campaign, gain, "realm") : move(campaign, id, gain, 1);
