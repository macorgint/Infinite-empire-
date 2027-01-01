"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { Choices, KingdomLink, Order, Pick, Price, Why } from "@/components/realm/parts";
import { GoodSign } from "@/components/trade/GoodGlyph";
import { merchantOptions, transportOptions } from "@/components/trade/common";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { cityById, memsesId } from "@/core/cities";
import { AFFAIRS, POLICY_COST, POLICY_IDS, STANCE_IDS, contractWith, industryOverview, openAffairs, summFields, viewDelegation, viewField, type IndustryOverview, type SummatMarket } from "@/core/summat";
import { GUARD_IDS, knownMarkets, marketOwner, siteAtCapital } from "@/core/trade";
import type { Delegation, GoodId, GuardId, SummatAffair, SummatPolicy, TransportId } from "@/core/types";
import { formatNumber, formatPrice, formatSigned, formatTenth, t } from "@/i18n";
import { kingdomName } from "@/i18n/describeRealm";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { LawBadge } from "./LawBadge";
import { Recipe } from "./WorkPanel";
import { useRefusal } from "./useRefusal";
import { WorkSign } from "./workParts";

const text = t.living.summat;
const { overview: words } = text;

/** Toute l'industrie du Summat : la récolte, les cristaux, les usines, la loi des autres et ce qu'elle rapporte. */
export function SummatSection() {
  const { campaign, plan } = useCampaign();
  const { industry } = campaign;
  const view = industryOverview(campaign, plan.flows.crystals.income);
  const fields = summFields(campaign);
  const affairs = openAffairs(campaign);
  const delegations = industry.delegations.filter(({ until }) => until > campaign.day);
  const isStarted = fields.length > 0 || view.plants.length > 0 || view.summat.held > 0 || view.summ.held > 0;
  return (
    <div className="stack summat-room">
      <p className="lead"><Rich text={text.lore} /></p>
      <Recipe />
      <p className="note"><Rich text={words.intro} /></p>
      {!isStarted && <Start />}
      {affairs.length > 0 && <section><h3>{text.affairsTitle}</h3><ul className="voyages">{affairs.map((affair) => <li key={affair.id}><Affair affair={affair} /></li>)}</ul></section>}
      {isStarted && <Tallies view={view} />}
      <section>
        <h3>{text.delegation.title}</h3>
        {delegations.length === 0 ? <p className="note"><Rich text={text.delegation.none} /></p> : <ul className="voyages">{delegations.map((delegation) => <li key={delegation.id}><Buyer delegation={delegation} /></li>)}</ul>}
      </section>
      {isStarted && <Sites view={view} />}
      <Crystals view={view} />
      <Policies view={view} />
      <Markets markets={view.markets} />
    </div>
  );
}

/** Premier pas : quatre étapes, avec le plan de la carte qui montre où le Summ pousse. */
function Start() {
  const { campaign } = useCampaign();
  const { navigate, setMapMode, setFilter, openCity } = useGameUi();
  return (
    <section className="tablet-inset">
      <h3>{words.start}</h3>
      <ol className="plain-steps">{words.steps.map((step) => <li key={step}><Rich text={step} /></li>)}</ol>
      <div className="army-orders">
        <button type="button" className="action" onClick={() => { navigate("map"); setMapMode("economic"); setFilter("economic", "summ"); }}><Icon name="map" size={20} />{t.atlas.filters.summ.name}</button>
        <button type="button" className="action" onClick={() => openCity(memsesId(campaign))}><Icon name="works" size={20} />{t.living.cities.city.open}</button>
      </div>
    </section>
  );
}

