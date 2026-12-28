"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { KingdomLink, KingdomLinks, Order, Pick, Price, Why } from "@/components/realm/parts";
import { GoodTag } from "@/components/trade/GoodGlyph";
import { amountOf, merchantOptions, transportOptions } from "@/components/trade/common";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { CARE_IDS, answersFor, bandFor, bannedGoods, blackMarkets, checkOperation, openIncidents, planOperation, viewAnswer, type CovertOrder } from "@/core/covert";
import { hasMet } from "@/core/exploration";
import { foreignKingdoms } from "@/core/realm";
import { CATALOGUE } from "@/core/trade";
import type { CovertCare, CovertOffer, CovertOperation, CovertRoute, Incident, TransportId } from "@/core/types";
import { formatNumber, formatPrice, formatSigned, t } from "@/i18n";
import { describeLivingRefusal } from "@/i18n/describeLiving";
import { kingdomName } from "@/i18n/describeRealm";
import { goodName } from "@/i18n/goodNames";
import { useCampaign } from "@/state/CampaignProvider";

const sentenceOf = (parts: readonly string[]) => { const list = parts.join(", "); return `${list.charAt(0).toUpperCase()}${list.slice(1)}.`; };
const text = t.living.covert;
const { summat } = t.living;
const ROUTES: readonly CovertRoute[] = ["direct", "detour"];

const Band = ({ risk }: { risk: number }) => <span className="risk-badge" data-risk={bandFor(risk)}>{text.bands[bandFor(risk)]} ({risk}%)</span>;

/** Le marché noir : une table de nuit, à l'écart du parchemin des affaires légales. */
export function CovertSection() {
  const { campaign } = useCampaign();
  const { covert, day, atlas, trade } = campaign;
  const { offers, operations, incidents, suspicion } = covert;
  const waiting = openIncidents(campaign);
  const past = incidents.filter(({ answerBy }) => answerBy === null).toReversed();
  const places = blackMarkets(campaign);
  const watched = Object.entries(suspicion).filter(([, value]) => value > 0).toSorted((a, b) => b[1] - a[1]);
  const met = foreignKingdoms(campaign.realm).filter(({ id }) => hasMet(campaign, id));
  const sanctions = trade.sanctions.filter(({ until }) => until > day);
  return (
    <div className="shadow-room stack">
      <p className="shadow-intro"><Icon name="covert" size={30} /><span>{text.intro}</span></p>
      {waiting.length > 0 && <section><h3>{text.incidents}</h3><ul className="voyages">{waiting.map((incident) => <li key={incident.id}><Affair incident={incident} /></li>)}</ul></section>}
      <section>
        <h3>{text.offers}</h3>
        {offers.length === 0 && <p className="note"><Rich text={text.noOffers} /></p>}
        <ul className="voyages">{offers.map((offer) => <li key={offer.id}><Whisper offer={offer} /></li>)}</ul>
      </section>
      <section>
        <div className="inset-title"><h3>{text.operations}</h3><span className="note">{text.record(covert.done, formatSigned(covert.profit))}</span></div>
        {operations.length === 0 && <p className="note"><Rich text={text.noOperations} /></p>}
        <ul className="voyages">{operations.map((operation) => <li key={operation.id}><Convoy operation={operation} /></li>)}</ul>
      </section>
      <div className="split even">
        <section>
          <h3>{text.places_title}</h3>
          {places.length === 0 && <p className="note"><Rich text={text.noPlaces} /></p>}
          <ul className="shadow-list">{places.map(({ site, kingdomId, causes }) => <li key={site.id}><strong><Rich text={site.name} plain /></strong><span>{text.under(kingdomName(campaign.realm, kingdomId))}. {sentenceOf(causes.map((cause) => text.places[cause]))}</span></li>)}</ul>
        </section>
        <section>
          <h3>{text.suspicion}</h3>
          {watched.length === 0 && <p className="note"><Rich text={text.noSuspicion} /></p>}
          <div className="stack">{watched.map(([id, value]) => <Meter key={id} label={kingdomName(campaign.realm, id)} value={value} max={100} tone="carnelian" />)}</div>
        </section>
        <section>
          <h3>{text.consequences}</h3>
          {sanctions.length === 0 && <p className="note"><Rich text={text.noConsequences} /></p>}
          <ul className="shadow-list">{sanctions.map(({ id, kingdomId, kind, until }) => <li key={id}><KingdomLink id={kingdomId} /><span>{t.living.trade.sanctions[kind]}, {t.living.trade.partners.until(until - day)}</span></li>)}</ul>
        </section>
        <section>
          <h3>{text.past}</h3>
          {past.length === 0 && <p className="note"><Rich text={text.noPast} /></p>}
          <ul className="shadow-list">{past.map(({ id, kingdomId, good, quantity, siteId, outcome, answer, severity }) => <li key={id}><strong>{kingdomName(campaign.realm, kingdomId)}. {text.severities[severity]}</strong><span>{text.seized(amountOf(good, quantity), goodName(good), atlas.sites[siteId]!.name)}. {outcome && text.outcomes[outcome]}{answer && answer !== "silence" ? `, ${text.answers[answer].name.toLowerCase()}` : ""}.</span></li>)}</ul>
        </section>
      </div>
      <details className="disclosure">
        <summary>{text.contraband}</summary>
        <ul className="shadow-list">{met.map(({ id }) => <li key={id}><KingdomLink id={id} /><span><Rich text={bannedGoods(campaign, id).map(({ good, cause }) => `${goodName(good)} (${text.bans[cause]})`).slice(0, 8).join(", ")} plain /></span></li>)}</ul>
      </details>
    </div>
  );
}

