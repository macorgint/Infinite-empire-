import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { missingFor, receive, spend } from "@/core/economy/inventory";
import { changeStance, greatHouses } from "@/core/families/houses";
import { note } from "@/core/journal";
import { addMark, withRealm } from "@/core/realm/edit";
import { areAtWar, foreignKingdoms, kingdomOf } from "@/core/realm/query";
import { relationStatus, remember } from "@/core/realm/relations";
import { tileId } from "@/core/world/hex";
import type { Campaign, CustomsPolicy, KingdomId, ResourceAmounts, SettlementId } from "@/core/types";
import { endAgreement } from "./contracts";
import { accessTo, dependenceOf, knownMarkets, marketOwner } from "./markets";
import { markTrade } from "./reputation";

/* ---------- Comptoirs ---------- */

export const postCost = ({ trade }: Pick<Campaign, "trade">): ResourceAmounts => ({ gold: 240 + trade.posts.length * 120, stone: 90 + trade.posts.length * 30 });
export const maxPosts = ({ capital }: Pick<Campaign, "capital">): number => 1 + (capital.buildings.find(({ type }) => type === "market")?.level ?? 0);
export type PostRefusal = { reason: "postOpen" } | { reason: "postUnwelcome" } | { reason: "postLimit"; max: number } | { reason: "unknownTown" } | { reason: "resources"; missing: ResourceAmounts };

export function checkPost(campaign: Campaign, siteId: SettlementId): PostRefusal | null {
  const { trade, realm } = campaign;
  if (trade.posts.some((post) => post.siteId === siteId)) return { reason: "postOpen" };
  if (!knownMarkets(campaign).some(({ id }) => id === siteId)) return { reason: "unknownTown" };
  const owner = marketOwner(campaign, siteId);
  if (accessTo(campaign, owner) === "closed" || (owner && owner !== realm.playerId && relationStatus(campaign, realm.playerId, owner) === "suspicious")) return { reason: "postUnwelcome" };
  const max = maxPosts(campaign);
  if (trade.posts.length >= max) return { reason: "postLimit", max };
  const missing = missingFor(campaign.stocks, postCost(campaign));
  return missing && { reason: "resources", missing };
}
export function openPost(campaign: Campaign, siteId: SettlementId): { ok: true; campaign: Campaign } | { ok: false; refusal: PostRefusal } {
  const refusal = checkPost(campaign, siteId);
  if (refusal) return { ok: false, refusal };
  const paid = spend(campaign, postCost(campaign), "works");
  const next = { ...paid, trade: { ...paid.trade, posts: [...paid.trade.posts, { siteId, opened: campaign.day }] } };
  return { ok: true, campaign: note(next, "postOpened", { weight: 2, tone: "good", params: { town: campaign.atlas.sites[siteId]!.name }, link: { to: "tile", id: tileIdOf(campaign, siteId) } }) };
}
const tileIdOf = ({ atlas }: Campaign, siteId: SettlementId): string => tileId(atlas.sites[siteId]!.tile);
export const closePost = (campaign: Campaign, siteId: SettlementId): Campaign => ({ ...campaign, trade: { ...campaign.trade, posts: campaign.trade.posts.filter((post) => post.siteId !== siteId) } });

/* ---------- Taxe sur le commerce privé ---------- */

/** Part prélevée, élan laissé aux marchands et effet sur les maisons marchandes. */
export const CUSTOMS: Readonly<Record<CustomsPolicy, { rate: number; vigour: number; stance: number }>> = {
  light: { rate: 5, vigour: 1.15, stance: 2 }, fair: { rate: 10, vigour: 1, stance: 0 }, heavy: { rate: 18, vigour: 0.75, stance: -4 },
};
/** Affaires que les maisons mènent pour leur compte, en monnaie par semaine : leur fortune et les routes ouvertes les nourrissent. */
export function privateTrade(campaign: Pick<Campaign, "families" | "trade">): number {
  const wealth = greatHouses(campaign.families).reduce((sum, house) => sum + Math.min(4000, house.wealth) * (house.kind === "merchant" ? 0.05 : 0.012), 0);
  const lanes = campaign.trade.routes.filter(({ stage }) => stage !== "paused").length * 10 + campaign.trade.posts.length * 14;
  return Math.round((wealth + lanes) * CUSTOMS[campaign.trade.customs].vigour);
}
export const customsIncome = (campaign: Pick<Campaign, "families" | "trade">): number => Math.round((privateTrade(campaign) * CUSTOMS[campaign.trade.customs].rate) / 10) / 10;
export const setCustoms = (campaign: Campaign, customs: CustomsPolicy): Campaign => (campaign.trade.customs === customs ? campaign : { ...campaign, trade: { ...campaign.trade, customs } });
/** Une fois par saison, les maisons marchandes jugent la taxe. */
export function judgeCustoms(campaign: Campaign): Campaign {
  const { stance } = CUSTOMS[campaign.trade.customs];
  if (stance === 0 || weekOf(campaign.day) % WEEKS_PER_SEASON !== 0) return campaign;
  const { realm } = campaign;
  const families = greatHouses(campaign.families).filter(({ kind }) => kind === "merchant").reduce((all, { id }) => changeStance(all, id, stance), campaign.families);
  const { merchants } = realm.factions;
  return withRealm({ ...campaign, families }, { ...realm, factions: { ...realm.factions, merchants: { ...merchants, marks: addMark(merchants.marks, "event", stance) } } });
}

