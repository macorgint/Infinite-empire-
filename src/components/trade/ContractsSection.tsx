"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { Choices, KingdomLink, Order, Pick, Reasons } from "@/components/realm/parts";
import { Facts } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import { isBanned } from "@/core/covert";
import { hasMet } from "@/core/exploration";
import { foreignKingdoms } from "@/core/realm";
import { GOOD_IDS, GUARD_IDS, accessTo, activeAgreements, heldOf, judgeProposal, knownMarkets, marketOwner, mostOf, priceAt, proposedTerms } from "@/core/trade";
import type { ContractOffer, ContractSide, ContractTerms, GoodId, GuardId, TransportId } from "@/core/types";
import { formatNumber, formatPrice, formatSigned, t } from "@/i18n";
import { describeLivingRefusal } from "@/i18n/describeLiving";
import { kingdomName } from "@/i18n/describeRealm";
import { goodName } from "@/i18n/goodNames";
import { useCampaign } from "@/state/CampaignProvider";
import { executeLiving, type LivingAct } from "@/state/livingActs";
import { GoodTag } from "./GoodGlyph";
import { amountOf, merchantOptions, transportOptions } from "./common";
import { inText } from "@/i18n/inText";

const text = t.living.trade;
const { contracts: words } = text;

interface CarrierChoice { transport: TransportId; guard: GuardId; merchantId: string | null }
const PLAIN: CarrierChoice = { transport: "caravan", guard: "none", merchantId: null };

function CarrierPicker({ value, onChange }: { value: CarrierChoice; onChange: (value: CarrierChoice) => void }) {
  const { campaign } = useCampaign();
  return (
    <div className="carrier">
      <Pick label={text.plan.transport} value={value.transport} options={transportOptions(campaign)} onPick={(transport) => onChange({ ...value, transport: transport as TransportId })} />
      <Pick label={text.plan.guard} value={value.guard} options={GUARD_IDS.map((id) => [id, text.guards[id].name] as const)} onPick={(guard) => onChange({ ...value, guard: guard as GuardId })} />
      <Pick label={text.plan.merchant} value={value.merchantId ?? ""} options={merchantOptions(campaign)} onPick={(id) => onChange({ ...value, merchantId: id || null })} />
    </div>
  );
}

/** Raison d'un refus, demandée à la règle elle-même : l'écran ne la devine jamais. */
const useRefusal = () => {
  const { campaign } = useCampaign();
  return (act: LivingAct): string | null => {
    const result = executeLiving(campaign, act);
    return result.ok ? null : describeLivingRefusal(result.refusal);
  };
};

export function ContractsSection() {
  const { campaign } = useCampaign();
  const { offers, agreements } = campaign.trade;
  const active = activeAgreements(campaign);
  const past = agreements.filter(({ status }) => status !== "active").toReversed();
  return (
    <div className="stack">
      <section className="tablet-inset">
        <h3>{words.active}</h3>
        <p className="note"><Rich text={active.length === 0 ? words.noActive : words.help} /></p>
        <ul className="voyages">
          {active.map((agreement) => (
            <li key={agreement.id} className="voyage">
              <div className="voyage-head"><strong><KingdomLink id={agreement.kingdomId} /></strong><GoodTag id={agreement.good} /><span className="note"><Rich text={agreement.isServed ? words.served : words.due(agreement.due - campaign.day)} plain /></span></div>
              <Meter label={words.done(agreement.delivered, agreement.deliveries)} value={agreement.delivered} max={agreement.deliveries} display={agreement.missed > 0 ? words.missed(agreement.missed) : ""} />
              <Terms terms={agreement} />
            </li>
          ))}
        </ul>
      </section>
      <section className="tablet-inset">
        <h3>{words.offers}</h3>
        {offers.length === 0 && <p className="note"><Rich text={words.none} /></p>}
        <ul className="voyages">{offers.map((offer) => <li key={offer.id}><Offer offer={offer} /></li>)}</ul>
      </section>
      <Proposal />
      {past.length > 0 && (
        <section className="tablet-inset">
          <h3>{words.past}</h3>
          <dl className="lines">{past.map((agreement) => <div key={agreement.id}><dt>{kingdomName(campaign.realm, agreement.kingdomId)}, {inText(goodName(agreement.good))}</dt><dd data-trend={agreement.status === "done" ? "up" : "down"}>{words.statuses[agreement.status]}, {agreement.delivered}/{agreement.deliveries}</dd></div>)}</dl>
        </section>
      )}
    </div>
  );
}

