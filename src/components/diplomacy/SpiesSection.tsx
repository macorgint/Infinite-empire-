"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { ConfirmButton } from "@/components/dynasty/ConfirmButton";
import { KingdomLink, Order, Pick, Price, Why } from "@/components/realm/parts";
import { useRealm } from "@/components/realm/useRealm";
import { Facts } from "@/components/ui/Facts";
import { Meter } from "@/components/ui/Meter";
import { weekOf } from "@/core/calendar";
import { hasMet } from "@/core/exploration";
import {
  AGENT_PAY, CRISIS_ANSWERS, MISSIONS, MISSION_IDS, PLOT_ANSWERS, RECRUIT_COST, SKILLS, agentRoom, coverageIn, deceiveChance, exposureOf, isFreeAgent, missionOf, successOf, viewAnswer, vigilanceOf, weeksServed, type Odds, type PlotAnswer,
} from "@/core/intelligence";
import { foreignKingdoms } from "@/core/realm";
import type { Agent, CovertMissionId, SpyCrisis, SpyReport } from "@/core/types";
import { t } from "@/i18n";
import { cityTexts } from "@/i18n/cityTexts";
import { describeSeason } from "@/i18n/describeDynasty";
import { kingdomName, landName } from "@/i18n/describeRealm";
import { intelligenceTexts as text } from "@/i18n/intelligenceTexts";
import { describeGains } from "@/i18n/describeSpies";
import { useCampaign } from "@/state/CampaignProvider";
import { useStrategyRefusal } from "@/state/useStrategy";

const HOME = "";

/** Le service de renseignement : crises d'abord, puis agents, opérations et ce que l'on sait. */
export function SpiesSection() {
  const { campaign, realm } = useRealm();
  const { intelligence } = campaign;
  const plots = intelligence.plots.filter(({ known }) => known);
  const met = foreignKingdoms(realm).filter(({ id }) => hasMet(campaign, id)).toSorted((a, b) => coverageIn(campaign, b.id) - coverageIn(campaign, a.id));
  return (
    <div className="stack">
      <p className="note"><Rich text={text.intro} /></p>
      {intelligence.crises.length > 0 && <section><h3>{text.crises}</h3>{intelligence.crises.map((crisis) => <Crisis key={crisis.id} crisis={crisis} />)}</section>}
      <Agents />
      <Planner />
      <div className="split">
        <section>
          <h3>{text.plots}</h3>
          <p>{text.vigilance}{t.colon}<strong>{vigilanceOf(campaign)}{t.percent}</strong>. <span className="note">{text.vigilanceNote}</span></p>
          {plots.length === 0 ? <p className="note"><Rich text={text.noPlots} /></p> : <ul className="stack">{plots.map(({ id, by, kind, landId, end }) => <li key={id} className="delegation" data-forbidden="true"><p>{text.plotText(kingdomName(realm, by), text.missions[kind].name, landName(realm, landId))} {text.plotEnds(Math.max(0, end - campaign.day))}</p><PlotAnswers id={id} /></li>)}</ul>}
        </section>
        <section>
          <h3>{text.coverage}</h3>
          <p className="note"><Rich text={text.coverageNote} /></p>
          {met.length === 0 ? <p className="note"><Rich text={text.noTarget} /></p> : <ul className="leaning">{met.slice(0, 12).map(({ id }) => <li key={id}><KingdomLink id={id} /><Meter label={text.coverage} value={coverageIn(campaign, id)} max={100} display={null} /><strong><Rich text={coverageIn(campaign, id)} plain /></strong></li>)}</ul>}
        </section>
      </div>
      <section>
        <h3>{text.reports}</h3>
        {intelligence.reports.length === 0 ? <p className="note"><Rich text={text.noReports} /></p> : <ul className="moments">{intelligence.reports.toReversed().slice(0, 12).map((report) => <Report key={report.id} report={report} />)}</ul>}
      </section>
    </div>
  );
}

function Report({ report }: { report: SpyReport }) {
  const { campaign, realm, playerId } = useRealm();
  const { kind, targetId, success, discovered, agent, day } = report;
  return <li><small><Rich text={describeSeason(weekOf(day))} plain /></small><div><strong>{text.missions[kind].name}{targetId !== playerId && `, ${kingdomName(realm, targetId)}`}</strong> <span className="outcome" data-won={success}><Rich text={success ? text.success : text.failure} plain /></span> <span className="outcome" data-won={!discovered}><Rich text={discovered ? text.discovered : text.unseen} plain /></span><p>{agent}. {success && describeGains(campaign, report)}</p></div></li>;
}

