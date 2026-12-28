"use client";

import { Rich } from "@/components/text/Rich";
import { Pick, Why } from "@/components/realm/parts";
import { Facts } from "@/components/ui/Facts";
import { riskLevel } from "@/core/exploration";
import { priceAt, type RouteOrder, type RoutePlan } from "@/core/trade";
import type { GoodId, Load } from "@/core/types";
import { formatSigned, t } from "@/i18n";
import { goodName } from "@/i18n/goodNames";
import { useCampaign } from "@/state/CampaignProvider";
import { GoodTag } from "./GoodGlyph";
import { amountOf } from "./common";

const text = t.living.trade;

export const LoadText = ({ load }: { load: Load | null }) => (load ? <GoodTag id={load.good}><b><Rich text={amountOf(load.good, load.quantity)} plain /></b></GoodTag> : <>{text.routes.empty}</>);
export const RiskBadge = ({ risk }: { risk: number }) => <span className="risk-badge" data-risk={riskLevel(risk)}>{t.living.exploration.risks[riskLevel(risk)]} ({risk}%)</span>;

/** Pas de réglage d'une quantité : une vingtaine de crans au plus. */
const stepOf = (most: number) => (most > 100 ? 10 : most > 40 ? 5 : 1);

export function LoadPicker({ label, good, quantity, most, options, onGood, onQuantity }: { label: string; good: GoodId | null; quantity: number; most: number; options: readonly (readonly [string, string])[]; onGood: (good: GoodId | null) => void; onQuantity: (quantity: number) => void }) {
  return (
    <div className="stack load-picker">
      <Pick label={label} value={good ?? ""} options={[["", text.plan.none], ...options]} onPick={(id) => onGood(id === "" ? null : (id as GoodId))} />
      {good && most > 0 && (
        <label className="pick">
          <span>{text.plan.quantity}{t.colon}<b><Rich text={amountOf(good, quantity)} plain /></b></span>
          <input type="range" min={stepOf(most)} max={most} step={stepOf(most)} value={quantity} aria-label={`${text.plan.quantity}, ${goodName(good)}`} onChange={(event) => onQuantity(Number(event.target.value))} />
        </label>
      )}
    </div>
  );
}

/** Bilan attendu d'un aller-retour, ligne par ligne. */
export function RouteEstimate({ plan, order }: { plan: RoutePlan; order: RouteOrder }) {
  const { campaign } = useCampaign();
  const { plan: words } = text;
  const lines: readonly (readonly [string, number])[] = [
    [words.revenue, plan.revenue], [words.bonus, plan.bonus], [words.importValue, plan.importValue], [words.goodsCost, -plan.goodsCost], [words.purchases, -plan.purchases], [words.transportCost, -plan.transport], [words.duties, -plan.duties], [words.fees, -plan.fees],
    [words.upkeep, plan.profit - (plan.revenue + plan.bonus + plan.importValue - plan.goodsCost - plan.purchases - plan.transport - plan.duties - plan.fees)],
  ];
  const good = order.exports?.good;
  return (
    <>
      <h4>{words.estimate}</h4>
      <Facts items={[{ label: words.duration, value: words.each(plan.days) }, { label: words.risk, value: <RiskBadge risk={plan.risk} /> }]} />
      <dl className="lines">
        {lines.filter(([, amount]) => amount !== 0).map(([label, amount]) => <div key={label}><dt>{label}</dt><dd data-trend={amount < 0 ? "down" : "up"}>{formatSigned(amount)}</dd></div>)}
        <div className="lines-total"><dt>{words.profit}</dt><dd data-trend={plan.profit < 0 ? "down" : "up"}>{formatSigned(plan.profit)}</dd></div>
      </dl>
      <p className="effect"><Rich text={words.weekly(formatSigned(plan.weekly))} /></p>
      {good && <Why label={`${words.whyPrice}${t.colon}${goodName(good)}`} unit={t.percent} items={priceAt(campaign, order.siteId, good, "sell", { road: plan.risk }).factors.map(({ id, points }) => ({ id, label: text.factors[id], points }))} />}
      <Why label={words.whyRisk} items={plan.riskParts.map(({ id, points }) => ({ id, label: text.risks[id], points }))} />
      <p className="note"><Rich text={words.riskHelp} /></p>
    </>
  );
}
