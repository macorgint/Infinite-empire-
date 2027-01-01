"use client";

import { Rich } from "@/components/text/Rich";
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
  const cells = [
    { label: text.sales, value: total(({ sales }) => sales) }, { label: text.purchases, value: total(({ purchases }) => purchases) }, { label: text.transport, value: total(({ transport }) => transport) },
    { label: text.fees, value: total(({ fees }) => fees) }, { label: text.duties, value: total(({ duties }) => duties) }, { label: text.upkeep, value: upkeep }, { label: text.tax, value: customsIncome(campaign) },
  ];
  return (
    <section className="trade-accounts">
      <h3>{text.last}</h3>
      <dl>
        {cells.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd><Rich text={formatNumber(value)} /></dd></div>)}
        <div className="accounts-balance"><dt>{text.balance}</dt><dd data-trend={total(netOf) < 0 ? "down" : "up"}>{formatSigned(total(netOf))}</dd></div>
      </dl>
    </section>
  );
}
