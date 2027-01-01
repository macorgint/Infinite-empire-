"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { Choices, KingdomLink, Order, Pick, Price, Reasons } from "@/components/realm/parts";
import { Facts } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import { bannedGoods } from "@/core/covert";
import { dutyOf } from "@/core/empire/duties";
import { hasMet } from "@/core/exploration";
import { foreignKingdoms, treatyBetween } from "@/core/realm";
import {
  CUSTOMS, accessTo, availableMerchants, checkLeverage, checkPost, commercialReputation, customsIncome, dependenceOf, envoyAt, knownMarkets, knownMerchants, leverageGain, maxPosts, postCost, privateTrade, sanctionsOf, standingFor, tollOf, type MerchantCard,
} from "@/core/trade";
import type { CustomsPolicy, Kingdom } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeLivingRefusal } from "@/i18n/describeLiving";
import { kingdomName } from "@/i18n/describeRealm";
import { goodName } from "@/i18n/goodNames";
import { useCampaign } from "@/state/CampaignProvider";
import { ownerName } from "./common";

const text = t.living.trade;
const { partners: words } = text;

export function PartnersSection() {
  const { campaign, act } = useCampaign();
  const kingdoms = foreignKingdoms(campaign.realm).filter(({ id }) => hasMet(campaign, id)).toSorted((a, b) => (campaign.trade.flows[b.id] ?? 0) - (campaign.trade.flows[a.id] ?? 0));
  const known = knownMerchants(campaign);
  const shown = known.length > 0 ? known.slice(0, 8) : availableMerchants(campaign).slice(0, 4);
  const reputation = commercialReputation(campaign);
  return (
    <div className="stack">
      <section className="tablet-inset">
        <h3>{text.reputation}</h3>
        <p className="note"><Rich text={text.reputationHelp} /></p>
        <Meter label={text.standings[standingFor(reputation)]} value={reputation} max={100} display={`${reputation}/100`} tone={reputation < 40 ? "carnelian" : "gold"} />
        <Reasons items={campaign.trade.marks.map(({ cause, amount }) => ({ id: cause, label: text.causes[cause], points: amount }))} />
      </section>
      <section>
        <h3>{words.kingdoms}</h3>
        {kingdoms.length === 0 && <p className="note"><Rich text={words.none} /></p>}
        <ul className="finds">{kingdoms.map((kingdom) => <li key={kingdom.id} className="find"><Partner kingdom={kingdom} /></li>)}</ul>
      </section>
      <section className="tablet-inset">
        <h3>{words.merchants}</h3>
        <p className="note">{words.merchantsNote} {known.length === 0 && words.noMerchants}</p>
        <ul className="finds">{shown.map((card) => <li key={card.person.id} className="find"><Merchant card={card} /></li>)}</ul>
      </section>
      <Posts />
      <section className="tablet-inset">
        <h3>{words.tax}</h3>
        <p className="note"><Rich text={words.taxNote(formatNumber(privateTrade(campaign)), formatNumber(customsIncome(campaign)))} /></p>
        <Choices label={words.tax} current={campaign.trade.customs} onChoose={(policy) => act({ kind: "customs", policy })} options={(Object.keys(CUSTOMS) as CustomsPolicy[]).map((id) => ({ id, ...text.customs[id] }))} />
      </section>
    </div>
  );
}