function Terms({ terms }: { terms: ContractTerms }) {
  const { campaign } = useCampaign();
  const { side, good, quantity, price, interval, deliveries, siteId, conditions } = terms;
  const today = priceAt(campaign, siteId, good, side).price;
  return (
    <>
      <Facts items={[
        { label: words[side], value: <>{amountOf(good, quantity)} {inText(goodName(good))}<small><Rich text={campaign.atlas.sites[siteId]!.name} plain /></small></> },
        { label: words.price, value: <>{formatPrice(price)}<small>{words.compared(formatSigned(Math.round((price / today - 1) * 100)))}</small></> },
        { label: words.interval, value: text.days(interval) },
        { label: words.total, value: deliveries },
        { label: words.worth, value: formatNumber(price * quantity * deliveries) },
      ]} />
      {conditions.length > 0 && <ul className="plain-list">{conditions.map((id) => <li key={id}><b>{text.conditions[id].name}.</b> {text.conditions[id].text}</li>)}</ul>}
    </>
  );
}

function Offer({ offer }: { offer: ContractOffer }) {
  const { campaign, act } = useCampaign();
  const refusalOf = useRefusal();
  const [carrier, setCarrier] = useState<CarrierChoice>({ ...PLAIN, merchantId: offer.merchantId });
  const merchant = offer.merchantId ? campaign.dynasty.characters[offer.merchantId] : undefined;
  const order: LivingAct = { kind: "acceptOffer", id: offer.id, carrier };
  return (
    <article className="voyage">
      <div className="voyage-head"><strong><KingdomLink id={offer.kingdomId} /></strong><GoodTag id={offer.good} /><span className="note"><Rich text={words.until(offer.until - campaign.day)} plain /></span></div>
      {merchant && <PersonButton person={merchant}><small><Rich text={words.foundBy(merchant.name)} plain /></small></PersonButton>}
      <Terms terms={offer} />
      <details className="disclosure"><summary>{words.caravan}</summary><CarrierPicker value={carrier} onChange={setCarrier} /></details>
      <div className="army-orders">
        <Order label={words.accept} fullLabel={`${words.accept}${t.colon}${goodName(offer.good)}`} refusal={refusalOf(order)} onOrder={() => act(order)} />
        <button type="button" className="text-button" onClick={() => act({ kind: "declineOffer", id: offer.id })}>{words.decline}</button>
      </div>
    </article>
  );
}

const PREMIUMS = ["-20", "-10", "0", "10", "20"];

function Proposal() {
  const { campaign, act } = useCampaign();
  const refusalOf = useRefusal();
  const [side, setSide] = useState<ContractSide>("sell");
  const [wantedKingdom, setKingdom] = useState<string | null>(null);
  const [wantedGood, setGood] = useState<GoodId | null>(null);
  const [premium, setPremium] = useState("0");
  const [carrier, setCarrier] = useState(PLAIN);
  const partners = foreignKingdoms(campaign.realm).filter(({ id }) => hasMet(campaign, id) && accessTo(campaign, id) !== "closed" && knownMarkets(campaign).some((site) => marketOwner(campaign, site.id) === id));
  const partner = partners.find(({ id }) => id === wantedKingdom) ?? partners[0];
  if (!partner) return null;
  const site = knownMarkets(campaign).find(({ id }) => id === partner.seatId) ?? knownMarkets(campaign).find(({ id }) => marketOwner(campaign, id) === partner.id)!;
  const goods = GOOD_IDS.filter((good) => !isBanned(campaign, partner.id, good) && (side === "buy" || heldOf(campaign, good) >= 1));
  const good = goods.find((id) => id === wantedGood) ?? goods[0];
  if (!good) return null;
  const quantity = Math.max(1, Math.round(mostOf(campaign, carrier.transport, good) * 0.5));
  const proposal = { kingdomId: partner.id, siteId: site.id, side, good, quantity, premium: Number(premium) };
  const verdict = judgeProposal(campaign, proposal);
  const terms = proposedTerms(campaign, proposal);
  const order: LivingAct = { kind: "proposeContract", proposal, carrier };
  return (
    <section className="tablet-inset">
      <h3>{words.propose}</h3>
      <div className="split">
        <div className="stack">
          <Choices label={words.side} current={side} onChoose={setSide} options={(["sell", "buy"] as const).map((id) => ({ id, name: words[id], text: kingdomName(campaign.realm, partner.id) }))} />
          <Pick label={words.kingdom} value={partner.id} options={partners.map(({ id }) => [id, kingdomName(campaign.realm, id)] as const)} onPick={setKingdom} />
          <Pick label={text.goods.choose} value={good} options={goods.map((id) => [id, goodName(id)] as const)} onPick={(id) => setGood(id as GoodId)} />
          <Pick label={words.premium} value={premium} options={PREMIUMS.map((id) => [id, (side === "sell" ? words.premiums : words.premiumsBuy)[id]!] as const)} onPick={setPremium} />
          <CarrierPicker value={carrier} onChange={setCarrier} />
        </div>
        <div className="stack">
          {terms && <Terms terms={terms} />}
          <p className={verdict.total >= 0 ? "effect" : "risk"}>{words.verdict(verdict.total >= 0)}</p>
          <h4>{words.whyVerdict}</h4>
          <Reasons items={verdict.factors.map(({ id, points }) => ({ id, label: text.terms[id], points }))} />
          <Order label={words.send} refusal={refusalOf(order)} onOrder={() => act(order)} />
        </div>
      </div>
    </section>
  );
}
