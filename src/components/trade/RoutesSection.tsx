"use client";

import { useState } from "react";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { KingdomLink, Order, Pick, Price, Why } from "@/components/realm/parts";
import { Facts } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import { listTradeProspects } from "@/core/economy";
import { riskLevel } from "@/core/exploration";
import { isBanned } from "@/core/covert";
import {
  GOOD_IDS, GUARD_IDS, bestMarkets, checkRoute, freeRoutes, heldOf, knownMarkets, marketOwner, maxRoutes, mostOf, placeOf, planRoute, priceAt, riskOf, routeCost, type RouteOrder, type RoutePlan,
} from "@/core/trade";
import type { CaravanRoute, GoodId, GuardId, Load, TransportId } from "@/core/types";
import { tileId } from "@/core/world/hex";
import { formatPrice, formatSigned, t } from "@/i18n";
import { describeLivingRefusal } from "@/i18n/describeLiving";
import { goodName } from "@/i18n/goodNames";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { GoodTag } from "./GoodGlyph";
import { amountOf, merchantOptions, ownerName, transportOptions } from "./common";

const text = t.living.trade;

export function RoutesSection() {
  const { campaign } = useCampaign();
  const { routes } = campaign.trade;
  const treaties = listTradeProspects(campaign, 12).filter(({ isOpen, weekly }) => isOpen && weekly > 0);
  return (
    <div className="stack">
      <section className="tablet-inset">
        <div className="inset-title"><h3>{text.routes.active}</h3><span className="note">{text.routes.slots(maxRoutes(campaign) - freeRoutes(campaign), maxRoutes(campaign))}</span></div>
        {routes.length === 0 && <p className="note">{text.routes.none}</p>}
        <ul className="voyages">{routes.map((route) => <li key={route.id}><Caravan route={route} /></li>)}</ul>
      </section>
      <Planner />
      {treaties.length > 0 && (
        <section className="tablet-inset">
          <h3>{text.routes.treaties}</h3>
          <p className="note">{text.routes.treatiesNote}</p>
          <dl className="lines">{treaties.map(({ kingdomId, weekly }) => <div key={kingdomId}><dt><KingdomLink id={kingdomId} /></dt><dd>{t.realm.diplomacy.weekly(formatSigned(weekly))}</dd></div>)}</dl>
        </section>
      )}
    </div>
  );
}

const LoadText = ({ load }: { load: Load | null }) => (load ? <GoodTag id={load.good}><b>{amountOf(load.good, load.quantity)}</b></GoodTag> : <>{text.routes.empty}</>);

function Caravan({ route }: { route: CaravanRoute }) {
  const { campaign, act } = useCampaign();
  const { showOnMap } = useGameUi();
  const { id, siteId, stage, waiting, start, arrives, merchantId, trips, robbed, earned, spent, last, transport, agreementId } = route;
  const { day, atlas, dynasty } = campaign;
  const merchant = merchantId ? dynasty.characters[merchantId] : undefined;
  const isMoving = stage === "outbound" || stage === "inbound";
  const { risk, parts } = riskOf(campaign, route);
  return (
    <article className="voyage caravan" data-stage={stage}>
      <div className="voyage-head">
        <div>
          <strong className="town-name">{atlas.sites[siteId]!.name}</strong>
          <span>{ownerName(campaign, siteId)}. {t.living.technology.transports[transport].name}{agreementId ? `. ${text.routes.contract}` : ""}</span>
        </div>
        {merchant ? <PersonButton person={merchant} /> : <span className="note">{text.routes.broker}</span>}
        <strong className="caravan-stage">{text.stages[stage]}{stage === "outbound" ? `, ${text.routes.arrive(arrives - day)}` : stage === "inbound" ? `, ${text.routes.home(arrives - day)}` : ""}</strong>
      </div>
      {isMoving && <Meter label={text.stages[stage]} value={day - start} max={arrives - start} display={null} tone="gold" />}
      {waiting && <p className="warning">{text.waits[waiting]}</p>}
      <Facts items={[
        { label: text.routes.exports, value: <LoadText load={route.exports} /> },
        { label: text.routes.imports, value: <LoadText load={route.imports} /> },
        { label: text.routes.last, value: last ? formatSigned(last.revenue - last.costs) : "–" },
        { label: text.routes.total, value: <>{formatSigned(earned - spent)}<small>{text.routes.trips(trips)}{robbed > 0 ? `, ${text.routes.robbed(robbed)}` : ""}</small></> },
        { label: text.routes.risk, value: <RiskBadge risk={risk} /> },
      ]} />
      <Why label={text.plan.whyRisk} items={parts.map(({ id: part, points }) => ({ id: part, label: text.risks[part], points }))} />
      <div className="army-orders">
        <button type="button" className="action" onClick={() => showOnMap({ kind: "tile", id: tileId(placeOf(route, day).tile) })}>{t.info.showOnMap}</button>
        <button type="button" className="text-button" onClick={() => act({ kind: "pauseRoute", id })}>{stage === "paused" ? text.routes.resume : route.then === "pause" ? text.routes.pausing : text.routes.pause}</button>
        {route.then === "close" ? <span className="note">{text.routes.closing}</span> : <ConfirmButton label={text.routes.close} warning={text.routes.closeWarning} confirm={text.routes.closeConfirm} keep={text.routes.keep} onConfirm={() => act({ kind: "closeRoute", id })} />}
      </div>
    </article>
  );
}

