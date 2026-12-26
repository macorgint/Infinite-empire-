import { note } from "@/core/journal";
import { kingdomOf } from "@/core/realm/query";
import type { Campaign, GoodId, KingdomId } from "@/core/types";
import { advanceCaravans } from "./caravans";
import { drawOffers, reportDemand, settleAgreements } from "./contracts";
import { judgeCustoms } from "./influence";
import { calmMarkets } from "./markets";
import { fadeReputation } from "./reputation";
import { EMPTY_WEEK, TRADE_HISTORY } from "./state";
import { restFleet } from "./fleet";
import { drawRouteEvents } from "./routeEvents";
import { drawProposals } from "./proposals";
import { storeOutput } from "./workshops";

/** Un jour de commerce : les échéances d'abord, puis les caravanes. */
export const advanceTradeDay = (campaign: Campaign): Campaign => {
  const { trade } = campaign;
  return trade.routes.length === 0 && !trade.agreements.some(({ status }) => status === "active") ? campaign : advanceCaravans(settleAgreements(campaign));
};

const FLOW_KEPT = 0.93;

/** Clôt la semaine marchande : ateliers, marchés, sanctions échues, offres et comptes. */
export function advanceTradeWeek(campaign: Campaign, before: Campaign, isBanned: (kingdomId: KingdomId, good: GoodId) => boolean): Campaign {
  let next = restFleet(fadeReputation(calmMarkets(storeOutput(campaign, before))));
  const { trade } = next;
  const flows = Object.fromEntries(Object.entries(trade.flows).map(([id, value]) => [id, Math.round(value * FLOW_KEPT)] as const).filter(([, value]) => value > 4));
  const ended = trade.sanctions.filter(({ until }) => until <= next.day);
  // Un royaume disparu n'a plus ni offres ni sanctions.
  const stands = (id: KingdomId) => kingdomOf(next.realm, id).fallenWeek === null;
  next = {
    ...next,
    trade: { ...trade, flows, sanctions: trade.sanctions.filter(({ until, kingdomId }) => until > next.day && stands(kingdomId)), embargoes: trade.embargoes.filter(stands), offers: trade.offers.filter(({ kingdomId }) => stands(kingdomId)), proposals: trade.proposals.filter(({ kingdomId, until }) => stands(kingdomId) && until > next.day), week: EMPTY_WEEK, history: [...trade.history, trade.week].slice(-TRADE_HISTORY) },
  };
  for (const { kingdomId, kind } of ended) {
    if (kind !== "embargo" && kind !== "suspension") continue;
    next = note(next, "embargoLifted", { weight: 2, tone: "good", params: { kingdom: kingdomOf(next.realm, kingdomId).name, by: "theirs" }, link: { to: "kingdom", id: kingdomId } });
  }
  return drawProposals(drawRouteEvents(reportDemand(judgeCustoms(drawOffers(next, isBanned)))), isBanned);
}
