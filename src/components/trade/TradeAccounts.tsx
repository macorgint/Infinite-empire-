"use client";

import { Facts } from "@/components/ui/Facts";
import { customsIncome, routeUpkeep } from "@/core/trade";
import type { TradeWeek } from "@/core/types";
import { formatNumber, formatSigned, t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";

const text = t.living.trade.week;
const SHOWN = 6;
const netOf = ({ sales, purchases, transport, fees, duties }: TradeWeek) => sales - purchases - transport - fees - duties;

/** Ce que le commerce légal rapporte et coûte, d'un coup d'œil. */
export function TradeAccounts() {
  const { campaign } = useCampaign();
  const { week, history } = campaign.trade;
  const recent = history.slice(-SHOWN);
  const upkeep = routeUpkeep(campaign);
  const total = (read: (entry: TradeWeek) => number) => recent.reduce((sum, entry) => sum + read(entry), read(week));
  if (recent.length === 0 && campaign.trade.routes.length === 0) return null;
  return (
    <section className="trade-accounts" aria-label={text.last}>
      <Facts items={[
        { label: text.sales, value: formatNumber(total(({ sales }) => sales)) }, { label: text.purchases, value: formatNumber(total(({ purchases }) => purchases)) }, { label: text.transport, value: formatNumber(total(({ transport }) => transport)) },
        { label: text.fees, value: formatNumber(total(({ fees }) => fees)) }, { label: text.duties, value: formatNumber(total(({ duties }) => duties)) }, { label: text.upkeep, value: formatNumber(upkeep) }, { label: text.tax, value: formatNumber(customsIncome(campaign)) },
        { label: text.balance, value: <b data-trend={total(netOf) < 0 ? "down" : "up"}>{formatSigned(total(netOf))}</b> },
      ]} />
      <small>{text.last}</small>
    </section>
  );
}