export const RiskBadge = ({ risk }: { risk: number }) => <span className="risk-badge" data-risk={riskLevel(risk)}>{t.living.exploration.risks[riskLevel(risk)]} ({risk}%)</span>;

/** Pas de réglage d'une quantité : une vingtaine de crans au plus. */
const stepOf = (most: number) => (most > 100 ? 10 : most > 40 ? 5 : 1);

function LoadPicker({ label, good, quantity, most, options, onGood, onQuantity }: { label: string; good: GoodId | null; quantity: number; most: number; options: readonly (readonly [string, string])[]; onGood: (good: GoodId | null) => void; onQuantity: (quantity: number) => void }) {
  return (
    <div className="stack load-picker">
      <Pick label={label} value={good ?? ""} options={[["", text.plan.none], ...options]} onPick={(id) => onGood(id === "" ? null : (id as GoodId))} />
      {good && most > 0 && (
        <label className="pick">
          <span>{text.plan.quantity}: <b>{amountOf(good, quantity)}</b></span>
          <input type="range" min={stepOf(most)} max={most} step={stepOf(most)} value={quantity} aria-label={`${text.plan.quantity}, ${goodName(good)}`} onChange={(event) => onQuantity(Number(event.target.value))} />
        </label>
      )}
    </div>
  );
}

