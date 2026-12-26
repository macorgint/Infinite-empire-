import { strengthOf } from "@/core/realm/combat";
import { allLands, foreignKingdoms, hopsIn, kingdomOf, landsOf, overlordOf, standingKingdoms } from "@/core/realm/query";
import { embassyFrom } from "@/core/realm/relations";
import type { Campaign, KingdomId, Land, ProvinceId } from "@/core/types";
import { sharedBlocs } from "./state";

/*
 * L'influence : qui compte dans une province, au-delà de qui la possède. Elle se déduit chaque fois de la
 * distance, de la force, du commerce, de la culture et de la présence diplomatique.
 */

export interface LandInfluence {
  landId: ProvinceId;
  /** Parts des trois royaumes qui y pèsent le plus, en pour cent. */
  shares: readonly { id: KingdomId; share: number }[];
  /** Deux puissances s'y tiennent de près. */
  contested: boolean;
  /** Terre ou cité indépendante qu'une puissance pourrait attirer. */
  vulnerable: boolean;
}

const cache = new WeakMap<Campaign, ReadonlyMap<ProvinceId, LandInfluence>>();
export function influenceMap(campaign: Campaign): ReadonlyMap<ProvinceId, LandInfluence> {
  const known = cache.get(campaign);
  if (known) return known;
  const { realm, trade, atlas } = campaign;
  const powers = standingKingdoms(realm).filter(({ kind, id }) => id === realm.playerId || kind !== "local" || landsOf(realm, id).length > 1);
  const weights = powers.map(({ id, capitalId, culture }) => ({ id, culture, hops: hopsIn(realm, capitalId), force: Math.sqrt(Math.max(1, strengthOf(campaign, id))) / 6 + landsOf(realm, id).length * 1.4 + (id === realm.playerId ? campaign.capital.level * 1.5 : 0) }));
  const posts = new Set(trade.posts.map(({ siteId }) => atlas.sites[siteId]?.provinceId));
  const served = new Set(trade.routes.map(({ siteId }) => atlas.sites[siteId]?.provinceId));
  const map = new Map(allLands(realm).map((land) => [land.id, weigh(campaign, land, weights, posts, served)]));
  cache.set(campaign, map);
  return map;
}

function weigh(campaign: Campaign, land: Land, powers: readonly { id: KingdomId; culture: string; hops: ReadonlyMap<ProvinceId, number>; force: number }[], posts: ReadonlySet<ProvinceId | undefined>, served: ReadonlySet<ProvinceId | undefined>): LandInfluence {
  const { realm } = campaign;
  const { ownerId } = land;
  const pulls = powers.map(({ id, culture, hops, force }) => {
    const far = hops.get(land.id) ?? 9;
    const isOwner = ownerId === id;
    const presence = (land.culture === culture ? 4 : 0) + (land.claims.includes(id) ? 3 : 0) + (id === realm.playerId ? (posts.has(land.id) ? 9 : 0) + (served.has(land.id) ? 5 : 0) : 0)
      + (ownerId !== null && !isOwner ? (embassyFrom(realm, id, ownerId) ? 5 : 0) + (sharedBlocs(campaign, id, ownerId).length > 0 ? 5 : 0) + (overlordOf(realm, ownerId) === id ? 14 : 0) : 0);
    return { id, pull: Math.max(0, force / (1 + far * 0.75) + (far <= 4 ? presence : presence / 2) + (isOwner ? 16 + land.integration * 0.14 + land.stability * 0.06 : 0)) };
  });
  const total = Math.max(1, pulls.reduce((sum, { pull }) => sum + pull, 0));
  const shares = pulls.map(({ id, pull }) => ({ id, share: Math.round((pull / total) * 100) })).filter(({ share }) => share >= 4).toSorted((a, b) => b.share - a.share || a.id.localeCompare(b.id)).slice(0, 3);
  const [first, second] = shares;
  const isIndependent = ownerId === null || kingdomOf(realm, ownerId).kind === "local";
  return { landId: land.id, shares, contested: !!first && !!second && second.share >= first.share * 0.72, vulnerable: isIndependent && (first?.share ?? 0) >= 30 && first?.id !== ownerId };
}
export const influenceOn = (campaign: Campaign, landId: ProvinceId, id: KingdomId): number => influenceMap(campaign).get(landId)?.shares.find((entry) => entry.id === id)?.share ?? 0;

/** Portée d'un royaume : part moyenne qu'il tient dans les terres qui ne sont pas à lui. */
export function reachAbroad(campaign: Campaign, id: KingdomId): { lands: number; leading: number; contested: number } {
  const entries = [...influenceMap(campaign).values()].filter(({ landId }) => campaign.realm.lands[landId]!.ownerId !== id);
  return { lands: entries.filter(({ shares }) => shares.some((entry) => entry.id === id && entry.share >= 15)).length, leading: entries.filter(({ shares }) => shares[0]?.id === id).length, contested: entries.filter(({ contested, shares }) => contested && shares.slice(0, 2).some((entry) => entry.id === id)).length };
}
/** Puissance régionale : celle qui domine le plus de terres. */
export function regionalPowers(campaign: Campaign): readonly { id: KingdomId; lands: number }[] {
  const leads = new Map<KingdomId, number>();
  for (const { shares } of influenceMap(campaign).values()) { const [first] = shares; if (first) leads.set(first.id, (leads.get(first.id) ?? 0) + 1); }
  return [campaign.realm.playerId, ...foreignKingdoms(campaign.realm).map(({ id }) => id)].map((id) => ({ id, lands: leads.get(id) ?? 0 })).filter(({ lands }) => lands > 0).toSorted((a, b) => b.lands - a.lands || a.id.localeCompare(b.id));
}
