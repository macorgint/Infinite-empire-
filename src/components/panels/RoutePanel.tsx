"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { LawNotice } from "@/components/civic/LawBadge";
import { roadTitle } from "@/components/civic/RoadPanel";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { KingdomLinks, Order, Pick, Price, Why } from "@/components/realm/parts";
import { routeName, StatusBadge } from "@/components/trade/RouteName";
import { LoadPicker, LoadText, RiskBadge, RouteEstimate } from "@/components/trade/routeParts";
import { merchantOptions } from "@/components/trade/common";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { dateOf } from "@/core/calendar";
import { roadById, roadKind, roadState, roadUnder } from "@/core/roads";
import { isBanned } from "@/core/covert";
import {
  GOOD_IDS, GUARD_IDS, capacityOf, caravanStatus, checkRoute, convoyOf, cycleDays, fitting, heldOf, isDangerous, marketOwner, openingCost, orderOfProposal, planRoute, riskOf, routeCapacity, routeStatus, routeUpkeep, securityOf, siteAtCapital, tollOf,
} from "@/core/trade";
import type { CaravanRoute, GoodId, GuardId, KingdomId, Load, RouteProposal, TradeLane } from "@/core/types";
import { formatNumber, formatSigned, t } from "@/i18n";
import { describeSeason } from "@/i18n/describeDynasty";
import { describeLivingRefusal } from "@/i18n/describeLiving";
import { kingdomName } from "@/i18n/describeRealm";
import { goodName } from "@/i18n/goodNames";
import { grandTexts } from "@/i18n/grandTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { PanelHeading } from "./PanelHeading";
import { inText } from "@/i18n/inText";

const { route: text } = stageTexts;
const trade = t.living.trade;

const Gone = ({ message }: { message: string }) => <p className="note"><Rich text={message} /></p>;

/** Ce que l'on touche sur la carte : une route de l'empire, une proposition, ou celle de deux autres royaumes. */
export function RoutePanel({ id }: { id: string }) {
  const { campaign } = useCampaign();
  const route = campaign.trade.routes.find((other) => other.id === id);
  if (route) return <OwnRoute key={id} route={route} />;
  const proposal = campaign.trade.proposals.find((other) => other.id === id);
  if (proposal) return <Proposal key={id} proposal={proposal} />;
  const lane = campaign.realm.lanes.find((other) => other.id === id);
  return lane ? <Lane lane={lane} /> : <Gone message={text.gone} />;
}

/** Royaumes que relie ou traverse une route. */
const crossed = (campaign: ReturnType<typeof useCampaign>["campaign"], path: readonly number[]): readonly KingdomId[] =>
  [...new Set(path.flatMap((tile) => { const land = campaign.atlas.provinces[tile]; return land ? (campaign.realm.lands[land]?.ownerId ?? []) : []; }))];

