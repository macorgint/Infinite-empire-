"use client";

import { Rich } from "@/components/text/Rich";
import { useEffect, useState } from "react";
import { LawNotice } from "@/components/civic/LawBadge";
import { Choices, KingdomLinks, Order, Pick, Price } from "@/components/realm/parts";
import { LoadPicker, RouteEstimate } from "@/components/trade/routeParts";
import { amountOf, merchantOptions, ownerName } from "@/components/trade/common";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { isBanned } from "@/core/covert";
import { landOf } from "@/core/realm";
import {
  CARAVAN_PRICE, GOOD_IDS, GUARD_IDS, TRANSPORT_IDS, bestMarkets, canUse, checkRoute, cycleDays, fitting, freeCaravans, heldOf, homeTowns, knownMarkets, marketOwner, mostOf, openingCost, orderCapacity, pickCaravans, planRoute, routeNeeds, siteAtCapital, tollOf, type RouteOrder,
} from "@/core/trade";
import type { Campaign, CaravanMode, GoodId, GuardId, Load, Selection, SettlementId, TransportId } from "@/core/types";
import type { WorldIndex } from "@/core/world";
import { gameEvents } from "@/game/bridge/gameEvents";
import { formatNumber, formatPrice, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { describeLivingRefusal } from "@/i18n/describeLiving";
import { goodName } from "@/i18n/goodNames";
import { grandTexts } from "@/i18n/grandTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi, type RouteDraft } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";
import { PanelHeading } from "./PanelHeading";

const { route: text } = stageTexts;
const trade = t.living.trade;
const { fleet } = t.living.cities;
const MODES: readonly CaravanMode[] = ["dedicated", "flexible"];
type Direction = keyof typeof text.directions;
const DIRECTIONS = Object.keys(text.directions) as Direction[];

/** Ville que désigne un appui sur la carte : elle-même, celle de la case, ou la plus grande de la province. */
export function townAt(campaign: Campaign, index: WorldIndex, selection: Selection | null): SettlementId | null {
  if (!selection || selection.kind === "route" || selection.kind === "lane") return null;
  if (selection.kind === "settlement") return selection.id;
  if (selection.kind === "tile") { const here = index.settlementAt(selection.id); if (here) return here.id; }
  const landId = selection.kind === "army" ? campaign.realm.armies[selection.id]?.landId : index.provinceOf(selection)?.id;
  if (!landId) return null;
  if (landId === campaign.capital.provinceId) return siteAtCapital(campaign);
  const known = new Set(knownMarkets(campaign).map(({ id }) => id));
  return index.settlementsOf(landId).filter(({ id }) => known.has(id)).toSorted((a, b) => b.population - a.population)[0]?.id ?? null;
}

/** Création d'une route, étape par étape : départ, arrivée, marchandises, puis tout ce qu'elle coûte avant de confirmer. */
export function RouteDraftPanel({ draft }: { draft: RouteDraft }) {
  const { campaign } = useCampaign();
  const { index } = useWorld();
  const { draftRoute } = useGameUi();
  const [problem, setProblem] = useState<string | null>(null);
  const { originId, siteId, picking } = draft;
  const { atlas } = campaign;
  const capital = siteAtCapital(campaign);
  const markets = knownMarkets(campaign);
  const homes = [{ id: capital, name: atlas.sites[capital]!.name }, ...homeTowns(campaign)];

  /** Place une ville au bon bout : l'un des deux est toujours dans l'empire. */
  function choose(id: SettlementId | null) {
    const isOwn = homes.some((home) => home.id === id);
    if (!id || (!isOwn && !markets.some((market) => market.id === id))) return setProblem(text.unknownTown);
    setProblem(null);
    if (picking === "origin") {
      if (isOwn) return draftRoute({ originId: id, siteId: siteId === id ? null : siteId, picking: siteId && siteId !== id ? null : "destination" });
      setProblem(text.needsOwn);
      return draftRoute({ originId: null, siteId: id, picking: "origin" });
    }
    if (id === originId) return setProblem(t.living.refusals.sameTown);
    draftRoute({ originId, siteId: id, picking: originId ? null : "origin" });
  }

  useEffect(() => {
    if (!picking) return;
    return gameEvents.on("map:selected", ({ selection }) => { if (selection) choose(townAt(campaign, index, selection)); });
  });

  const nameOf = (id: SettlementId | null) => (id ? atlas.sites[id]!.name : text.noneYet);
  const options = picking === "origin" ? homes : markets.filter(({ id }) => id !== originId).toSorted((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <PanelHeading title={text.create} subtitle={text.exclusive} />
      <ol className="route-steps">
        {([["origin", originId], ["destination", siteId]] as const).map(([end, id]) => (
          <li key={end} data-current={picking === end}>
            <span>{text.steps[end]}</span>
            <strong>{nameOf(id)}{id && <small><Rich text={id === capital ? trade.plan.ours : ownerName(campaign, id)} plain /></small>}</strong>
            {picking !== end && <button type="button" className="text-button" onClick={() => { setProblem(null); draftRoute({ ...draft, picking: end }); }}>{text.change}</button>}
          </li>
        ))}
      </ol>
      {picking && (
        <section className="tablet-inset">
          <p className="picking"><Icon name="map" size={20} />{picking === "origin" ? text.pickOrigin : text.pickDestination}</p>
          {options.length === 0 ? <p className="note"><Rich text={trade.plan.noTown} /></p> : (
            <Pick label={text.list} value="" options={[["", text.noneYet], ...options.map(({ id, name }) => [id, id === capital ? name : `${name}, ${ownerName(campaign, id)}`] as const)]} onPick={(id) => id && choose(id)} />
          )}
        </section>
      )}
      {problem && <p className="warning" role="status"><Icon name="alert" size={18} />{problem}</p>}
      {originId && siteId && !picking && <Cargo key={`${originId}-${siteId}`} originId={originId === capital ? null : originId} siteId={siteId} />}
      <button type="button" className="text-button" onClick={() => draftRoute(null)}>{text.cancel}</button>
    </>
  );
}

/** Première marchandise proposée : celle qui se vend le mieux là-bas parmi ce que l'empire possède vraiment. */
function firstGood(campaign: Campaign, siteId: SettlementId): GoodId | null {
  const owner = marketOwner(campaign, siteId);
  const worth = (good: GoodId) => {
    const quantity = Math.floor(Math.min(mostOf(campaign, "caravan", good), heldOf(campaign, good) * 0.5));
    return quantity < 1 ? -Infinity : (planRoute(campaign, { siteId, exports: { good, quantity }, imports: null, transport: "caravan", guard: "none", merchantId: null })?.profit ?? -Infinity);
  };
  return GOOD_IDS.filter((good) => !isBanned(campaign, owner, good) && worth(good) > -Infinity).toSorted((a, b) => worth(b) - worth(a))[0] ?? null;
}

function Cargo({ originId, siteId }: { originId: SettlementId | null; siteId: SettlementId }) {
  const { campaign, act } = useCampaign();
  const { select, draftRoute } = useGameUi();
  const local = landOf(campaign.realm, campaign.atlas.sites[siteId]!.provinceId!).mainResource;
  const [best] = useState(() => firstGood(campaign, siteId));
  const [direction, setDirection] = useState<Direction>(best ? "export" : "import");
  const [good, setGood] = useState<GoodId | null>(best);
  const [amount, setAmount] = useState<number | null>(null);
  const [back, setBack] = useState<GoodId>(local === "influence" || local === "gold" ? "food" : local);
  const [backAmount, setBackAmount] = useState<number | null>(null);
  const [transport, setTransport] = useState<TransportId>("caravan");
  const [guard, setGuard] = useState<GuardId>("none");
  const [merchant, setMerchant] = useState("");
  const [mode, setMode] = useState<CaravanMode>("dedicated");
  const [convoy, setConvoy] = useState<readonly string[]>([]);
  const [name, setName] = useState("");
  const owner = marketOwner(campaign, siteId);
  const merchants = merchantOptions(campaign);
  const merchantId = merchants.some(([id]) => id === merchant) ? merchant : "";
  const sells = direction !== "import";
  const buys = direction !== "export";

  // Le volume est celui des caravanes choisies : plus de caravanes, ou de meilleures, portent davantage.
  const free = freeCaravans(campaign, transport);
  const caravanIds = convoy.filter((id) => free.some((caravan) => caravan.id === id));
  const staff = { transport, caravanIds, siteId, originId };
  const chosen = pickCaravans(campaign, staff);
  const capacity = orderCapacity(campaign, staff);
  const loadFor = (id: GoodId | null, wanted: number | null, isOwned: boolean): { load: Load | null; most: number } => {
    if (!id) return { load: null, most: 0 };
    const most = Math.max(0, Math.floor(Math.min(fitting(capacity, id), isOwned ? Math.max(heldOf(campaign, id), 1) : Infinity)));
    return { most, load: most > 0 ? { good: id, quantity: Math.min(most, wanted ?? Math.max(1, Math.round(most * (isOwned ? 0.6 : 0.4)))) } : null };
  };
  const out = loadFor(sells ? good : null, amount, true);
  const home = loadFor(buys ? back : null, backAmount, false);
  const order: RouteOrder = { name: name || null, originId, siteId, exports: out.load, imports: home.load, transport, guard, merchantId: merchantId || null, caravanIds, mode };
  const plan = planRoute(campaign, order);
  const refusal = checkRoute(campaign, order, (id) => isBanned(campaign, owner, id));
  const needs = routeNeeds(campaign, order);
  const held = GOOD_IDS.filter((id) => heldOf(campaign, id) >= 1);
  const optionFor = (id: GoodId, isOwned: boolean) => [id, `${goodName(id)}${isOwned ? `, ${trade.plan.held(amountOf(id, heldOf(campaign, id)))}` : ""}${isBanned(campaign, owner, id) ? ` (${trade.plan.banned})` : ""}`] as const;
  const crossed = plan ? [...new Set(plan.path.flatMap((tile) => { const land = campaign.atlas.provinces[tile]; return land ? (campaign.realm.lands[land]?.ownerId ?? []) : []; }))] : [];
  const others = good ? bestMarkets(campaign, good).filter(({ site }) => site.id !== siteId) : [];

  return (
    <>
      <section className="panel-section">
        <h3>{text.steps.cargo}</h3>
        <div className="stack">
          <div className="direction" role="group" aria-label={text.direction}>
            {DIRECTIONS.map((id) => <button key={id} type="button" aria-pressed={id === direction} title={text.directions[id].text} onClick={() => { setDirection(id); if (id !== "import" && !good) setGood(held[0] ?? null); }}>{text.directions[id].name}</button>)}
          </div>
          <p className="note"><Rich text={text.directions[direction].text} /></p>
          {sells && (held.length === 0 ? <p className="note"><Rich text={text.noGoods} /></p> : <LoadPicker label={trade.plan.good} good={good} quantity={out.load?.quantity ?? 0} most={out.most} options={(good && !held.includes(good) ? [good, ...held] : held).map((id) => optionFor(id, true))} onGood={(id) => { setGood(id); setAmount(null); }} onQuantity={setAmount} />)}
          {buys && <LoadPicker label={trade.plan.back} good={back} quantity={home.load?.quantity ?? 0} most={home.most} options={GOOD_IDS.map((id) => optionFor(id, false))} onGood={(id) => { if (id) setBack(id); setBackAmount(null); }} onQuantity={setBackAmount} />}
          <Pick label={trade.plan.transport} value={transport} options={TRANSPORT_IDS.map((id) => [id, `${t.living.technology.transports[id].name}${canUse(campaign, id) ? "" : ` (${text.locked})`}`] as const)} onPick={(id) => setTransport(id as TransportId)} />
          <fieldset className="convoy-pick">
            <legend>{fleet.pick}</legend>
            {free.map((caravan) => <label key={caravan.id} className="toggle"><input type="checkbox" checked={chosen.some(({ id }) => id === caravan.id)} disabled={chosen.length === 1 && chosen[0]!.id === caravan.id} onChange={(event) => setConvoy(event.target.checked ? [...chosen.map(({ id }) => id), caravan.id] : chosen.filter(({ id }) => id !== caravan.id).map(({ id }) => id))} /><span><Rich text={fleet.use(fleet.name(caravan.ordinal))} plain /></span><small>{fleet.level} {caravan.level}, {Math.round(caravan.condition)}{t.percent}</small></label>)}
            {free.length === 0 && <p className="note">{fleet.fresh(describeAmounts(CARAVAN_PRICE[transport]))}. {fleet.freshNote}</p>}
            {out.load && <p className="note">{fleet.limit(amountOf(out.load.good, fitting(capacity, out.load.good)))} {fleet.limitWhy}</p>}
          </fieldset>
          <h4><Rich text={fleet.mode} plain /></h4>
          <Choices label={fleet.mode} current={mode} options={MODES.map((id) => ({ id, ...fleet.modes[id] }))} onChoose={setMode} />
          <Pick label={trade.plan.guard} value={guard} options={GUARD_IDS.map((id) => [id, trade.guards[id].name] as const)} onPick={(id) => setGuard(id as GuardId)} />
          <Pick label={trade.plan.merchant} value={merchantId} options={merchants} onPick={setMerchant} />
          <label className="pick"><span>{text.name}</span><input type="text" value={name} maxLength={36} placeholder={text.namePlaceholder} onChange={(event) => setName(event.target.value)} /></label>
        </div>
      </section>
      <section className="panel-section">
        <h3>{text.needs}</h3>
        <ul className="needs">
          {needs.map(({ id, isMet, value }) => <li key={id} data-met={isMet}><Icon name={isMet ? "check" : "alert"} size={18} />{grandTexts.routes.needs[id]}{value !== null && ` (${value}${t.percent})`}<span><Rich text={isMet ? text.met : text.unmet} plain /></span></li>)}
        </ul>
      </section>
      <section className="panel-section">
        <h3>{text.steps.review}</h3>
        <Facts
          items={[
            { label: text.countries, value: <KingdomLinks ids={crossed} /> },
            { label: text.capacity, value: text.load(formatNumber(capacity)) },
            ...(plan ? [{ label: text.frequency, value: text.every(cycleDays(plan.days)) }] : []),
            { label: text.tariffs, value: text.percent(tollOf(campaign, owner)) },
          ]}
        />
        {plan && (out.load || home.load) && <RouteEstimate plan={plan} order={order} />}
        {sells && others.length > 0 && good && (
          <details className="disclosure">
            <summary>{trade.plan.best}{t.colon}{goodName(good)}</summary>
            <ul className="best-markets">{others.map(({ site, price }) => <li key={site.id}><button type="button" className="text-button" onClick={() => draftRoute({ originId: originId ?? siteAtCapital(campaign), siteId: site.id, picking: null })}>{site.name}</button> <b><Rich text={formatPrice(price)} plain /></b></li>)}</ul>
          </details>
        )}
      </section>
      <section className="tablet-inset">
        <LawNotice kingdomId={owner} goods={[out.load?.good, home.load?.good]} />
        <h3>{text.costs}</h3>
        <Price cost={openingCost(campaign, order)} />
        <p className="note"><Rich text={text.confirmText} /></p>
        <Order
          label={text.confirm} refusal={refusal && (refusal.reason === "restrictedGood" ? trade.plan.illegal : describeLivingRefusal(refusal))}
          onOrder={() => {
            const next = `route-${campaign.trade.nextId}`;
            act({ kind: "openRoute", order });
            if (!refusal) select({ kind: "route", id: next });
          }}
        />
      </section>
      <p className="note"><Rich text={text.smugglingText} /></p>
    </>
  );
}
