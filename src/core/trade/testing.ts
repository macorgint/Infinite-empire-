import { chart } from "@/core/exploration/fog";
import type { Campaign } from "@/core/types";

/** Pour les essais : le monde entier parcouru, sans attendre les expéditions. */
export const openMap = (campaign: Campaign): Campaign => ({ ...campaign, exploration: { ...chart(campaign.exploration, campaign.exploration.tiles.map((_, tile) => tile), campaign.day, null, "archive").exploration, surveyed: Object.keys(campaign.realm.lands) } });