function OwnRoute({ route }: { route: CaravanRoute }) {
  const { campaign, act } = useCampaign();
  const { select, openTrade } = useGameUi();
  const { id, siteId, originId, transport, guard, merchantId, stage, waiting, days, last, earned, spent, trips, robbed, events, agreementId, opened, ready, start, arrives, then, exports, imports } = route;
  const { atlas, day, dynasty } = campaign;
  const status = routeStatus(campaign, route);
  const { risk, parts } = riskOf(campaign, route);
  const merchant = merchantId ? dynasty.characters[merchantId] : undefined;
  const owner = marketOwner(campaign, siteId);
  const isMoving = stage === "outbound" || stage === "inbound";
  const from = originId ?? siteAtCapital(campaign);
  const isRisky = isDangerous(campaign, route);
  return (
    <>
      <PanelHeading title={routeName(campaign, route)} subtitle={<StatusBadge status={status} />} />
      <p className="lead"><Rich text={grandTexts.routes.statuses[status].text} /></p>
      {status === "construction" && <Meter label={text.building(ready - day)} value={day - opened} max={Math.max(1, ready - opened)} display={null} tone="gold" />}
      {isMoving && <Meter label={`${trade.stages[stage]}, ${stage === "outbound" ? trade.routes.arrive(arrives - day) : trade.routes.home(arrives - day)}`} value={day - start} max={arrives - start} display={null} tone="gold" />}
      {route.trouble && route.trouble.until > day && <p className="warning"><Icon name="alert" size={18} />{grandTexts.routeEvents[route.trouble.id].name}</p>}
      {waiting && status !== "construction" && <p className="warning"><Icon name="alert" size={18} />{trade.waits[waiting]}</p>}
      {isRisky && <p className="warning"><Icon name="alert" size={18} />{text.risky}</p>}
      <Facts
        items={[
          { label: text.from, value: <TownLink id={from} /> },
          { label: text.to, value: <TownLink id={siteId} /> },
          { label: text.goods, value: <><span className="stacked">{text.out}{t.colon}<LoadText load={exports} /></span><span className="stacked">{text.back}{t.colon}<LoadText load={imports} /></span></> },
          { label: text.balance, value: <><b data-trend={earned < spent ? "down" : "up"}>{formatSigned(earned - spent)}</b><small>{trade.routes.trips(trips)}{robbed > 0 ? `, ${trade.routes.robbed(robbed)}` : ""}</small></> },
          { label: text.security, value: <>{securityOf(campaign, route)}{t.percent}<small><RiskBadge risk={risk} /></small></> },
        ]}
      />
      <LawNotice kingdomId={owner} goods={[exports?.good, imports?.good]} />
      <Convoy route={route} />
      <details className="disclosure">
        <summary>{stageTexts.land.more}</summary>
        <Facts
          items={[
            { label: text.countries, value: <KingdomLinks ids={crossed(campaign, route.path)} /> },
            { label: text.transport, value: t.living.technology.transports[transport].name },
            { label: text.capacity, value: text.load(formatNumber(routeCapacity(campaign, route))) },
            { label: text.frequency, value: text.every(cycleDays(days)) },
            { label: text.revenue, value: last ? <>{formatSigned(last.revenue)}<small>{t.living.trade.plan.profit}{t.colon}{formatSigned(last.revenue - last.costs)}</small></> : "–" },
            { label: text.upkeep, value: text.perWeek(formatNumber(routeUpkeep({ trade: { ...campaign.trade, routes: [route], posts: [] } }))) },
            { label: text.tariffs, value: text.percent(tollOf(campaign, owner)) },
            { label: text.guards, value: trade.guards[guard].name },
            { label: text.opened, value: t.living.time.date(dateOf(opened).day, t.seasons[dateOf(opened).season]) },
          ]}
        />
        <Why label={trade.plan.whyRisk} items={parts.map(({ id: part, points }) => ({ id: part, label: trade.risks[part], points }))} />
      </details>
      <section className="panel-section">
        <h3>{text.merchant}</h3>
        {merchant ? <PersonButton person={merchant} /> : <p className="note"><Rich text={trade.routes.broker} /></p>}
      </section>
      {agreementId ? <p className="note"><Rich text={text.contract} /></p> : <Adjust route={route} />}
      <Rename route={route} />
      <section className="panel-section">
        <h3>{text.events}</h3>
        {events.length === 0 ? <p className="note"><Rich text={text.noEvents} /></p> : (
          <ul className="route-events">
            {events.toReversed().slice(0, 6).map((event, rank) => {
              const { name, text: say } = grandTexts.routeEvents[event.id];
              return <li key={`${event.day}-${rank}`}><small><Rich text={t.living.time.date(dateOf(event.day).day, t.seasons[dateOf(event.day).season])} plain /></small><strong><Rich text={name} plain /></strong><span>{say(atlas.sites[siteId]!.name, formatNumber(Math.abs(event.gold)), 2)}</span></li>;
            })}
          </ul>
        )}
      </section>
      <section className="tablet-inset">
        <div className="army-orders">
          <button type="button" className="action" onClick={() => act({ kind: "pauseRoute", id })}><Icon name={stage === "paused" ? "play" : "pause"} size={18} />{stage === "paused" ? trade.routes.resume : then === "pause" ? trade.routes.pausing : trade.routes.pause}</button>
          {then === "close" ? <span className="note"><Rich text={trade.routes.closing} plain /></span> : <ConfirmButton label={trade.routes.close} warning={trade.routes.closeWarning} confirm={trade.routes.closeConfirm} keep={trade.routes.keep} onConfirm={() => { act({ kind: "closeRoute", id }); if (!isMoving) select(null); }} />}
          <button type="button" className="text-button" onClick={() => openTrade("routes")}>{t.views.trade.label}</button>
        </div>
      </section>
    </>
  );
}

