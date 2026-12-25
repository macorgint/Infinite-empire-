import { availableMerchants, canUse, isBasic, marketOwner, TRANSPORT_IDS } from "@/core/trade";
import type { Campaign, GoodId, SettlementId } from "@/core/types";
import { formatNumber, formatTenth, t } from "@/i18n";
import { kingdomName } from "@/i18n/describeRealm";

const text = t.living.trade;

/** Quantité d'une marchandise : les biens rares se comptent au dixième. */
export const amountOf = (good: GoodId, value: number): string => (isBasic(good) && good !== "crystals" ? formatNumber(value) : formatTenth(value));
export const ownerName = (campaign: Campaign, siteId: SettlementId): string => {
  const owner = marketOwner(campaign, siteId);
  return owner === null ? text.plan.free : owner === campaign.realm.playerId ? text.plan.ours : kingdomName(campaign.realm, owner);
};
export const merchantOptions = (campaign: Campaign, stranger: string = text.routes.broker): readonly (readonly [string, string])[] =>
  [["", stranger] as const, ...availableMerchants(campaign).slice(0, 24).map(({ person, skill }) => [person.id, `${person.name}, ${text.plan.skill(skill)}`] as const)];
export const transportOptions = (campaign: Campaign) => TRANSPORT_IDS.filter((id) => canUse(campaign, id)).map((id) => [id, t.living.technology.transports[id].name] as const);
