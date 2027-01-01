"use client";

import { Rich } from "@/components/text/Rich";
import { t } from "@/i18n";
import { useState } from "react";
import { LawBadge } from "@/components/civic/LawBadge";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { KingdomLink, Order, Pick, Why } from "@/components/realm/parts";
import { useRealm } from "@/components/realm/useRealm";
import { Facts } from "@/components/ui/Facts";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { weekOf } from "@/core/calendar";
import { hasMet } from "@/core/exploration";
import { foreignKingdoms } from "@/core/realm";
import { ACCORD_KINDS, BAN_WEEKS, DEPENDENT_FROM, accordWith, concessionChance, dependants, dependencyOf, paymentOf, previewBan, viewAccord, type ConcessionId } from "@/core/statecraft";
import { lawOf } from "@/core/summat";
import type { AccordKind, KingdomId } from "@/core/types";
import { formatNumber, formatSigned, formatTenth } from "@/i18n";
import { cityTexts } from "@/i18n/cityTexts";
import { describeSeason } from "@/i18n/describeDynasty";
import { kingdomName } from "@/i18n/describeRealm";
import { statecraftTexts } from "@/i18n/statecraftTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useStrategyRefusal } from "@/state/useStrategy";

const { accord: text, dependency, bans, accords, concession, concessions } = statecraftTexts;
const WISHES: readonly ConcessionId[] = ["softenLaw", "leaveBloc", "payment"];

/** Le Summat comme affaire d'État : accords, dépendances et fermeture des entrepôts. */
export function SummatDiplomacy() {
  const { campaign, realm } = useRealm();
  const { openKingdom } = useGameUi();
  const leaning = dependants(campaign).filter(({ id }) => hasMet(campaign, id)).toSorted((a, b) => b.dependency.score - a.dependency.score).slice(0, 8);
  const running = campaign.statecraft.accords.filter(({ until }) => until > campaign.day);
  const courts = foreignKingdoms(realm).filter(({ id }) => hasMet(campaign, id)).map(({ id }) => id);
  const [chosen, setChosen] = useState<KingdomId | null>(null);
  const court = courts.find((id) => id === chosen) ?? leaning[0]?.id ?? courts[0];
  return (
    <div className="stack">
      <p className="note"><Rich text={text.intro} /></p>
      {running.length > 0 && <section><h3>{text.active}</h3><ul className="blocs">{running.map(({ id, kingdomId }) => <li key={id}><AccordCard id={kingdomId} /></li>)}</ul></section>}
      <div className="split">
        <section>
          <h3><Rich text={dependency.top} plain /></h3>
          <p className="note">{dependency.note} {dependency.needed(DEPENDENT_FROM)}.</p>
          {leaning.length === 0 ? <p className="note"><Rich text={dependency.nobody} /></p> : (
            <ul className="leaning">{leaning.map(({ id, dependency: { score } }) => <li key={id}><button type="button" className="text-button" onClick={() => openKingdom(id)}><Rich text={kingdomName(realm, id)} plain /></button><Meter label={dependency.title} value={score} max={100} display={null} tone={score >= DEPENDENT_FROM ? "gold" : "turquoise"} /><strong>{score}</strong></li>)}</ul>
          )}
        </section>
        <ExportControl courts={courts} />
      </div>
      <section className="tablet-inset">
        <h3>{text.sign}</h3>
        {!court ? <p className="note"><Rich text={text.refusals.unmet} /></p> : (
          <>
            <Pick label={text.kingdom} value={court} options={courts.map((id) => [id, kingdomName(realm, id)])} onPick={setChosen} />
            <SummatTerms key={court} id={court} />
          </>
        )}
      </section>
    </div>
  );
}

/** Un accord en cours : ce qui a été livré, jusqu'à quand, et comment en sortir. */
export function AccordCard({ id }: { id: KingdomId }) {
  const { campaign } = useRealm();
  const { act } = useCampaign();
  const accord = accordWith(campaign, id);
  if (!accord) return null;
  const contract = campaign.trade.agreements.find((one) => one.id === accord.agreementId);
  return (
    <article className="bloc" data-ours="true">
      <header><h4><Rich text={accords[accord.kind].name} plain /></h4><KingdomLink id={id} /></header>
      <p className="effect"><Rich text={accords[accord.kind].effect} /></p>
      <Facts items={[{ label: text.quantity, value: formatNumber(accord.quantity) }, { label: text.price, value: formatTenth(accord.price) }]} />
      {contract && <Meter label={text.delivered(contract.delivered, contract.deliveries)} value={contract.delivered} max={contract.deliveries} display="" tone="gold" />}
      <p className="note"><Rich text={text.until(describeSeason(weekOf(accord.until)))} /></p>
      <ConfirmButton label={text.end} warning={text.endNote} confirm={text.end} keep={cityTexts.city.keep} onConfirm={() => act({ kind: "endAccord", id: accord.id })} />
    </article>
  );
}

