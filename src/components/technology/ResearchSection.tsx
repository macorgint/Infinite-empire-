"use client";

import { Rich } from "@/components/text/Rich";
import { PersonButton } from "@/components/dynasty/PersonButton";
import { Choices, KingdomLink } from "@/components/realm/parts";
import { Meter } from "@/components/ui/Meter";
import { FUNDING, TECHNOLOGIES, costOfTech, daysToLearn, foreignLearning, researchCandidates, scienceRate, teamSlots, technology } from "@/core/research";
import { hasMet } from "@/core/exploration";
import { standingKingdoms } from "@/core/realm";
import type { Funding } from "@/core/types";
import { formatNumber, formatSigned, formatTenth, t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { TechGlyph } from "./TechGlyph";

const text = t.living.technology;
const CANDIDATES_SHOWN = 6;

/** Le travail en cours, ce qui en fait le rythme, les savants, le budget et la file. */
export function ResearchSection({ onOpenTree }: { onOpenTree: () => void }) {
  const { campaign, act } = useCampaign();
  const { research, dynasty, realm } = campaign;
  const { current, queue, team, insight, funding, done } = research;
  const { daily, points, percents } = scienceRate(campaign, current);
  const slots = teamSlots(campaign);
  const candidates = researchCandidates(campaign).slice(0, CANDIDATES_SHOWN);
  const courts = standingKingdoms(realm).filter(({ id }) => id !== realm.playerId && hasMet(campaign, id)).map(({ id }) => ({ id, known: foreignLearning(campaign, id) })).toSorted((a, b) => b.known - a.known);
  return (
    <div className="stack">
      <section className="tech-detail" data-branch={current ? technology(current).branch : undefined}>
        <h3>{text.current}</h3>
        {current ? (
          <>
            <header><TechGlyph tech={technology(current)} size={72} /><div><h3><Rich text={text.technologies[current].name} plain /></h3><p><Rich text={text.technologies[current].text} /></p></div></header>
            <Meter label={text.left(daysToLearn(campaign, current))} value={research.progress[current] ?? 0} max={costOfTech(current)} display={text.points(formatNumber(research.progress[current] ?? 0), formatNumber(costOfTech(current)))} tone="gold" />
          </>
        ) : <p>{text.none} <button type="button" className="text-button" onClick={onOpenTree}>{text.choose}</button></p>}
      </section>
      <section>
        <h3>{text.pace}{t.colon}{text.daily(formatTenth(daily))}</h3>
        <dl className="lines reasons">
          {points.map(({ id, amount }) => <div key={id}><dt>{text.factors[id]}</dt><dd data-trend={amount < 0 ? "down" : "up"}>{amount > 0 ? "+" : ""}{formatTenth(amount)}</dd></div>)}
          {percents.map(({ id, amount }) => <div key={id}><dt>{text.factors[id]}</dt><dd data-trend={amount < 0 ? "down" : "up"}>{formatSigned(amount)}{t.percent}</dd></div>)}
        </dl>
        <p className="note"><Rich text={insight > 0 ? text.insightText(formatNumber(insight)) : text.noInsight} /></p>
      </section>
      <section>
        <h3>{text.fundingTitle}</h3>
        <Choices label={text.fundingTitle} options={(Object.keys(FUNDING) as Funding[]).map((id) => ({ id, ...text.funding[id] }))} current={funding} onChoose={(id) => act({ kind: "fund", funding: id })} />
      </section>
      <section>
        <h3>{text.team}</h3>
        <p className="note"><Rich text={text.teamSlots(team.length, slots)} /></p>
        {team.length === 0 && <p><Rich text={text.teamEmpty} /></p>}
        <ul className="scholars">
          {team.map((id) => dynasty.characters[id]!).map((person) => (
            <li key={person.id}><PersonButton person={person}><span><Rich text={text.scholarship(person.attributes.scholarship)} plain /></span></PersonButton><button type="button" className="text-button" onClick={() => act({ kind: "scholar", id: person.id })}>{text.dismiss}</button></li>
          ))}
        </ul>
        {team.length < slots && (
          <>
            <h4>{text.candidates}</h4>
            <ul className="scholars">
              {candidates.map((person) => (
                <li key={person.id}><PersonButton person={person}><span><Rich text={text.scholarship(person.attributes.scholarship)} plain /></span></PersonButton><button type="button" className="text-button" aria-label={`${text.assign} ${person.name}`} onClick={() => act({ kind: "scholar", id: person.id })}>{text.assign}</button></li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section>
        <h3>{text.queueTitle}</h3>
        {queue.length === 0 ? <p className="note"><Rich text={text.queueEmpty} /></p> : (
          <ol className="tech-queue">
            {queue.map((id) => <li key={id}><TechGlyph tech={technology(id)} size={40} /><span><Rich text={text.technologies[id].name} plain /></span><button type="button" className="text-button" aria-label={`${text.unqueue}${t.colon}${text.technologies[id].name}`} onClick={() => act({ kind: "queueTech", id })}>{text.dismiss}</button></li>)}
          </ol>
        )}
      </section>
      {courts.length > 0 && (
        <section>
          <h3>{text.leaders}</h3>
          <p className="note"><Rich text={text.leaderNote} /></p>
          <div className="stack">
            <Meter label={text.ours} value={done.length} max={TECHNOLOGIES.length} />
            {courts.slice(0, 5).map(({ id, known }) => <div key={id}><KingdomLink id={id} /><Meter label={id} value={known} max={TECHNOLOGIES.length} display={null} tone="gold" /></div>)}
          </div>
        </section>
      )}
    </div>
  );
}

/** Techniques acquises, de la plus récente à la plus ancienne. */
export function KnownSection() {
  const { done } = useCampaign().campaign.research;
  if (done.length === 0) return <p className="note"><Rich text={text.nothingKnown} /></p>;
  return (
    <div className="stack">
      <p className="lead"><Rich text={text.knownCount(done.length, TECHNOLOGIES.length)} /></p>
      <ul className="finds">
        {done.toReversed().map(({ id, day }) => (
          <li key={id} className="find"><strong><Rich text={text.technologies[id].name} plain /></strong><small>{text.learnedOn(day)}. {text.branches[technology(id).branch].name}</small><span><Rich text={text.technologies[id].text} plain /></span></li>
        ))}
      </ul>
    </div>
  );
}
