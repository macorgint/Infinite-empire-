import { weekOf } from "@/core/calendar";
import { hasMet } from "@/core/exploration/fog";
import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { foreignKingdoms, kingdomOf, treatyBetween } from "@/core/realm/query";
import { haveContact, remember, scoreBetween } from "@/core/realm/relations";
import type { Campaign, GoodId, KingdomId, Load, RouteProposal } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { mostOf, openRoute, pathTo, type RouteOrder, type RouteRefusal } from "./caravans";
import { accessTo, knownMarkets, marketOwner } from "./markets";

/** Semaine avant laquelle personne ne propose de route : le monde se découvre d'abord. */
export const PROPOSALS_AFTER = 8;
const PROPOSALS_KEPT = 2;
const PROPOSAL_DAYS = 50;
const REST_WEEKS = 6;

const NEEDS = ["food", "water", "stone"] as const;

/** Ce qu'un royaume gagnerait à une route avec Memphis. Sans raison, il ne propose rien. */
export function proposalMotive(campaign: Campaign, id: KingdomId): { reason: RouteProposal["reason"]; good: GoodId; side: "sell" | "buy" } | null {
  const { realm, stocks } = campaign;
  const { stocks: theirs, ambition } = kingdomOf(realm, id);
  const lacking = NEEDS.find((good) => theirs[good] < 160 && stocks[good] > 500);
  if (lacking) return { reason: "shortage", good: lacking, side: "sell" };
  const spare = NEEDS.find((good) => theirs[good] > 900 && stocks[good] < 700);
  if (spare) return { reason: "surplus", good: spare, side: "buy" };
  const relation = scoreBetween(campaign, realm.playerId, id);
  const ample = NEEDS.find((good) => stocks[good] > 700);
  return ample && (relation >= 30 || (relation >= 12 && ambition === "controlTrade")) ? { reason: "friendship", good: ample, side: "sell" } : null;
}

export function drawProposals(campaign: Campaign, isBanned: (kingdomId: KingdomId, good: GoodId) => boolean): Campaign {
  const { trade, realm, worldSeed, day } = campaign;
  const week = weekOf(day);
  const last = trade.proposals.at(-1);
  if (week < PROPOSALS_AFTER || week % 3 !== 1 || trade.proposals.length >= PROPOSALS_KEPT || (last && last.until - PROPOSAL_DAYS > day - REST_WEEKS * 10)) return campaign;
  const random = randomFor(worldSeed, `proposals-${week}`);
  const options = foreignKingdoms(realm).filter(({ id }) => hasMet(campaign, id) && (haveContact(realm, id, realm.playerId) || treatyBetween(realm, id, realm.playerId, "trade")) && accessTo(campaign, id) === "open" && !trade.proposals.some(({ kingdomId }) => kingdomId === id)
    && !trade.routes.some(({ siteId }) => marketOwner(campaign, siteId) === id)).flatMap(({ id }) => {
    const motive = proposalMotive(campaign, id);
    const site = knownMarkets(campaign).filter((market) => marketOwner(campaign, market.id) === id && pathTo(campaign, market.id)).sort((a, b) => Number(b.id === kingdomOf(realm, id).seatId) - Number(a.id === kingdomOf(realm, id).seatId) || a.id.localeCompare(b.id))[0];
    return motive && site && !isBanned(id, motive.good) ? [{ id, motive, site }] : [];
  });
  if (options.length === 0 || !random.chance(0.4)) return campaign;
  const { id, motive, site } = random.pick(options);
  const load: Load = { good: motive.good, quantity: Math.floor(mostOf(campaign, "caravan", motive.good) / 10) * 10 };
  const proposal: RouteProposal = { id: `proposal-${trade.nextId}`, kingdomId: id, siteId: site.id, exports: motive.side === "sell" ? load : null, imports: motive.side === "buy" ? load : null, reason: motive.reason, until: day + PROPOSAL_DAYS };
  return note({ ...campaign, trade: { ...trade, nextId: trade.nextId + 1, proposals: [...trade.proposals, proposal] } }, "routeProposal", { weight: 2, tone: "good", params: { kingdom: kingdomOf(realm, id).name, town: site.name, good: motive.good, reason: motive.reason }, link: { to: "view", view: "trade" } });
}

export const orderOfProposal = ({ siteId, exports, imports }: RouteProposal): RouteOrder => ({ siteId, exports, imports, transport: "caravan", guard: "none", merchantId: null });
/** Accepte une route proposée : elle s'ouvre comme n'importe quelle autre, au même prix. */
export function acceptProposal(campaign: Campaign, proposalId: string, isBanned?: (good: GoodId) => boolean): { ok: true; campaign: Campaign } | { ok: false; refusal: RouteRefusal } {
  const proposal = campaign.trade.proposals.find(({ id }) => id === proposalId);
  if (!proposal) return { ok: false, refusal: { reason: "nothingToTrade" } };
  const result = openRoute(campaign, orderOfProposal(proposal), isBanned);
  if (!result.ok) return result;
  const next = dropProposal(result.campaign, proposalId);
  return { ok: true, campaign: withRealm(next, remember(next.realm, next.realm.playerId, proposal.kingdomId, "commerce", 4)) };
}
const dropProposal = (campaign: Campaign, id: string): Campaign => ({ ...campaign, trade: { ...campaign.trade, proposals: campaign.trade.proposals.filter((other) => other.id !== id) } });
export function declineProposal(campaign: Campaign, proposalId: string): Campaign {
  const proposal = campaign.trade.proposals.find(({ id }) => id === proposalId);
  if (!proposal) return campaign;
  const next = dropProposal(campaign, proposalId);
  return withRealm(next, remember(next.realm, next.realm.playerId, proposal.kingdomId, "refusal", -1.5));
}