/** Les caravanes qui servent cette route, et la route qu'elles suivent. */
function Convoy({ route }: { route: CaravanRoute }) {
  const { campaign } = useCampaign();
  const { select, openTrade } = useGameUi();
  const { fleet, roads } = t.living.cities;
  const convoy = convoyOf(campaign, route.id);
  const road = roadUnder(campaign, route.path);
  return (
    <section className="panel-section">
      <h3><Rich text={fleet.title} plain /></h3>
      {convoy.length === 0 && <p className="warning"><Icon name="alert" size={18} />{trade.waits.caravan}</p>}
      <ul className="link-list">
        {convoy.map((caravan) => <li key={caravan.id}><button type="button" onClick={() => select({ kind: "caravan", id: caravan.id })}><strong><Rich text={fleet.name(caravan.ordinal)} plain /></strong><span>{fleet.statuses[caravanStatus(campaign, caravan)]}, {fleet.capacity.toLowerCase()} {formatNumber(capacityOf(campaign, caravan))}</span></button></li>)}
        {road && <li><button type="button" onClick={() => select({ kind: "road", id: road.id })}><strong><Rich text={roads.kinds[roadKind(road)].name} plain /></strong><span>{roads.states[roadState(campaign, road)].name}, {roads.condition.toLowerCase()} {Math.round(road.condition)}{t.percent}</span></button></li>}
      </ul>
      <button type="button" className="text-button" onClick={() => openTrade("caravans")}>{fleet.assign}</button>
    </section>
  );
}

function TownLink({ id }: { id: string }) {
  const { campaign } = useCampaign();
  const { select } = useGameUi();
  const owner = marketOwner(campaign, id);
  return <><button type="button" className="text-button" onClick={() => select({ kind: "settlement", id })}>{campaign.atlas.sites[id]!.name}</button><small><Rich text={owner === null ? trade.plan.free : kingdomName(campaign.realm, owner)} plain /></small></>;
}

function Rename({ route }: { route: CaravanRoute }) {
  const { act } = useCampaign();
  const [name, setName] = useState(route.name ?? "");
  return (
    <details className="disclosure">
      <summary>{text.rename}</summary>
      <form className="name-form" onSubmit={(event) => { event.preventDefault(); act({ kind: "renameRoute", id: route.id, name }); }}>
        <label className="pick"><span>{text.name}</span><input type="text" value={name} maxLength={36} placeholder={text.namePlaceholder} onChange={(event) => setName(event.target.value)} /></label>
        <button type="submit" className="action">{stageTexts.army.save}</button>
      </form>
    </details>
  );
}

/** Change la cargaison, la garde et le marchand d'une route qui existe déjà. */
function Adjust({ route }: { route: CaravanRoute }) {
  const { campaign, act } = useCampaign();
  const [exports, setExports] = useState<Load | null>(route.exports);
  const [imports, setImports] = useState<Load | null>(route.imports);
  const [guard, setGuard] = useState<GuardId>(route.guard);
  const [merchantId, setMerchant] = useState(route.merchantId ?? "");
  const owner = marketOwner(campaign, route.siteId);
  const optionsOf = (ids: readonly GoodId[]) => ids.map((id) => [id, `${goodName(id)}${isBanned(campaign, owner, id) ? ` (${trade.plan.banned})` : ""}`] as const);
  const most = (good: GoodId) => fitting(routeCapacity(campaign, route), good);
  const start = (good: GoodId | null): Load | null => (good ? { good, quantity: Math.max(1, Math.round(most(good) * 0.5)) } : null);
  const own = GOOD_IDS.filter((good) => heldOf(campaign, good) >= 1 || good === route.exports?.good);
  const merchants = merchantOptions(campaign);
  const current = route.merchantId ? campaign.dynasty.characters[route.merchantId] : undefined;
  return (
    <details className="disclosure">
      <summary>{text.adjust}</summary>
      <div className="stack">
        <LoadPicker label={text.out} good={exports?.good ?? null} quantity={exports?.quantity ?? 0} most={exports ? most(exports.good) : 0} options={optionsOf(own)} onGood={(good) => setExports(start(good))} onQuantity={(quantity) => setExports(exports && { ...exports, quantity })} />
        <LoadPicker label={text.back} good={imports?.good ?? null} quantity={imports?.quantity ?? 0} most={imports ? most(imports.good) : 0} options={optionsOf(GOOD_IDS)} onGood={(good) => setImports(start(good))} onQuantity={(quantity) => setImports(imports && { ...imports, quantity })} />
        <Pick label={trade.plan.guard} value={guard} options={GUARD_IDS.map((id) => [id, trade.guards[id].name] as const)} onPick={(id) => setGuard(id as GuardId)} />
        <Pick label={trade.plan.merchant} value={merchantId} options={current && !merchants.some(([id]) => id === current.id) ? [...merchants, [current.id, current.name] as const] : merchants} onPick={setMerchant} />
        <Order label={text.apply} refusal={exports || imports ? null : text.needOne} onOrder={() => (exports || imports) && act({ kind: "adjustRoute", id: route.id, change: { exports, imports, guard, merchantId: merchantId || null } })} />
        <p className="note"><Rich text={text.applied} /></p>
      </div>
    </details>
  );
}