function Whisper({ offer }: { offer: CovertOffer }) {
  const { campaign, act } = useCampaign();
  const [isOpen, setOpen] = useState(false);
  const [agent, setAgent] = useState("");
  const [transport, setTransport] = useState<TransportId>("caravan");
  const [route, setRoute] = useState<CovertRoute>("direct");
  const [care, setCare] = useState<CovertCare>("careful");
  const { side, good, quantity, price, siteId, kingdomId, until } = offer;
  const agents = merchantOptions(campaign, text.stranger);
  const agentId = agents.some(([id]) => id === agent) && agent !== "" ? agent : null;
  const order: CovertOrder = { offerId: offer.id, agentId, transport, route, care };
  const plan = planOperation(campaign, order);
  const refusal = checkOperation(campaign, order, plan);
  const stored = plan ? plan.exposed - plan.goodsCost : 0;
  return (
    <article className="whisper">
      <div className="voyage-head">
        <div><strong>{text[side]}{t.colon}{campaign.atlas.sites[siteId]!.name}</strong><span><Rich text={text.legalNote(kingdomName(campaign.realm, kingdomId))} plain /></span></div>
        <GoodTag id={good}><b><Rich text={amountOf(good, quantity)} plain /></b></GoodTag>
        <span><Rich text={text.pays(formatPrice(price), formatPrice(CATALOGUE[good].value))} plain /></span>
        {plan && <Band risk={plan.detection.total} />}
        {plan && <strong className="whisper-profit" data-trend={plan.profit < 0 ? "down" : "up"}>{formatSigned(plan.profit)}</strong>}
        <span className="note"><Rich text={text.until(until - campaign.day)} plain /></span>
        <button type="button" className="text-button" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>{isOpen ? text.hide : text.prepare}</button>
      </div>
      {isOpen && plan && (
        <div className="split">
          <div className="stack">
            <Pick label={text.agent} value={agentId ?? ""} options={agents} onPick={setAgent} />
            <Pick label={text.transport} value={transport} options={transportOptions(campaign)} onPick={(id) => setTransport(id as TransportId)} />
            <Pick label={text.route} value={route} options={ROUTES.map((id) => [id, text.routes[id].name] as const)} onPick={(id) => setRoute(id as CovertRoute)} />
            <p className="note"><Rich text={text.routes[route].text} /></p>
            <Pick label={text.care} value={care} options={CARE_IDS.map((id) => [id, text.cares[id].name] as const)} onPick={(id) => setCare(id as CovertCare)} />
            <p className="note"><Rich text={text.cares[care].text} /></p>
          </div>
          <div className="stack">
            <Facts items={[{ label: text.duration, value: text.each(plan.days) }, { label: text.risk, value: <Band risk={plan.detection.total} /> }, { label: text.exposed, value: formatNumber(plan.exposed) }]} />
            <Why label={text.whyRisk} items={plan.detection.factors.map(({ id, points }) => ({ id, label: text.factors[id], points }))} />
            <dl className="lines">
              {([[text.revenue, plan.revenue], [text.bought, -plan.goodsCost], [text.storeValue, -stored], [text.travel, -plan.travel], [text.caution, -plan.caution], [text.share, -plan.share]] as const).filter(([, amount]) => amount !== 0).map(([label, amount]) => <div key={label}><dt>{label}</dt><dd data-trend={amount < 0 ? "down" : "up"}>{formatSigned(amount)}</dd></div>)}
              <div className="lines-total"><dt>{text.profit}</dt><dd data-trend={plan.profit < 0 ? "down" : "up"}>{formatSigned(plan.profit)}</dd></div>
            </dl>
            {plan.fromStore > 0 && <p className="note"><Rich text={text.inStore(amountOf(good, plan.fromStore))} /></p>}
            <p className="note"><Rich text={text.riskNote} /></p>
            {refusal ? <Order label={text.launch} refusal={describeLivingRefusal(refusal)} onOrder={() => act({ kind: "smuggle", order })} /> : <ConfirmButton label={text.launch} warning={text.launchWarning(text.bands[plan.detection.band])} confirm={text.launchConfirm} keep={text.keep} onConfirm={() => act({ kind: "smuggle", order })} />}
          </div>
        </div>
      )}
    </article>
  );
}

