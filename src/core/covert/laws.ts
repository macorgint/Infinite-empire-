import { hasMet } from "@/core/exploration/fog";
import { isKnownTile } from "@/core/exploration/fog";
import { areAtWar, holderOf, kingdomOf, openWars, treatyBetween } from "@/core/realm/query";
import { CATALOGUE } from "@/core/trade/goods";
import { isSanctioned, marketLand, marketOwner } from "@/core/trade/markets";
import type { Campaign, GoodId, GovernmentId, KingdomId, SettlementId, Site } from "@/core/types";
import { exportBanOn } from "@/core/statecraft/state";
import { summatBan } from "@/core/summat/laws";
import { randomFor } from "@/core/world/seed";

/* ---------- Ce que chaque royaume interdit ---------- */

export type BanCause = "law" | "custom" | "monopoly" | "licence" | "embargo" | "war" | "suspended";

/** Lois de chaque gouvernement. Il suffit de changer cette table pour changer ce qui est de la contrebande. */
export const RESTRICTIONS: Readonly<Record<GovernmentId, Readonly<Partial<Record<GoodId, BanCause>>>>> = {
  absoluteMonarchy: { armaments: "law", reactorParts: "law", relics: "law" },
  nobleMonarchy: { armaments: "law", reactorParts: "law" },
  theocracy: { relics: "custom", prototypes: "custom", resonators: "custom", reactorParts: "law" },
  militaryKingdom: { armaments: "monopoly", reactorParts: "monopoly", alloys: "monopoly" },
  merchantRepublic: { relics: "law", reactorParts: "law" },
  tribalConfederation: { prototypes: "custom", energyCells: "custom", reactorParts: "custom" },
};
/** Chaque trône garde aussi pour lui une marchandise ordinaire ou de luxe. */
const MONOPOLIES: readonly GoodId[] = ["crystals", "goldwork", "textiles", "rareMinerals", "medicines"];
export const monopolyOf = ({ worldSeed }: Pick<Campaign, "worldSeed">, id: KingdomId): GoodId => randomFor(worldSeed, `monopoly-${id}`).pick(MONOPOLIES);

/** Pourquoi une marchandise ne peut pas entrer légalement chez un royaume ; nul si elle le peut. */
export function banOf(campaign: Campaign, kingdomId: KingdomId | null, good: GoodId): BanCause | null {
  const { realm, trade } = campaign;
  if (kingdomId === null || kingdomId === realm.playerId) return null;
  if (areAtWar(realm, realm.playerId, kingdomId)) return "war";
  if (trade.embargoes.includes(kingdomId) || isSanctioned(campaign, kingdomId, "embargo", "suspension")) return "embargo";
  // Nephar peut aussi fermer ses propres entrepôts.
  if (good === "summat" && exportBanOn(campaign, kingdomId)) return "suspended";
  // Le Summat suit une loi propre à chaque royaume.
  const summat = summatBan(campaign, kingdomId, good);
  if (summat) return summat;
  const law = RESTRICTIONS[kingdomOf(realm, kingdomId).government][good];
  if (law) return law;
  const isTrusted = treatyBetween(realm, realm.playerId, kingdomId, "trade", "alliance", "vassalage") !== undefined;
  if (!isTrusted && monopolyOf(campaign, kingdomId) === good) return "monopoly";
  // Une marchandise sensible demande au moins un traité.
  return CATALOGUE[good].class === "restricted" && !isTrusted ? "licence" : null;
}
export const isBanned = (campaign: Campaign, kingdomId: KingdomId | null, good: GoodId): boolean => banOf(campaign, kingdomId, good) !== null;
export const bannedGoods = (campaign: Campaign, kingdomId: KingdomId): readonly { good: GoodId; cause: BanCause }[] =>
  (Object.keys(CATALOGUE) as GoodId[]).flatMap((good) => { const cause = banOf(campaign, kingdomId, good); return cause ? [{ good, cause }] : []; });

/* ---------- Où se tiennent les marchés noirs ---------- */

export type MarketCause = "free" | "border" | "remote" | "unrest" | "hub" | "war" | "embargo" | "network";
export interface BlackMarket {
  site: Site;
  /** Royaume dont la loi s'applique aux alentours. */
  kingdomId: KingdomId;
  causes: readonly MarketCause[];
}
const WEIGHT: Readonly<Record<MarketCause, number>> = { free: 2, border: 1, remote: 1, unrest: 2, hub: 2, war: 1, embargo: 1, network: 1 };
const NEEDED = 3;

/** Un marché noir naît du lieu et des circonstances : une ville libre, une frontière, un poste lointain, des troubles, une place marchande. */
export function blackMarkets(campaign: Campaign): readonly BlackMarket[] {
  const { atlas, realm, exploration, capital } = campaign;
  const found: BlackMarket[] = [];
  for (const site of Object.values(atlas.sites)) {
    if (site.kind !== "settlement" || site.tile === atlas.capitalTile || !isKnownTile(exploration, site.tile)) continue;
    const land = marketLand(campaign, site.id);
    const owner = holderOf(land);
    if (owner === realm.playerId) continue;
    const neighbours = [...new Set(land.links.flatMap(({ id }) => realm.lands[id]!.ownerId ?? []))].filter((id) => id !== realm.playerId && id !== owner && hasMet(campaign, id));
    // Dans une ville libre, on contourne la loi du royaume voisin.
    const kingdomId = owner ?? neighbours.toSorted()[0];
    if (!kingdomId || !hasMet(campaign, kingdomId)) continue;
    const kingdom = kingdomOf(realm, kingdomId);
    const causes: MarketCause[] = [];
    if (owner === null) causes.push("free");
    if (owner !== null && land.links.some(({ id }) => realm.lands[id]!.ownerId !== owner)) causes.push("border");
    if (site.type === "mine" || site.type === "cistern" || site.type === "oasis" || land.infrastructure < 25) causes.push("remote");
    if (land.revoltSince !== null || land.unrestSince !== null || land.stability < 40) causes.push("unrest");
    if (site.id === kingdom.seatId && (kingdom.government === "merchantRepublic" || kingdom.ambition === "controlTrade")) causes.push("hub");
    if (openWars(realm, kingdomId).length > 0) causes.push("war");
    if (isSanctioned(campaign, kingdomId, "embargo", "suspension")) causes.push("embargo");
    if ((capital.boons.cover ?? 0) >= 10) causes.push("network");
    if (causes.reduce((sum, cause) => sum + WEIGHT[cause], 0) >= NEEDED) found.push({ site, kingdomId, causes });
  }
  return found.toSorted((a, b) => b.causes.length - a.causes.length || a.site.id.localeCompare(b.site.id));
}
export const lawAt = (campaign: Campaign, siteId: SettlementId, good: GoodId): BanCause | null => banOf(campaign, marketOwner(campaign, siteId), good);
