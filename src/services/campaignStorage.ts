import { decodeCampaign, encodeCampaign, type DecodedCampaign } from "@/core/campaign";
import type { Campaign, World } from "@/core/types";

/** La partie est légère et change souvent : elle est rangée à part du monde, qui ne change pas. */
const KEY = "infinite-empire.campaign";
/** Copies de la partie telle qu'elle était avant sa première ouverture dans les versions 10 à 16. */
const EARLIER_KEYS = { v10: "infinite-empire.campaign.before-v10", v11: "infinite-empire.campaign.before-v11", v12: "infinite-empire.campaign.before-v12", v13: "infinite-empire.campaign.before-v13", v15: "infinite-empire.campaign.before-v15", v16: "infinite-empire.campaign.before-v16" } as const;
const DAMAGED_KEY = "infinite-empire.campaign.damaged";

export function saveCampaign(campaign: Campaign): boolean {
  try {
    localStorage.setItem(KEY, encodeCampaign(campaign));
    return true;
  } catch {
    return false;
  }
}

function keepEarlier(text: string, version: keyof typeof EARLIER_KEYS): void {
  try {
    localStorage.setItem(EARLIER_KEYS[version], text);
  } catch {
    // Sans place pour la copie, la partie convertie reste entière.
  }
}

/** Partie en cours dans ce monde, mise à jour si elle est ancienne, ou `null` s'il faut en commencer une. */
export function loadCampaign(world: World): DecodedCampaign | null {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
    if (text === null) return null;
    const decoded = decodeCampaign(text, world);
    if (decoded.isEnlarged) keepEarlier(text, "v10");
    if (decoded.isCivilized) keepEarlier(text, "v11");
    if (decoded.isModernised) keepEarlier(text, "v12");
    if (decoded.isEnlivened) keepEarlier(text, "v13");
    if (decoded.isDeepened) keepEarlier(text, "v15");
    if (decoded.isRevived) keepEarlier(text, "v16");
    return decoded;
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