function Convoy({ operation }: { operation: CovertOperation }) {
  const { campaign, act } = useCampaign();
  const { id, siteId, good, quantity, agentId, stage, start, arrives, risk, proceeds } = operation;
  const agent = agentId ? campaign.dynasty.characters[agentId] : undefined;
  return (
    <article className="whisper">
      <div className="voyage-head">
        <div><strong><Rich text={campaign.atlas.sites[siteId]!.name} plain /></strong><span><Rich text={proceeds === -1 ? text.recalled : stage === "outbound" ? text.reaches(arrives - campaign.day) : text.returns(arrives - campaign.day)} plain /></span></div>
        <GoodTag id={good}><b><Rich text={amountOf(good, quantity)} plain /></b></GoodTag>
        {agent ? <PersonButton person={agent} /> : <span>{text.stranger}</span>}
        {stage === "outbound" && <Band risk={risk} />}
        {stage === "outbound" && <button type="button" className="text-button" onClick={() => act({ kind: "recallRun", id })}>{text.recall}</button>}
      </div>
      <Meter label={campaign.atlas.sites[siteId]!.name} value={campaign.day - start} max={arrives - start} display={null} tone="gold" />
    </article>
  );
}

function Affair({ incident }: { incident: Incident }) {
  const { campaign, act } = useCampaign();
  const { id, kingdomId, siteId, good, quantity, agentId, severity, reaction, fine, told, answerBy, origin, claim, evidence } = incident;
  const agent = agentId ? campaign.dynasty.characters[agentId] : undefined;
  return (
    <article className="whisper affair" data-severity={severity}>
      <div className="voyage-head">
        <div><strong>{text.severities[severity]}</strong><KingdomLink id={kingdomId} /></div>
        <div><strong>{text.reactions[reaction].name}</strong><span>{text.reactions[reaction].text}</span></div>
      </div>
      <p>{text.seized(amountOf(good, quantity), goodName(good), campaign.atlas.sites[siteId]!.name)}. {answerBy !== null && text.answerIn(answerBy - campaign.day)}</p>
      <Facts items={[{ label: text.fine, value: formatNumber(fine) }, ...(told.length > 0 ? [{ label: text.told, value: <KingdomLinks ids={told} /> }] : []), ...(agent && campaign.covert.detained[agent.id] !== undefined ? [{ label: text.held, value: agent.name }] : [])]} />
      {claim && <div className="accusation"><strong><Rich text={summat.accusation.title} plain /></strong><span>{summat.accusation.claim(summat.origins[claim])} {evidence !== undefined && `${summat.accusation.evidence(Math.round(evidence))}.`}</span>{origin && <em><Rich text={summat.accusation.truth(summat.origins[origin])} plain /></em>}</div>}
      <ul className="answers">
        {answersFor(incident).map((answer) => {
          const view = viewAnswer(campaign, incident, answer);
          return (
            <li key={answer}>
              <strong>{text.answers[answer].name}</strong>
              <span>{text.answers[answer].text}</span>
              {Object.keys(view.cost).length > 0 && <Price cost={view.cost} />}
              {view.factors.length > 0 && <Why label={`${text.chance(view.chance)}. ${text.whyChance}`} items={view.factors.map(({ id: factor, points }) => ({ id: factor, label: text.proofs[factor], points }))} />}
              <Order label={text.answers[answer].name} refusal={view.refusal && text.answerRefusals[view.refusal]} onOrder={() => act({ kind: "answerIncident", id, answer })} />
            </li>
          );
        })}
      </ul>
    </article>
  );
}