function Planner() {
  const { campaign, act } = useCampaign();
  const [town, setTown] = useState<string | null>(null);
  const [wantedGood, setGood] = useState<GoodId | null | undefined>(undefined);
  const [amount, setAmount] = useState<number | null>(null);
  const [back, setBack] = useState<GoodId | null>(null);
  const [backAmount, setBackAmount] = useState<number | null>(null);
  const [transport, setTransport] = useState<TransportId>("caravan");
  const [guard, setGuard] = useState<GuardId>("none");
  const [wantedMerchant, setMerchant] = useState("");

  const held = GOOD_IDS.filter((good) => heldOf(campaign, good) >= 1);
  const good = wantedGood === undefined ? (held.find((id) => heldOf(campaign, id) >= 10 && id === "goldwork") ?? held.find((id) => id === "provisions") ?? "food") : wantedGood;
  const best = good ? bestMarkets(campaign, good) : [];
  const markets = knownMarkets(campaign);
  const site = markets.find(({ id }) => id === town) ?? best[0]?.site ?? markets[0];
  if (!site) return <section className="tablet-inset"><h3>{text.plan.title}</h3><p className="note">{text.plan.noTown}</p></section>;

  const merchants = merchantOptions(campaign);
  const merchantId = merchants.some(([id]) => id === wantedMerchant) ? wantedMerchant : "";
  const loadOf = (id: GoodId | null, wanted: number | null, isOwned: boolean): { load: Load | null; most: number } => {
    if (!id) return { load: null, most: 0 };
    const most = Math.max(0, Math.floor(Math.min(mostOf(campaign, transport, id), isOwned ? Math.max(heldOf(campaign, id), 1) : Infinity)));
    return { most, load: most > 0 ? { good: id, quantity: Math.min(most, wanted ?? Math.max(1, Math.round(most * (isOwned ? 0.6 : 0.4)))) } : null };
  };
  const out = loadOf(good, amount, true);
  const home = loadOf(back, backAmount, false);
  const order: RouteOrder = { siteId: site.id, exports: out.load, imports: home.load, transport, guard, merchantId: merchantId || null };
  const plan = planRoute(campaign, order);
  const owner = marketOwner(campaign, site.id);
  const refusal = checkRoute(campaign, order, (id) => isBanned(campaign, owner, id));
  const optionFor = (id: GoodId, isOwned: boolean) => [id, `${goodName(id)}${isOwned ? `, ${text.plan.held(amountOf(id, heldOf(campaign, id)))}` : ""}${isBanned(campaign, owner, id) ? ` (${text.plan.banned})` : ""}`] as const;
  return (
    <section className="tablet-inset">
      <h3>{text.plan.title}</h3>
      <div className="split">
        <div className="stack">
          <Pick label={text.plan.town} value={site.id} options={markets.map(({ id, name }) => [id, text.plan.towns(name, ownerName(campaign, id), planRoute(campaign, { ...order, siteId: id })?.days ?? 0)] as const)} onPick={setTown} />
          <LoadPicker label={text.plan.good} good={good} quantity={out.load?.quantity ?? 0} most={out.most} options={(good && !held.includes(good) ? [good, ...held] : held).map((id) => optionFor(id, true))} onGood={(id) => { setGood(id); setAmount(null); }} onQuantity={setAmount} />
          <LoadPicker label={text.plan.back} good={back} quantity={home.load?.quantity ?? 0} most={home.most} options={GOOD_IDS.map((id) => optionFor(id, false))} onGood={(id) => { setBack(id); setBackAmount(null); }} onQuantity={setBackAmount} />
          <Pick label={text.plan.transport} value={transport} options={transportOptions(campaign)} onPick={(id) => setTransport(id as TransportId)} />
          <Pick label={text.plan.guard} value={guard} options={GUARD_IDS.map((id) => [id, text.guards[id].name] as const)} onPick={(id) => setGuard(id as GuardId)} />
          <p className="note">{text.guards[guard].text}</p>
          <Pick label={text.plan.merchant} value={merchantId} options={merchants} onPick={setMerchant} />
          {best.length > 0 && good && (
            <div>
              <h4>{text.plan.best}: {goodName(good)}</h4>
              <ul className="best-markets">{best.map(({ site: other, price }) => <li key={other.id}><button type="button" className="text-button" aria-pressed={other.id === site.id} onClick={() => setTown(other.id)}>{other.name}</button> <b>{formatPrice(price)}</b></li>)}</ul>
            </div>
          )}
        </div>
        <div className="stack">
          {plan && <Estimate plan={plan} order={order} />}
          <Price cost={routeCost(transport)} />
          <Order label={text.plan.open} refusal={refusal && (refusal.reason === "restrictedGood" ? text.plan.illegal : describeLivingRefusal(refusal))} onOrder={() => act({ kind: "openRoute", order })} />
        </div>
      </div>
    </section>
  );
}

function Estimate({ plan, order }: { plan: RoutePlan; order: RouteOrder }) {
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
      <p className="effect">{words.weekly(formatSigned(plan.weekly))}</p>
      {good && <Why label={`${words.whyPrice}: ${goodName(good)}`} unit="%" items={priceAt(campaign, order.siteId, good, "sell", { road: plan.risk }).factors.map(({ id, points }) => ({ id, label: text.factors[id], points }))} />}
      <Why label={words.whyRisk} items={plan.riskParts.map(({ id, points }) => ({ id, label: text.risks[id], points }))} />
      <p className="note">{words.riskHelp}</p>
    </>
  );
}
