"use client";

import { Rich } from "@/components/text/Rich";
import { t } from "@/i18n";
import { useState } from "react";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { KingdomLink, KingdomLinks, Order, Pick, Price, Why } from "@/components/realm/parts";
import { useRealm } from "@/components/realm/useRealm";
import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { hasMet } from "@/core/exploration";
import { foreignKingdoms, haveContact } from "@/core/realm";
import { BLOC_COST, BLOC_KINDS, INVITE_COST, blocsOf, chanceToJoin, checkInvite, judgeBloc, type BlocVerdict } from "@/core/statecraft";
import type { Bloc, BlocKind, KingdomId } from "@/core/types";
import { describeSeason } from "@/i18n/describeDynasty";
import { kingdomName } from "@/i18n/describeRealm";
import { cityTexts } from "@/i18n/cityTexts";
import { statecraftTexts } from "@/i18n/statecraftTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useStrategyRefusal } from "@/state/useStrategy";

const { blocs: text } = statecraftTexts;

/** Tous les blocs du monde connu : ceux des autres comme ceux de Nephar, avec ce qui les tient. */
export function BlocsSection() {
  const { campaign, playerId } = useRealm();
  const { act } = useCampaign();
  const { blocs, invitations, dissolved } = campaign.statecraft;
  const own = blocsOf(campaign, playerId);
  const others = blocs.filter((bloc) => !own.includes(bloc) && (bloc.against === playerId || bloc.members.some((id) => hasMet(campaign, id))));
  return (
    <div className="stack">
      <p className="note"><Rich text={text.intro} /></p>
      {invitations.map(({ id, blocId, from, until }) => {
        const bloc = blocs.find((one) => one.id === blocId);
        return bloc && (
          <article key={id} className="delegation">
            <header><div><strong>{text.invited}{t.colon}{bloc.name}</strong><span>{text.kinds[bloc.kind].name}. {text.kinds[bloc.kind].benefit}</span></div><KingdomLink id={from} /></header>
            <p>{text.members}{t.colon}<KingdomLinks ids={bloc.members} /></p>
            {bloc.against && <p className="risk"><Rich text={text.against(kingdomName(campaign.realm, bloc.against))} /></p>}
            <p className="note"><Rich text={text.expires(Math.max(1, until - Math.floor(campaign.day / 10)))} /></p>
            <div className="army-orders"><button type="button" className="action" onClick={() => act({ kind: "answerBloc", id, accept: true })}>{text.join}</button><button type="button" className="text-button" onClick={() => act({ kind: "answerBloc", id, accept: false })}>{text.decline}</button></div>
          </article>
        );
      })}
      {own.length + others.length === 0 ? <p className="note bloc-empty"><Icon name="diplomacy" size={24} />{text.none}</p> : <ul className="blocs">{[...own, ...others].map((bloc) => <li key={bloc.id}><BlocCard bloc={bloc} isOurs={own.includes(bloc)} /></li>)}</ul>}
      <FoundBloc />
      {dissolved.length > 0 && <details className="disclosure"><summary>{text.dissolved}</summary><ul className="moments">{dissolved.map(({ name, kind, week }, rank) => <li key={rank}><small><Rich text={describeSeason(week)} plain /></small><span>{name}, {text.kinds[kind].name}</span></li>)}</ul></details>}
    </div>
  );
}

function BlocCard({ bloc, isOurs }: { bloc: Bloc; isOurs: boolean }) {
  const { campaign, realm } = useRealm();
  const { act } = useCampaign();
  const cohesion = Math.round(bloc.cohesion);
  return (
    <article className="bloc" data-ours={isOurs} data-kind={bloc.kind}>
      <header><h4><Rich text={bloc.name} plain /></h4><p><Rich text={text.kinds[bloc.kind].name} /></p>{isOurs && <span className="status-badge">{text.yours}</span>}</header>
      <p><Rich text={text.kinds[bloc.kind].text} /></p>
      {isOurs && <p className="effect"><Rich text={text.kinds[bloc.kind].benefit} /></p>}
      <p><strong>{text.members}</strong> <KingdomLinks ids={bloc.members} /></p>
      {bloc.against && <p className="risk"><Icon name="alert" size={17} /> {text.against(kingdomName(realm, bloc.against))}</p>}
      <Meter label={text.cohesion} value={cohesion} max={100} tone={cohesion < 35 ? "carnelian" : "turquoise"} />
      <p className="note">{text.since(describeSeason(bloc.formed))}. {text.cohesionNote}</p>
      {isOurs && <Invite bloc={bloc} />}
      {isOurs && <ConfirmButton label={text.leave} warning={text.leaveNote} confirm={text.leave} keep={cityTexts.city.keep} onConfirm={() => act({ kind: "leaveBloc", blocId: bloc.id })} />}
      {!isOurs && campaign.statecraft.blocs.length > 0 && bloc.against === campaign.realm.playerId && <p className="note"><Rich text={statecraftTexts.concessions.leaveBloc.text} /></p>}
    </article>
  );
}

