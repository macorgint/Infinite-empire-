import type { Campaign, KingdomId, SettlementId } from "@/core/types";
import { EXPOSED_KEPT, editIndustry } from "./state";

/** Un réseau démasqué paraît sur la carte ; les autres restent inconnus de tous. */
export const expose = (campaign: Campaign, kingdomId: KingdomId, siteId: SettlementId): Campaign => editIndustry(campaign, { incidents: campaign.industry.incidents + 1, exposed: [...campaign.industry.exposed.filter((other) => other.siteId !== siteId), { kingdomId, siteId, day: campaign.day }].slice(-EXPOSED_KEPT) });
