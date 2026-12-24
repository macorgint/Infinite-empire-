import { decodeCampaign, encodeCampaign } from "@/core/campaign";
import type { Campaign, World } from "@/core/types";

/** La partie est légère et change souvent : elle est rangée à part du monde, qui ne change pas. */
const KEY = "infinite-empire.campaign";
const DAMAGED_KEY = "infinite-empire.campaign.damaged";

export function saveCampaign(campaign: Campaign): boolean {
  try {
    localStorage.setItem(KEY, encodeCampaign(campaign));
    return true;
  } catch {
    return false;
  }
}

/** Partie en cours dans ce monde, mise à jour si elle est ancienne, ou `null` s'il faut en commencer une. */
export function loadCampaign(world: World): { campaign: Campaign; isUpgraded: boolean } | null {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
    return text === null ? null : decodeCampaign(text, world);
  } catch (error) {
    console.warn("La partie sauvegardée est illisible", error);
    try {
      if (text !== null) localStorage.setItem(DAMAGED_KEY, text);
    } catch {
      // Le stockage est plein ou interdit : il n'y a rien de plus à sauver.
    }
    return null;
  }
}

/** À appeler quand le joueur choisit de recommencer. */
export function clearCampaign(): void {
  try {
    localStorage.removeItem(KEY);
  } catch (error) {
    console.warn("La partie précédente n'a pas pu être effacée", error);
  }
}