const Verdict = ({ verdict }: { verdict: BlocVerdict }) => <Why label={`${text.chance(chanceToJoin(verdict))}. ${text.why}`} items={verdict.factors.map(({ id, points }) => ({ id, label: text.factors[id], points }))} />;
const useCourts = (): KingdomId[] => { const { campaign, realm, playerId } = useRealm(); return foreignKingdoms(realm).filter(({ id }) => hasMet(campaign, id) && haveContact(realm, playerId, id)).map(({ id }) => id); };

function Invite({ bloc }: { bloc: Bloc }) {
  const { campaign, realm, playerId } = useRealm();
  const { act } = useCampaign();
  const refusalOf = useStrategyRefusal();
  const courts = useCourts().filter((id) => !bloc.members.includes(id) && bloc.against !== id).map((id) => ({ id, verdict: judgeBloc(campaign, bloc, id), free: checkInvite(campaign, playerId, bloc.id, id) === null })).sort((a, b) => Number(b.free) - Number(a.free) || b.verdict.total - a.verdict.total);
  const [chosen, setChosen] = useState<KingdomId | null>(null);
  const guest = courts.find(({ id }) => id === chosen) ?? courts[0];
  if (!guest) return null;
  return (
    <details className="disclosure">
      <summary>{text.invite}</summary>
      <Pick label={text.partner} value={guest.id} options={courts.map(({ id, verdict }) => [id, `${kingdomName(realm, id)} (${chanceToJoin(verdict)}${t.percent})`])} onPick={setChosen} />
      <Verdict verdict={guest.verdict} />
      <Price cost={INVITE_COST} />
      <Order label={text.invite} fullLabel={`${text.invite}${t.colon}${kingdomName(realm, guest.id)}`} refusal={refusalOf({ kind: "inviteBloc", blocId: bloc.id, to: guest.id })} onOrder={() => act({ kind: "inviteBloc", blocId: bloc.id, to: guest.id })} />
    </details>
  );
}

const NOBODY = "";
function FoundBloc() {
  const { campaign, realm, playerId } = useRealm();
  const { act } = useCampaign();
  const refusalOf = useStrategyRefusal();
  const [bloc, setBloc] = useState<BlocKind>("economic");
  const [target, setTarget] = useState(NOBODY);
  const [chosen, setChosen] = useState<KingdomId | null>(null);
  const canWatch = bloc === "defensive" || bloc === "military";
  const against = canWatch && target !== NOBODY ? target : null;
  const everyone = useCourts();
  const courts = everyone.filter((id) => id !== against).map((id) => ({ id, verdict: judgeBloc(campaign, { kind: bloc, members: [playerId], founderId: playerId, against }, id) })).sort((a, b) => b.verdict.total - a.verdict.total);
  const partner = courts.find(({ id }) => id === chosen) ?? courts[0];
  return (
    <section className="tablet-inset">
      <h3>{text.found}</h3>
      <p className="note"><Rich text={text.foundNote} /></p>
      {!partner ? <p className="note"><Rich text={statecraftTexts.blocs.refusals.noContact} /></p> : (
        <>
          <div className="bloc-form">
            <Pick label={text.purpose} value={bloc} options={BLOC_KINDS.map((id) => [id, text.kinds[id].name])} onPick={(id) => setBloc(id as BlocKind)} />
            <Pick label={text.partner} value={partner.id} options={courts.map(({ id, verdict }) => [id, `${kingdomName(realm, id)} (${chanceToJoin(verdict)}${t.percent})`])} onPick={setChosen} />
            {canWatch && <Pick label={text.target} value={target} options={[[NOBODY, text.nobody], ...everyone.map((id) => [id, kingdomName(realm, id)] as const)]} onPick={setTarget} />}
          </div>
          <p>{text.kinds[bloc].text} <span className="effect">{text.kinds[bloc].benefit}</span></p>
          <Verdict verdict={partner.verdict} />
          <Price cost={BLOC_COST} />
          <Order label={text.propose} refusal={refusalOf({ kind: "foundBloc", bloc, first: partner.id, against })} onOrder={() => act({ kind: "foundBloc", bloc, first: partner.id, against })} />
        </>
      )}
    </section>
  );
}
