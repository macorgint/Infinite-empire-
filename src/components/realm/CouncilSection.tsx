"use client";

import { Rich } from "@/components/text/Rich";
import { t } from "@/i18n";
import { useState } from "react";
import {
  COMPLAINT_COST, LOBBY_COST, REPLIES, REPLY_IDS, SUMMIT_COST, activeSanctions, causeFor, checkComplaint, checkSummit, influenceIn, lobbySwing, openCases, readVote, summitGuests, tally,
} from "@/core/council";
import { standingKingdoms } from "@/core/realm";
import type { CouncilCase, CouncilMeasure, CouncilStance, KingdomId, SummitTopic } from "@/core/types";
import { formatTenth } from "@/i18n";
import { courtTexts } from "@/i18n/courtTexts";
import { describeSeason } from "@/i18n/describeDynasty";
import { describeCouncilRefusal } from "@/i18n/describeGrand";
import { kingdomName } from "@/i18n/describeRealm";
import { grandTexts } from "@/i18n/grandTexts";
import { Banner, Choices, KingdomLink, Order, Pick, Price, Reasons } from "./parts";
import { useRealm } from "./useRealm";

const { council: text } = courtTexts;
const { council: names } = grandTexts;
const MEASURES = Object.keys(names.measures) as CouncilMeasure[];
const STANCES: readonly CouncilStance[] = ["for", "abstain", "against"];
const TOPICS = Object.keys(names.topics) as SummitTopic[];

/** Le Concile des trônes : débats ouverts, voix et raisons, mesures en vigueur, plaintes et sommets. */
export function CouncilSection() {
  const { campaign, realm, playerId, week } = useRealm();
  const { cases, summit } = realm.council;
  const past = cases.filter(({ outcome }) => outcome !== null).toReversed();
  const sanctions = activeSanctions(campaign);
  const nameOf = (id: KingdomId) => (id === playerId ? text.you : kingdomName(realm, id));
  return (
    <div className="split">
      <div className="stack">
        <p className="note"><Rich text={text.intro} /></p>
        <section>
          <h3>{text.cases}</h3>
          {openCases(campaign).length === 0 ? <p className="note"><Rich text={text.noCase} /></p> : <ul className="council-cases">{openCases(campaign).map((entry) => <li key={entry.id}><CaseCard entry={entry} /></li>)}</ul>}
        </section>
        <section>
          <h3>{text.sanctions}</h3>
          {sanctions.length === 0 ? <p className="note"><Rich text={text.noSanction} /></p> : (
            <ul className="council-cases">
              {sanctions.map(({ id, targetId, measure, until, members }) => <li key={id} className="council-case"><strong><KingdomLink id={targetId} /> {names.measures[measure].name}</strong><p>{text.target(members.map(nameOf).join(", "))} {text.until(until - week)}</p></li>)}
            </ul>
          )}
        </section>
        {past.length > 0 && (
          <details className="disclosure">
            <summary>{text.past}</summary>
            <ul className="moments">{past.map((entry) => <li key={entry.id}><small><Rich text={describeSeason(entry.closes)} plain /></small><span>{text.accuses(nameOf(entry.accuserId), (entry.accusedId === playerId ? text.youAccused : nameOf(entry.accusedId)), names.causes[entry.cause])} {names.measures[entry.measure].name}{t.colon}{names.outcomes[entry.outcome!].toLowerCase()}.</span></li>)}</ul>
          </details>
        )}
      </div>
      <div className="stack">
        <section>
          <h3>{text.complaint}</h3>
          <p className="note"><Rich text={text.complaintText} /></p>
          <ComplaintPicker />
        </section>
        <section>
          <h3>{text.summit}</h3>
          {summit ? <p><Rich text={text.held(nameOf(summit.hostId), names.topics[summit.topic].name, Math.max(1, summit.week - week))} /></p> : <SummitForm />}
        </section>
      </div>
    </div>
  );
}