/** Ce qu'une cour reçoit déjà, ce qu'elle doit à Nephar, et ce qu'elle signerait. */
export function SummatTerms({ id }: { id: KingdomId }) {
  const { campaign } = useRealm();
  const { score, factors } = dependencyOf(campaign, id);
  const [kind, setKind] = useState<AccordKind>("preferential");
  return (
    <div className="stack">
      <div className="split even">
        <div className="stack">
          <p><LawBadge law={lawOf(campaign, id)} /> {text.supplied}{t.colon}{text.perWeek(formatTenth(campaign.statecraft.supplied[id] ?? 0))}</p>
          <Meter label={dependency.title} value={score} max={100} tone={score >= DEPENDENT_FROM ? "gold" : "turquoise"} />
          {factors.length === 0 ? <p className="note"><Rich text={dependency.none} /></p> : <Why items={factors.map(({ id: factor, points }) => ({ id: factor, label: statecraftTexts.dependencyFactors[factor], points }))} />}
        </div>
        {accordWith(campaign, id) ? <AccordCard id={id} /> : (
          <div className="stack">
            <div className="segments" role="group" aria-label={text.title}>{ACCORD_KINDS.map((one) => <button key={one} type="button" aria-pressed={one === kind} onClick={() => setKind(one)}>{accords[one].name}</button>)}</div>
            <AccordOffer key={kind} id={id} kind={kind} />
          </div>
        )}
      </div>
      <Concessions id={id} />
    </div>
  );
}

function AccordOffer({ id, kind }: { id: KingdomId; kind: AccordKind }) {
  const { campaign } = useRealm();
  const { act } = useCampaign();
  const refusalOf = useStrategyRefusal();
  const view = viewAccord(campaign, id, kind);
  const [quantity, setQuantity] = useState(Math.max(1, Math.round((view?.most ?? 2) / 2)));
  const order = { kind: "signAccord", to: id, accord: kind, quantity } as const;
  return (
    <>
      <p>{accords[kind].text} <span className="effect"><Rich text={accords[kind].effect} plain /></span></p>
      {view && (
        <>
          <Facts items={[{ label: text.price, value: formatTenth(view.price) }, { label: text.quantity, value: <>{quantity}<small><Rich text={text.schedule(view.deliveries, view.interval)} plain /></small></> }]} />
          <label className="slider"><span><Rich text={text.most(view.most)} plain /></span><input type="range" min={1} max={view.most} value={quantity} aria-label={text.quantity} onChange={(event) => setQuantity(Number(event.target.value))} /></label>
          <Why label={`${view.total >= 0 ? text.willing : text.unwilling}. ${statecraftTexts.blocs.why}`} items={view.factors.map(({ id: factor, points }) => ({ id: factor, label: statecraftTexts.accordFactors[factor], points }))} />
        </>
      )}
      <Order label={text.sign} fullLabel={`${text.sign}${t.colon}${accords[kind].name}`} refusal={refusalOf(order)} onOrder={() => act(order)} />
    </>
  );
}

function Concessions({ id }: { id: KingdomId }) {
  const { campaign } = useRealm();
  const { act } = useCampaign();
  const refusalOf = useStrategyRefusal();
  return (
    <details className="disclosure">
      <summary>{concession.title}</summary>
      <p className="note">{concession.note} {concession.chance(concessionChance(campaign, id))}.</p>
      <ul className="ledger">{WISHES.map((wish) => { const order = { kind: "concession", from: id, wish } as const; return <li key={wish}><div><strong><Rich text={concessions[wish].name} plain /></strong><span>{concessions[wish].text} {wish === "payment" && `${concession.payment(formatNumber(paymentOf(campaign, id)))}.`}</span></div><Order label={concession.ask} fullLabel={`${concession.ask}${t.colon}${concessions[wish].name}`} refusal={refusalOf(order)} onOrder={() => act(order)} /></li>; })}</ul>
    </details>
  );
}

const EVERYONE = "all";
function ExportControl({ courts }: { courts: readonly KingdomId[] }) {
  const { campaign, realm } = useRealm();
  const { act } = useCampaign();
  const [target, setTarget] = useState<string>(EVERYONE);
  const [weeks, setWeeks] = useState<number>(BAN_WEEKS[0]);
  const active = campaign.statecraft.bans.filter(({ until }) => until > campaign.day);
  const { hurt, contracts } = previewBan(campaign, target);
  const nameOf = (id: string) => (id === EVERYONE ? bans.all : kingdomName(realm, id));
  const isClosed = active.some((ban) => ban.target === target);
  return (
    <section>
      <h3><Rich text={bans.title} plain /></h3>
      <p className="note"><Rich text={bans.intro} /></p>
      {active.length > 0 && <ul className="ledger">{active.map((ban) => <li key={ban.target}><p className="warning"><Icon name="lock" size={18} />{bans.active(nameOf(ban.target), Math.max(1, Math.ceil((ban.until - campaign.day) / 10)))}</p><button type="button" className="text-button" onClick={() => act({ kind: "liftBan", target: ban.target })}>{bans.lift}</button></li>)}</ul>}
      <div className="bloc-form">
        <Pick label={bans.target} value={target} options={[[EVERYONE, bans.all], ...courts.map((id) => [id, kingdomName(realm, id)] as const)]} onPick={setTarget} />
        <Pick label={bans.length} value={String(weeks)} options={BAN_WEEKS.map((count) => [String(count), bans.weeks(count)])} onPick={(value) => setWeeks(Number(value))} />
      </div>
      <h4><Rich text={bans.effects} plain /></h4>
      <ul className="effects">
        <li><Rich text={bans.contracts(contracts)} /></li>
        {hurt.map(({ id, relation }) => <li key={id} data-kind="upkeep"><Rich text={bans.hurt(kingdomName(realm, id), formatSigned(relation))} /></li>)}
        {hurt.some(({ score }) => score >= 30) && <li data-kind="upkeep"><Rich text={bans.tariffs} /></li>}
      </ul>
      {!isClosed && <ConfirmButton key={target} label={bans.apply} warning={bans.contracts(contracts)} confirm={bans.apply} keep={cityTexts.city.keep} onConfirm={() => act({ kind: "banExports", target, weeks })} />}
    </section>
  );
}