/* ---------- Le commerce comme levier ---------- */

export const LEVERAGE_FROM = 35;
const LEVERAGE_REST = 180;
export type LeverageRefusal = { reason: "independentKingdom" } | { reason: "pressedRecently" } | { reason: "atWarTrade" } | { reason: "embargoStands" };
/** Ce qu'un royaume dépendant céderait, plutôt que de perdre les marchandises de Memses. */
export const leverageGain = (campaign: Campaign, kingdomId: KingdomId): number => Math.round((80 + dependenceOf(campaign, kingdomId) * 3) / 10) * 10;
export function checkLeverage(campaign: Campaign, kingdomId: KingdomId): LeverageRefusal | null {
  const { trade, realm, day } = campaign;
  if (areAtWar(realm, realm.playerId, kingdomId)) return { reason: "atWarTrade" };
  if (trade.embargoes.includes(kingdomId)) return { reason: "embargoStands" };
  if (day - (trade.leverage[kingdomId] ?? -LEVERAGE_REST) < LEVERAGE_REST) return { reason: "pressedRecently" };
  return dependenceOf(campaign, kingdomId) < LEVERAGE_FROM ? { reason: "independentKingdom" } : null;
}
/** Menace de couper les livraisons : les sanctions tombent et une compensation arrive, mais l'affront reste. */
export function pressKingdom(campaign: Campaign, kingdomId: KingdomId): { ok: true; campaign: Campaign } | { ok: false; refusal: LeverageRefusal } {
  const refusal = checkLeverage(campaign, kingdomId);
  if (refusal) return { ok: false, refusal };
  const { realm, trade, day } = campaign;
  const gold = leverageGain(campaign, kingdomId);
  let next = receive({ ...campaign, trade: { ...trade, sanctions: trade.sanctions.filter((other) => other.kingdomId !== kingdomId), leverage: { ...trade.leverage, [kingdomId]: day } } }, { gold }, "fortune");
  next = markTrade(withRealm(next, remember(realm, realm.playerId, kingdomId, "embargo", -12)), "disputes", -3);
  return { ok: true, campaign: note(next, "leverageUsed", { weight: 2, tone: "good", params: { kingdom: kingdomOf(realm, kingdomId).name, gold }, link: { to: "kingdom", id: kingdomId } }) };
}

/** Refuse, ou rend, les marchandises de Memses à un royaume. */
export function toggleEmbargo(campaign: Campaign, kingdomId: KingdomId): Campaign {
  const { realm, trade } = campaign;
  if (!foreignKingdoms(realm).some(({ id }) => id === kingdomId)) return campaign;
  const kingdom = kingdomOf(realm, kingdomId).name;
  const link = { to: "kingdom", id: kingdomId } as const;
  if (trade.embargoes.includes(kingdomId)) {
    const next = withRealm({ ...campaign, trade: { ...trade, embargoes: trade.embargoes.filter((id) => id !== kingdomId) } }, remember(realm, realm.playerId, kingdomId, "embargo", 4));
    return note(next, "embargoLifted", { weight: 2, tone: "good", params: { kingdom, by: "ours" }, link });
  }
  const hurt = 10 + Math.round(dependenceOf(campaign, kingdomId) / 6);
  let next = withRealm({ ...campaign, trade: { ...trade, embargoes: [...trade.embargoes, kingdomId], flows: { ...trade.flows, [kingdomId]: 0 } } }, remember(realm, realm.playerId, kingdomId, "embargo", -hurt));
  for (const { id, kingdomId: partner, status } of next.trade.agreements) if (partner === kingdomId && status === "active") next = endAgreement(next, id, "broken");
  // Une dépendance rompue ébranle tout un royaume.
  if (hurt > 14) next = withRealm(next, { ...next.realm, kingdoms: { ...next.realm.kingdoms, [kingdomId]: { ...kingdomOf(next.realm, kingdomId), stability: Math.max(0, kingdomOf(next.realm, kingdomId).stability - hurt / 2) } } });
  return note(next, "embargoed", { weight: 2, tone: "plain", params: { kingdom, by: "ours" }, link });
}