function CaseCard({ entry }: { entry: CouncilCase }) {
  const { campaign, realm, playerId, week, order } = useRealm();
  const [court, setCourt] = useState<KingdomId | null>(null);
  const { id, accuserId, accusedId, cause, measure, closes, stance, reply } = entry;
  const result = tally(campaign, entry);
  const nameOf = (other: KingdomId) => (other === playerId ? text.you : kingdomName(realm, other));
  const isParty = accuserId === playerId || accusedId === playerId;
  const readings = standingKingdoms(realm).filter((kingdom) => kingdom.id !== playerId).map((kingdom) => ({ id: kingdom.id, ...readVote(campaign, entry, kingdom.id) })).toSorted((a, b) => b.weight - a.weight);
  const courts = readings.filter((reading) => reading.id !== accuserId && reading.id !== accusedId);
  const target = courts.find((reading) => reading.id === court) ?? courts[0];
  const total = Math.max(1, result.for + result.against + result.abstain);
  return (
    <article className="council-case">
      <h4><Rich text={text.accuses(nameOf(accuserId), accusedId === playerId ? text.youAccused : nameOf(accusedId), names.causes[cause])} plain /></h4>
      <p>{text.asks(names.measures[measure].name)} {names.measures[measure].text} <strong><Rich text={text.closes(closes - week)} plain /></strong></p>
      <div className="tally" role="img" aria-label={`${names.stances.for} ${formatTenth(result.for)}, ${names.stances.against} ${formatTenth(result.against)}, ${names.stances.abstain} ${formatTenth(result.abstain)}`}>
        <i data-stance="for" style={{ flexGrow: result.for / total }} /><i data-stance="abstain" style={{ flexGrow: result.abstain / total }} /><i data-stance="against" style={{ flexGrow: result.against / total }} />
      </div>
      <p className="tally-legend"><span data-stance="for">{names.stances.for} {formatTenth(result.for)}</span><span data-stance="abstain">{names.stances.abstain} {formatTenth(result.abstain)}</span><span data-stance="against">{names.stances.against} {formatTenth(result.against)}</span></p>
      <p><strong>{text.reading}{t.colon}</strong>{result.isAdopted ? text.result.adopted : text.result.rejected}.</p>
      {accusedId === playerId && (reply ? <p><Rich text={text.answered(names.replies[reply].name.toLowerCase())} /></p> : (
        <section>
          <h5>{text.answer}</h5>
          <ul className="council-replies">
            {REPLY_IDS.map((option) => <li key={option}><strong><Rich text={names.replies[option].name} plain /></strong><p><Rich text={names.replies[option].text} /></p><Price cost={REPLIES[option].cost} /><Order label={names.replies[option].name} refusal={option === "counter" && !causeFor(campaign, playerId, accuserId) ? names.refusals.noCause : null} onOrder={() => order({ kind: "reply", caseId: id, reply: option })} /></li>)}
          </ul>
        </section>
      ))}
      {!isParty && (
        <div className="filters" role="group" aria-label={text.yourVoice}>
          <span>{text.yourVoice} ({text.weight(formatTenth(influenceIn(campaign, playerId)))})</span>
          {STANCES.map((option) => <button key={option} type="button" aria-pressed={(stance ?? "abstain") === option} onClick={() => order({ kind: "stance", caseId: id, stance: option })}>{names.stances[option]}</button>)}
        </div>
      )}
      <details className="disclosure">
        <summary>{text.votes}</summary>
        <ul className="voices">
          {readings.map((reading) => (
            <li key={reading.id} data-stance={reading.stance}><span><Banner id={reading.id} /><Rich text={kingdomName(realm, reading.id)} plain /></span><strong><Rich text={names.stances[reading.stance]} plain /></strong><small>{text.weight(formatTenth(reading.weight))}. {names.votes[reading.reason]}.</small></li>
          ))}
        </ul>
      </details>
      {target && (
        <details className="disclosure">
          <summary>{text.lobby}</summary>
          <Pick label={text.lobbyWith} value={target.id} options={courts.map((reading) => [reading.id, kingdomName(realm, reading.id)])} onPick={setCourt} />
          <Reasons items={target.parts.map(({ reason, points }) => ({ id: reason, label: names.votes[reason], points }))} />
          <p className="note">{text.swing(lobbySwing(campaign, target.id))} {text.lobbyNote}</p>
          <Price cost={LOBBY_COST} />
          <div className="actions">
            {(["for", "against"] as const).map((side) => <Order key={side} label={text.convince[side]} refusal={realm.cooldowns[`lobby:${id}:${target.id}`] !== undefined ? names.refusals.lobbied : null} onOrder={() => order({ kind: "lobby", caseId: id, target: target.id, side })} />)}
          </div>
        </details>
      )}
    </article>
  );
}