function Tallies({ view }: { view: IndustryOverview }) {
  const { harvest, production, capacity, summ, summat, recent, leak, control, crystals } = view;
  const { plan, campaign } = useCampaign();
  const items: readonly { label: string; good?: GoodId; value: string; note: string }[] = [
    { label: words.production, good: "summ", value: formatTenth(harvest), note: words.weekly }, { label: words.crystalSupply, good: "crystals", value: formatTenth(plan.flows.crystals.income), note: `${words.weekly}, ${formatTenth(crystals.held)} ${text.crystal.held.toLowerCase()}` },
    { label: words.summatOutput, good: "summat", value: formatTenth(production), note: `${words.weekly}, ${words.capacity.toLowerCase()} ${formatTenth(capacity)}` }, { label: words.inventory, good: "summat", value: `${formatTenth(summat.held)} / ${summat.room}`, note: `${text.summ} ${formatTenth(summ.held)} / ${summ.room}` },
    { label: words.exported, value: formatTenth(recent.exported), note: words.sixWeeks }, { label: words.revenue, value: formatNumber(Math.round(recent.exports)), note: words.sixWeeks }, { label: words.domestic, value: formatNumber(Math.round(recent.domestic)), note: words.sixWeeks },
    { label: words.leaked, value: formatTenth(recent.leaked), note: leak.units > 0 ? words.exposure(leak.exposure) : words.sixWeeks }, { label: words.incidents, value: formatNumber(campaign.industry.incidents), note: `${words.control} ${control}${t.percent}` },
  ];
  return <dl className="tallies wide">{items.map(({ label, good, value, note }) => <div key={label}><dt>{label}</dt><dd>{good && <GoodSign id={good} size={24} />}{value}</dd><small><Rich text={note} plain /></small></div>)}</dl>;
}

/** Champs et usines, avec le chemin vers chacun sur la carte. */
function Sites({ view }: { view: IndustryOverview }) {
  const { campaign } = useCampaign();
  const { showOnMap, openCity } = useGameUi();
  const nameOf = (id: string) => cityById(campaign, id)?.name ?? campaign.atlas.sites[id]!.name;
  const fields = summFields(campaign);
  return (
    <div className="split even">
      <section>
        <h3>{words.fields}</h3>
        {fields.length === 0 && <p className="note"><Rich text={words.noFields} /></p>}
        <ul className="ledger">{fields.map((work) => { const field = viewField(campaign, work); return <li key={work.id}><WorkSign category="summ" /><div><strong>{t.living.cities.works[work.type].name}</strong><span>{nameOf(work.cityId)}. {work.level === 0 ? text.statuses.building.name : `${text.field.harvest} ${formatTenth(field.harvest)}, ${text.field.soil.toLowerCase()} ${Math.round(work.soil)}${t.percent}`}.</span></div><button type="button" className="action" onClick={() => showOnMap({ kind: "work", id: work.id })}><Icon name="locate" size={20} />{t.info.showOnMap}</button></li>; })}</ul>
      </section>
      <section>
        <h3>{words.facilities}</h3>
        {view.plants.length === 0 && <p className="note"><Rich text={words.noFacilities} /></p>}
        <ul className="ledger">{view.plants.map(({ work, status, output, scale }) => <li key={work.id}><WorkSign category="summat" /><div><strong>{t.living.cities.works[work.type].name}</strong><span>{nameOf(work.cityId)}. {text.scales[scale].name}. {text.statuses[status].name}. {formatTenth(output)} {text.summat} {words.weekly}.</span></div><button type="button" className="action" onClick={() => (work.tile === null ? openCity(work.cityId) : showOnMap({ kind: "work", id: work.id }))}><Icon name="locate" size={20} />{t.info.showOnMap}</button></li>)}</ul>
      </section>
    </div>
  );
}

/** Où vont les cristaux : aucun usage ne se fait sans être écrit ici. */
function Crystals({ view: { crystals } }: { view: IndustryOverview }) {
  const { act, plan } = useCampaign();
  const { crystal } = text;
  const { held, research, industry, workshops, summat, trade, free, weeksLeft, isShort, wanted } = crystals;
  const steps = (current: number) => [...new Set([0, 5, 10, 20, 40, 80, current])].toSorted((a, b) => a - b).map((amount) => [String(amount), String(amount)] as const);
  return (
    <section className="tablet-inset">
      <h3><Rich text={crystal.title} plain /></h3>
      {isShort && <p className="warning"><Icon name="alert" size={18} />{crystal.short}</p>}
      <div className="split even">
        <dl className="lines">
          <div><dt>{crystal.held}</dt><dd><Rich text={formatTenth(held)} /></dd></div>
          <div><dt>{crystal.income}</dt><dd data-trend="up"><Rich text={formatSigned(plan.flows.crystals.income)} /></dd></div>
          <div><dt>{crystal.workshops}</dt><dd><Rich text={formatTenth(0 - workshops)} /></dd></div>
          <div><dt>{crystal.summat}</dt><dd>{formatTenth(0 - summat)}{wanted > summat ? ` / ${formatTenth(wanted)}` : ""}</dd></div>
          <div><dt>{crystal.trade}</dt><dd><Rich text={formatTenth(0 - trade)} /></dd></div>
          <div className="lines-total"><dt>{crystal.free}</dt><dd><Rich text={formatTenth(free)} /></dd></div>
        </dl>
        <div className="stack">
          <Pick label={crystal.research} value={String(research)} options={steps(research)} onPick={(amount) => act({ kind: "crystalReserve", use: "research", amount: Number(amount) })} />
          <Pick label={crystal.industry} value={String(industry)} options={steps(industry)} onPick={(amount) => act({ kind: "crystalReserve", use: "industry", amount: Number(amount) })} />
          <p className="note">{crystal.reserveNote} {weeksLeft === null ? crystal.steady : crystal.weeks(weeksLeft)}</p>
        </div>
      </div>
    </section>
  );
}