function Partner({ kingdom: { id } }: { kingdom: Kingdom }) {
  const { campaign, act } = useCampaign();
  const { realm, trade, day } = campaign;
  const access = accessTo(campaign, id);
  const depends = dependenceOf(campaign, id);
  const bans = access === "closed" ? [] : bannedGoods(campaign, id);
  const envoy = envoyAt(campaign, id);
  const leverage = checkLeverage(campaign, id);
  const isOurs = trade.embargoes.includes(id);
  return (
    <>
      <strong><KingdomLink id={id} /></strong>
      <p className="access" data-access={access}><b>{text.access[access].name}</b> {text.access[access].text}</p>
      <Facts items={[
        { label: words.duty, value: `${tollOf(campaign, id)}${t.percent}` }, { label: words.trade, value: formatNumber(trade.flows[id] ?? 0) },
        { label: words.treaty, value: treatyBetween(realm, realm.playerId, id, "trade") ? t.living.trade.contracts.statuses.active : words.noTreaty },
      ]} />
      <Meter label={words.dependence} value={depends} max={100} display={`${depends}${t.percent}`} />
      {envoy && <p className="effect"><Rich text={words.merchant(envoy.person.name, envoy.trips)} /></p>}
      {sanctionsOf(campaign, id).map((sanction) => <p key={sanction.id} className="warning">{text.sanctions[sanction.kind]}, {words.until(sanction.until - day)}</p>)}
      <details className="disclosure"><summary>{words.bans} ({bans.length})</summary>{bans.length === 0 ? <p className="note"><Rich text={words.noBans} /></p> : <dl className="lines">{bans.map(({ good, cause }) => <div key={good}><dt>{goodName(good)}</dt><dd><Rich text={t.living.covert.bans[cause]} /></dd></div>)}</dl>}</details>
      {leverage === null && <><p className="note"><Rich text={words.leverageNote} /></p><Order label={words.leverage(formatNumber(leverageGain(campaign, id)))} refusal={null} onOrder={() => act({ kind: "leverage", id })} /></>}
      {isOurs ? <button type="button" className="text-button" onClick={() => act({ kind: "embargo", id })}>{words.lift}</button> : <ConfirmButton label={words.embargo} warning={words.embargoWarning} confirm={words.embargoConfirm} keep={words.keep} onConfirm={() => act({ kind: "embargo", id })} />}
    </>
  );
}

function Merchant({ card: { person, skill, house, wealth, loyalty, reputation, ties, aim } }: { card: MerchantCard }) {
  const { campaign } = useCampaign();
  const isBusy = dutyOf(campaign, person.id) !== null;
  return (
    <>
      <PersonButton person={person}><small><Rich text={house ? words.house(house.name) : ""} plain /></small></PersonButton>
      <Facts items={[{ label: words.skill, value: `${skill}/10` }, { label: words.wealth, value: formatNumber(wealth) }, { label: words.loyalty, value: `${loyalty}${t.percent}` }, { label: words.fame, value: `${reputation}/100` }]} />
      <small>{text.aims[aim]}{isBusy ? "" : `. ${words.free}`}</small>
      {ties.length > 0 && <small>{words.ties} {ties.slice(0, 3).map(({ kingdomId, trips }) => `${kingdomName(campaign.realm, kingdomId)} (${trips})`).join(", ")}</small>}
    </>
  );
}

function Posts() {
  const { campaign, act } = useCampaign();
  const { posts } = campaign.trade;
  const [wanted, setTown] = useState<string | null>(null);
  const towns = knownMarkets(campaign).filter(({ id }) => !posts.some(({ siteId }) => siteId === id));
  const town = towns.find(({ id }) => id === wanted) ?? towns[0];
  const refusal = town && checkPost(campaign, town.id);
  return (
    <section className="tablet-inset">
      <div className="inset-title"><h3>{words.posts}</h3><span className="note"><Rich text={words.postSlots(posts.length, maxPosts(campaign))} plain /></span></div>
      <p className="note"><Rich text={words.postsNote} /></p>
      <ul className="ledger">
        {posts.map(({ siteId }) => <li key={siteId}><div><strong><Rich text={campaign.atlas.sites[siteId]!.name} plain /></strong><span><Rich text={ownerName(campaign, siteId)} plain /></span></div><ConfirmButton label={words.closePost} warning={words.closePostWarning} confirm={words.closePost} keep={words.keep} onConfirm={() => act({ kind: "closePost", id: siteId })} /></li>)}
      </ul>
      {town && (
        <div className="stack">
          <Pick label={words.postTown} value={town.id} options={towns.map(({ id, name }) => [id, `${name}, ${ownerName(campaign, id)}`] as const)} onPick={setTown} />
          <Price cost={postCost(campaign)} />
          <Order label={words.openPost} refusal={refusal ? describeLivingRefusal(refusal) : null} onOrder={() => act({ kind: "openPost", id: town.id })} />
        </div>
      )}
    </section>
  );
}