function ComplaintPicker() {
  const { campaign, realm, playerId } = useRealm();
  const [chosen, setChosen] = useState<KingdomId | null>(null);
  const targets = standingKingdoms(realm).filter(({ id }) => id !== playerId && causeFor(campaign, playerId, id) !== null);
  if (targets.length === 0) return <p><Rich text={text.noTarget} /></p>;
  const accused = targets.find(({ id }) => id === chosen) ?? targets[0]!;
  return (
    <>
      {targets.length > 1 && <Pick label={text.accused} value={accused.id} options={targets.map(({ id }) => [id, kingdomName(realm, id)])} onPick={setChosen} />}
      <ComplaintForm key={accused.id} accused={accused.id} isNamed={targets.length === 1} />
    </>
  );
}

/** Plainte contre un trône : la mesure demandée, et ce que l'assemblée en dirait aujourd'hui. */
export function ComplaintForm({ accused, isNamed = false }: { accused: KingdomId; isNamed?: boolean }) {
  const { campaign, realm, playerId, week, order } = useRealm();
  const [measure, setMeasure] = useState<CouncilMeasure>("condemn");
  const refusal = checkComplaint(campaign, playerId, accused);
  const cause = causeFor(campaign, playerId, accused);
  const expected = cause && tally(campaign, { id: "draft", week, closes: week, accuserId: playerId, accusedId: accused, cause, measure, pressure: {}, stance: null, reply: null, incidentId: null, votes: {}, outcome: null });
  return (
    <div className="stack">
      {cause && <p>{isNamed && <strong>{kingdomName(realm, accused)}{t.colon}</strong>}{names.causes[cause]}.</p>}
      {cause && <Choices label={courtTexts.mood.measure} options={MEASURES.map((id) => ({ id, ...names.measures[id] }))} current={measure} onChoose={setMeasure} />}
      {expected && <p><strong>{courtTexts.mood.expected}{t.colon}</strong>{expected.isAdopted ? text.result.adopted : text.result.rejected}. {names.stances.for} {formatTenth(expected.for)}, {names.stances.against.toLowerCase()} {formatTenth(expected.against)}.</p>}
      <Price cost={COMPLAINT_COST} />
      <Order label={courtTexts.mood.file} refusal={refusal && describeCouncilRefusal(refusal)} onOrder={() => order({ kind: "complaint", on: accused, measure })} />
    </div>
  );
}

function SummitForm() {
  const { campaign, playerId, order } = useRealm();
  const [topic, setTopic] = useState<SummitTopic>("peace");
  const refusal = checkSummit(campaign, playerId);
  return (
    <div className="stack">
      <p className="note"><Rich text={text.summitText} /></p>
      <Choices label={text.topic} options={TOPICS.map((id) => ({ id, name: names.topics[id].name[0]!.toUpperCase() + names.topics[id].name.slice(1), text: names.topics[id].text }))} current={topic} onChoose={setTopic} />
      <p><Rich text={text.guests(summitGuests(campaign, playerId).length)} /></p>
      <Price cost={SUMMIT_COST} />
      <Order label={text.call} refusal={refusal && describeCouncilRefusal(refusal)} onOrder={() => order({ kind: "summit", topic })} />
    </div>
  );
}