function Policies({ view }: { view: IndustryOverview }) {
  const { campaign, act } = useCampaign();
  const refusal = useRefusal();
  const { industry } = campaign;
  const { policy } = text;
  const [wanted, setWanted] = useState<SummatPolicy>(industry.policy);
  return (
    <section>
      <h3><Rich text={policy.title} plain /></h3>
      <Choices label={policy.title} current={wanted} options={POLICY_IDS.map((id) => ({ id, name: id === industry.policy ? `${text.policies[id].name} (${policy.same.toLowerCase()})` : text.policies[id].name, text: text.policies[id].text }))} onChoose={setWanted} />
      {wanted !== industry.policy && <div className="decree"><Price cost={POLICY_COST} /><Order label={`${policy.change}${t.colon}${text.policies[wanted].name}`} refusal={refusal({ kind: "summatPolicy", policy: wanted })} onOrder={() => act({ kind: "summatPolicy", policy: wanted })} /></div>}
      {industry.policy === "quotas" && <Pick label={policy.quota} value={String(industry.quota)} options={[...new Set([5, 10, 20, 30, 50, 80, industry.quota])].toSorted((a, b) => a - b).map((amount) => [String(amount), String(amount)] as const)} onPick={(amount) => act({ kind: "summatQuota", quota: Number(amount) })} />}
      {view.quota !== null && <p className="note"><Rich text={policy.quotaNote(formatTenth(view.quota))} /></p>}
      <h4><Rich text={policy.networks} plain /></h4>
      <Choices label={policy.networks} current={industry.networks} options={STANCE_IDS.map((id) => ({ id, ...text.stances[id] }))} onChoose={(stance) => act({ kind: "summatStance", stance })} />
      <label className="toggle"><input type="checkbox" checked={industry.domestic} onChange={(event) => act({ kind: "summatDomestic", on: event.target.checked })} /><span><Rich text={policy.domestic} plain /></span><small><Rich text={policy.domesticNote(formatTenth(view.domestic.demand), formatPrice(view.domestic.price))} plain /></small></label>
    </section>
  );
}