function Proposal({ proposal }: { proposal: RouteProposal }) {
  const { campaign, act } = useCampaign();
  const { select } = useGameUi();
  const { id, kingdomId, siteId, exports, imports, reason, until } = proposal;
  const order = orderOfProposal(proposal);
  const plan = planRoute(campaign, order);
  const refusal = checkRoute(campaign, order, (good) => isBanned(campaign, marketOwner(campaign, siteId), good));
  return (
    <>
      <PanelHeading title={campaign.atlas.sites[siteId]!.name} subtitle={<StatusBadge status="proposed" />} />
      <p className="lead"><Rich text={grandTexts.proposals.note(kingdomName(campaign.realm, kingdomId), campaign.atlas.sites[siteId]!.name, inText(goodName((exports ?? imports)!.good)), grandTexts.proposals.reasons[reason])} /></p>
      <Facts items={[{ label: text.goods, value: <><span className="stacked">{text.out}{t.colon}<LoadText load={exports} /></span><span className="stacked">{text.back}{t.colon}<LoadText load={imports} /></span></> }, { label: text.countries, value: <KingdomLinks ids={plan ? crossed(campaign, plan.path) : [kingdomId]} /> }]} />
      {plan && <RouteEstimate plan={plan} order={order} />}
      <section className="tablet-inset">
        <h3>{text.costs}</h3>
        <LawNotice kingdomId={kingdomId} goods={[exports?.good, imports?.good]} />
        <Price cost={openingCost(campaign, order)} />
        <p className="note"><Rich text={text.until(Math.max(1, until - campaign.day))} /></p>
        <Order label={text.accept} refusal={refusal && describeLivingRefusal(refusal)} onOrder={() => { act({ kind: "acceptProposal", id }); if (!refusal) select(null); }} />
        <button type="button" className="text-button" onClick={() => { act({ kind: "declineProposal", id }); select(null); }}>{text.decline}</button>
      </section>
    </>
  );
}

function Lane({ lane }: { lane: TradeLane }) {
  const { campaign } = useCampaign();
  const { select } = useGameUi();
  const { from, to, good, reason, status, weekly, opened } = lane;
  const road = roadById(campaign, `road-${lane.id}`);
  return (
    <>
      <PanelHeading title={text.foreign} subtitle={<span className="route-status" data-status={status}>{grandTexts.routes.laneStatuses[status]}</span>} />
      <p className="lead"><Rich text={text.between(kingdomName(campaign.realm, from), kingdomName(campaign.realm, to))} /></p>
      <Facts
        items={[
          { label: text.countries, value: <KingdomLinks ids={[from, to]} /> },
          { label: text.goods, value: goodName(good) },
          { label: text.why, value: grandTexts.routes.laneReasons[reason] },
          { label: text.weekly, value: text.perWeek(formatNumber(weekly)) },
          { label: text.opened, value: describeSeason(opened) },
        ]}
      />
      <p className="note"><Rich text={text.foreignNote} /></p>
      {road && <button type="button" className="action" onClick={() => select({ kind: "road", id: road.id })}><Icon name="trade" size={20} />{roadTitle(campaign, road)}</button>}
    </>
  );
}