function Crisis({ crisis }: { crisis: SpyCrisis }) {
  const { campaign, realm } = useRealm();
  const { act } = useCampaign();
  const refusalOf = useStrategyRefusal();
  const agent = campaign.intelligence.agents.find(({ id }) => id === crisis.agentId);
  return (
    <article className="delegation" data-forbidden="true">
      <p><strong><Rich text={text.crisisText(kingdomName(realm, crisis.kingdomId), text.missions[crisis.kind].name)} plain /></strong></p>
      {agent?.heldBy && <p><Rich text={text.captive(agent.name)} /></p>}
      <p className="note"><Rich text={text.answerBy(Math.max(1, crisis.until - campaign.day))} /></p>
      <ul className="answers">
        {CRISIS_ANSWERS.map((answer) => { const { cost, chance } = viewAnswer(campaign, crisis, answer); const order = { kind: "answerCrisis", id: crisis.id, answer } as const; return <li key={answer}><strong>{text.answers[answer].name}</strong><p>{text.answers[answer].text} {chance < 100 && `${text.chance}${t.colon}${chance}${t.percent}.`}</p>{Object.keys(cost).length > 0 && <Price cost={cost} />}<Order label={text.answers[answer].name} refusal={refusalOf(order)} onOrder={() => act(order)} /></li>; })}
      </ul>
    </article>
  );
}

function PlotAnswers({ id }: { id: string }) {
  const { campaign } = useRealm();
  const { act } = useCampaign();
  const order = (answer: PlotAnswer) => act({ kind: "answerForeignPlot", id, answer });
  return <div className="answers-row">{PLOT_ANSWERS.map((answer) => <button key={answer} type="button" className="answer" onClick={() => order(answer)}><strong>{text.plotAnswers[answer].name}</strong><span>{text.plotAnswers[answer].text} {answer === "deceive" && `${text.chance}${t.colon}${deceiveChance(campaign)}${t.percent}.`}</span></button>)}</div>;
}

const Skills = ({ agent }: { agent: Agent }) => <dl className="agent-skills">{SKILLS.map((id) => <div key={id} title={text.skills[id].text}><dt>{text.skills[id].name}</dt><dd><Rich text={agent.skills[id]} /></dd><Meter label={text.skills[id].name} value={agent.skills[id]} max={10} display={null} tone="gold" /></div>)}</dl>;

function Agents() {
  const { campaign, realm } = useRealm();
  const { act } = useCampaign();
  const refusalOf = useStrategyRefusal();
  const { agents, candidates, candidatesUntil } = campaign.intelligence;
  return (
    <>
      <section>
        <h3>{text.agents} <small><Rich text={text.room(agents.length, agentRoom(campaign))} plain /></small></h3>
        {agents.length === 0 ? <p className="note"><Rich text={text.none} /></p> : <ul className="blocs">{agents.map((agent) => <li key={agent.id}><AgentCard agent={agent} /></li>)}</ul>}
      </section>
      <details className="disclosure" open={agents.length === 0}>
        <summary>{text.recruit}</summary>
        <p className="note">{text.pay(AGENT_PAY)} {text.candidatesNote(Math.max(1, candidatesUntil - campaign.day))}.</p>
        {candidates.length === 0 && <p className="note"><Rich text={text.noCandidates} /></p>}
        <ul className="blocs">{candidates.map((agent) => { const order = { kind: "recruitAgent", id: agent.id } as const; return <li key={agent.id} className="bloc"><header><h4><Rich text={agent.name} plain /></h4></header><Skills agent={agent} /><Price cost={RECRUIT_COST} /><Order label={text.recruit} fullLabel={`${text.recruit}${t.colon}${agent.name}`} refusal={refusalOf(order)} onOrder={() => act(order)} /></li>; })}</ul>
      </details>
    </>
  );

  function AgentCard({ agent }: { agent: Agent }) {
    const mission = missionOf(campaign, agent.id);
    const met = foreignKingdoms(realm).filter(({ id }) => hasMet(campaign, id));
    return (
      <article className="bloc" data-ours="true">
        <header><h4><Rich text={agent.name} plain /></h4><p><Rich text={agent.heldBy ? text.heldBy(kingdomName(realm, agent.heldBy)) : agent.postId ? text.posted(kingdomName(realm, agent.postId)) : text.home} /></p></header>
        {mission && <Meter label={text.onMission(text.missions[mission.kind].name, Math.max(0, mission.end - campaign.day))} value={campaign.day - mission.start} max={Math.max(1, mission.end - mission.start)} display="" tone="gold" />}
        <Skills agent={agent} />
        <p>{text.loyalty} {Math.round(agent.loyalty)}. {text.experience} {Math.round(agent.experience)}. <span className="note"><Rich text={t.economy.weeks(Math.max(1, weeksServed(campaign, agent)))} plain /></span></p>
        <div className="work-orders">
          {isFreeAgent(campaign, agent) && <Pick label={text.post} value={agent.postId ?? HOME} options={[[HOME, text.home], ...met.map(({ id }) => [id, kingdomName(realm, id)] as const)]} onPick={(id) => act({ kind: "postAgent", id: agent.id, postId: id || null })} />}
          {mission && <button type="button" className="text-button" onClick={() => act({ kind: "abortMission", id: mission.id })}>{text.abort}</button>}
          {!mission && !agent.heldBy && <ConfirmButton label={text.dismiss} warning={text.dismissNote} confirm={text.dismiss} keep={cityTexts.city.keep} onConfirm={() => act({ kind: "dismissAgent", id: agent.id })} />}
        </div>
      </article>
    );
  }
}