/** La loi et la demande de chaque royaume connu : l'une n'annule pas l'autre. */
function Markets({ markets }: { markets: readonly SummatMarket[] }) {
  const { campaign } = useCampaign();
  const { draftRoute } = useGameUi();
  const { markets: say } = text;
  return (
    <section>
      <h3>{say.title}</h3>
      {markets.length === 0 && <p className="note"><Rich text={say.none} /></p>}
      <ul className="market-laws">
        {markets.map(({ kingdomId, law, access, demand, closed }) => {
          const towns = knownMarkets(campaign).filter(({ id }) => marketOwner(campaign, id) === kingdomId);
          const seat = towns.find(({ id }) => id === campaign.realm.kingdoms[kingdomId]?.seatId) ?? towns[0];
          const contracts = contractWith(campaign, kingdomId).length;
          return (
            <li key={kingdomId}>
              <div><KingdomLink id={kingdomId} /><LawBadge law={law} /></div>
              <Meter label={say.demand} value={demand.score} max={100} tone="gold" />
              <p className="note">{closed ? say.closed : text.access[access]}{contracts > 0 && ` ${say.contracts(contracts)}.`}</p>
              <Why label={say.whyDemand} items={demand.factors.map(({ id, points }) => ({ id, label: text.demand[id], points }))} />
              {!closed && access === "open" && seat && <button type="button" className="text-button" onClick={() => draftRoute({ originId: siteAtCapital(campaign), siteId: seat.id, picking: null })}>{say.export}</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Une délégation étrangère : ce qu'elle veut, ce qu'elle paie, et ce que sa loi en dit. */
function Buyer({ delegation }: { delegation: Delegation }) {
  const { campaign, act } = useCampaign();
  const { openTrade } = useGameUi();
  const refusal = useRefusal();
  const [transport, setTransport] = useState<TransportId>("caravan");
  const [guard, setGuard] = useState<GuardId>("escort");
  const [merchant, setMerchant] = useState("");
  const { id, kingdomId, siteId, merchant: name, quantity, price, deliveries, interval, until } = delegation;
  const { delegation: say } = text;
  const { law, access, isLegal, revenue, total, days, risks, detection } = viewDelegation(campaign, delegation);
  const merchants = merchantOptions(campaign);
  const merchantId = merchants.some(([other]) => other === merchant) && merchant !== "" ? merchant : null;
  const official = { kind: "answerDelegation", id, answer: "official", carrier: { transport, guard, merchantId } } as const;
  const closed = refusal(official);
  return (
    <article className="delegation" data-forbidden={!isLegal}>
      <header><div><strong><Rich text={say.from(name, kingdomName(campaign.realm, kingdomId))} plain /></strong><span><Rich text={say.stays(until - campaign.day)} plain /></span></div><LawBadge law={law} /></header>
      <Facts
        items={[
          { label: say.destination, value: campaign.atlas.sites[siteId]!.name },
          { label: say.quantity, value: <span className="yields"><GoodSign id="summat" size={24} />{formatTenth(quantity)}</span> },
          { label: say.price, value: formatPrice(price) },
          { label: say.revenue, value: <>{formatNumber(revenue)}<small>{say.total(formatNumber(total))}</small></> },
          { label: say.duration, value: isLegal ? say.deliveries(deliveries, interval) : say.once },
          { label: say.transport, value: say.journey(days) },
          { label: say.law, value: <>{text.laws[law].name}<small>{text.access[access]}</small></> },
          { label: say.risks, value: risks.length === 0 ? say.noRisk : <>{risks.map((risk) => <span key={risk} className="stacked">{text.risks[risk]}</span>)}{!isLegal && <small><Rich text={say.detection(detection)} plain /></small>}</> },
        ]}
      />
      {isLegal && <div className="carrier">
        <Pick label={say.transport} value={transport} options={transportOptions(campaign)} onPick={(next) => setTransport(next as TransportId)} />
        <Pick label={t.living.trade.plan.guard} value={guard} options={GUARD_IDS.map((next) => [next, t.living.trade.guards[next].name] as const)} onPick={(next) => setGuard(next as GuardId)} />
        <Pick label={t.living.trade.plan.merchant} value={merchantId ?? ""} options={merchants} onPick={setMerchant} />
      </div>}
      <footer className="army-orders">
        <Order label={say.official} refusal={closed} onOrder={() => act(official)} />
        {!isLegal && <ConfirmButton label={say.covert} warning={`${text.laws[law].text} ${say.covertNote}`} confirm={say.covert} keep={t.living.trade.routes.keep} onConfirm={() => { act({ kind: "answerDelegation", id, answer: "covert" }); openTrade("covert"); }} />}
        <button type="button" className="text-button" onClick={() => act({ kind: "answerDelegation", id, answer: "refuse" })}>{say.refuse}</button>
      </footer>
    </article>
  );
}

function Affair({ affair }: { affair: SummatAffair }) {
  const { campaign, act } = useCampaign();
  const refusal = useRefusal();
  const { id, kind, kingdomId, until } = affair;
  const say = text.affairs[kind];
  return (
    <article className="delegation">
      <header><div><strong>{say.title}</strong><span>{text.affairUntil(until - campaign.day)}. {text.silence}</span></div></header>
      <p><Rich text={say.text(kingdomId ? kingdomName(campaign.realm, kingdomId) : "")} /></p>
      <ul className="answers">
        {AFFAIRS[kind].map(({ id: choice, cost }) => { const option = (say.choices as Record<string, { name: string; text: string }>)[choice]!; return <li key={choice}><strong><Rich text={option.name} plain /></strong><span><Rich text={option.text} plain /></span>{Object.keys(cost).length > 0 && <Price cost={cost} />}<Order label={option.name} refusal={refusal({ kind: "answerAffair", id, choice })} onOrder={() => act({ kind: "answerAffair", id, choice })} /></li>; })}
      </ul>
    </article>
  );
}