const oddsLines = ({ factors }: Odds) => factors.map(({ id, points }) => ({ id, label: text.odds[id], points }));

/** Préparer une opération : tout ce qu'elle demande, promet et risque se lit avant l'ordre. */
function Planner() {
  const { campaign, realm, playerId } = useRealm();
  const { act } = useCampaign();
  const refusalOf = useStrategyRefusal();
  const agents = campaign.intelligence.agents.filter((agent) => isFreeAgent(campaign, agent));
  const met = foreignKingdoms(realm).filter(({ id }) => hasMet(campaign, id));
  const [agentId, setAgent] = useState<string | null>(null);
  const [kind, setKind] = useState<CovertMissionId>("militaryIntel");
  const [target, setTarget] = useState<string | null>(null);
  const agent = agents.find(({ id }) => id === agentId) ?? agents[0];
  if (!agent) return null;
  const isHome = kind === "counterIntelligence";
  const targetId = isHome ? playerId : met.some(({ id }) => id === target) ? target! : agent.postId ?? met[0]?.id;
  if (!targetId) return <p className="note"><Rich text={text.noTarget} /></p>;
  const rule = MISSIONS[kind];
  const [success, exposure] = [successOf(campaign, agent, kind, targetId), exposureOf(campaign, agent, kind, targetId)];
  const order = { kind: "startMission", agentId: agent.id, mission: kind, targetId } as const;
  return (
    <section className="tablet-inset planner">
      <h3>{text.plan}</h3>
      <div className="bloc-form">
        <Pick label={text.agent} value={agent.id} options={agents.map(({ id, name }) => [id, name])} onPick={setAgent} />
        <Pick label={text.operation} value={kind} options={MISSION_IDS.map((id) => [id, text.missions[id].name])} onPick={(id) => setKind(id as CovertMissionId)} />
        {!isHome && <Pick label={text.target} value={targetId} options={met.map(({ id }) => [id, `${kingdomName(realm, id)} (${text.coverage.toLowerCase()} ${coverageIn(campaign, id)})`])} onPick={setTarget} />}
      </div>
      <p><Rich text={text.missions[kind].text} /></p>
      <div className="split even">
        <div className="stack">
          <Meter label={text.chance} value={success.total} max={100} display={`${success.total}${t.percent}`} />
          <Why label={text.why} items={oddsLines(success)} />
          {!isHome && <><Meter label={text.risk} value={exposure.total} max={100} display={`${exposure.total}${t.percent}`} tone="carnelian" /><Why label={text.why} items={oddsLines(exposure)} /></>}
        </div>
        <Facts items={[{ label: text.reward, value: text.missions[kind].reward }, { label: text.duration, value: text.lasts(rule.days) }, ...(isHome ? [] : [{ label: text.ifFound, value: text.foundText(rule.outrage) }])]} />
      </div>
      <Price cost={rule.cost} />
      <Order label={text.start} refusal={refusalOf(order)} onOrder={() => act(order)} />
    </section>
  );
}
