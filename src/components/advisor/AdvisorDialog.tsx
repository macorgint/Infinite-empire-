"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { CharacterPortrait } from "@/components/dynasty/CharacterPortrait";
import { Dialog } from "@/components/dynasty/Dialog";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { Icon } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { ADVISORS, PACES, SEVERITIES, listDebates, pastCounsel } from "@/core/advisor";
import type { AdvisorId, CounselPace } from "@/core/types";
import { NOTICE_TOPICS } from "@/core/lineage";
import { lineageTexts } from "@/i18n/lineageTexts";
import { t } from "@/i18n";
import { counselTexts as text } from "@/i18n/counselTexts";
import { describeCounsel, describeDebate } from "@/i18n/describeCounsel";
import { addsTo, describeEntry } from "@/i18n/describeAnnals";
import { describeSeason, nameOf } from "@/i18n/describeDynasty";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { changeSettings, useSettings } from "@/state/settings";
import { ADVISOR_ICONS, speakerOf, useCounsel, useCounselPath, type CounselLine } from "./useCounsel";

const TABS = ["now", "debates", "recent", "past", "settings"] as const;
type Tab = (typeof TABS)[number];

/** Salle du Conseil : tout ce que les conseillers ont à dire, leurs désaccords et leurs réglages. */
export function AdvisorDialog() {
  const { advisorOpen, showWindow } = useGameUi();
  return advisorOpen ? <Council onClose={() => showWindow("advisorOpen", false)} /> : null;
}

function Council({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("now");
  return (
    <Dialog className="council-room" labelledBy="advisor-title" onClose={onClose}>
      <div className="event-body">
        <header><h2 id="advisor-title">{text.title}</h2><button type="button" className="round-button" aria-label={text.close} onClick={onClose}><Icon name="close" size={20} /></button></header>
        <Tabs name="advisor" label={text.title} tabs={TABS} labels={text.tabs} current={tab} onChange={setTab}>
          {tab === "now" ? <Now onLeave={onClose} /> : tab === "debates" ? <Debates onLeave={onClose} /> : tab === "recent" ? <Recent onLeave={onClose} /> : tab === "past" ? <Past /> : <Preferences />}
        </Tabs>
      </div>
    </Dialog>
  );
}

/** Portrait du ministre qui parle, ou l'emblème de sa charge quand personne ne la tient. */
function Speaker({ advisor }: { advisor: AdvisorId }) {
  const { campaign, dynasty, week } = useDynasty();
  const person = speakerOf(campaign, advisor);
  return <span className="advisor-face" data-advisor={advisor}>{person ? <CharacterPortrait dynasty={dynasty} person={person} week={week} /> : <Icon name={ADVISOR_ICONS[advisor]} size={30} />}</span>;
}
function useSpeakerName(): (advisor: AdvisorId) => string {
  const { campaign, dynasty } = useDynasty();
  return (advisor) => { const person = speakerOf(campaign, advisor); return person ? text.speaks(nameOf(dynasty, person), text.advisors[advisor].name) : text.advisors[advisor].name; };
}

function Now({ onLeave }: { onLeave: () => void }) {
  const lines = useCounsel();
  const [advisor, setAdvisor] = useState<AdvisorId | "all">("all");
  const speakerName = useSpeakerName();
  const shown = advisor === "all" ? lines : lines.filter((line) => line.advisor === advisor);
  return (
    <>
      <div className="advisor-row" role="group" aria-label={text.settings.voices}>
        {ADVISORS.map((id) => {
          const count = lines.filter((line) => line.advisor === id).length;
          return (
            <button key={id} type="button" aria-pressed={advisor === id} title={text.advisors[id].focus} onClick={() => setAdvisor(advisor === id ? "all" : id)}>
              <Speaker advisor={id} /><strong>{text.advisors[id].name}</strong><small><Rich text={count > 0 ? text.count(count) : text.advisors[id].motto} plain /></small>
            </button>
          );
        })}
      </div>
      {advisor !== "all" && <p className="note">{speakerName(advisor)}. {text.advisors[advisor].focus}. {text.advisors[advisor].motto}</p>}
      {shown.length === 0 && <p><Rich text={text.calm} /></p>}
      {SEVERITIES.map((severity) => {
        const group = shown.filter((line) => line.severity === severity);
        return group.length > 0 && (
          <section key={severity} className="counsel-group" data-severity={severity}>
            <h3>{text.severities[severity]}</h3>
            <ul>{group.map((line, index) => <Card key={line.key} line={line} opening={index === 0 || group[index - 1]!.advisor !== line.advisor} onLeave={onLeave} />)}</ul>
          </section>
        );
      })}
    </>
  );
}

function Card({ line, opening, onLeave }: { line: CounselLine; opening: boolean; onLeave: () => void }) {
  const { campaign: { day } } = useCampaign();
  const { advisor, severity, title, text: about, why, go, since, isNew, open, dismiss } = line;
  const speakerName = useSpeakerName();
  const weeks = Math.floor(day / 10) - since;
  return (
    <li className="counsel">
      <Speaker advisor={advisor} />
      <div>
        <p className="counsel-voice"><b><Rich text={speakerName(advisor)} plain /></b> <span><Rich text={isNew ? text.fresh : text.since(t.economy.weeks(weeks))} plain /></span></p>
        {opening && <p className="counsel-says"><Rich text={text.advisors[advisor].openings[severity]} /></p>}
        <h4><Rich text={title} plain /></h4>
        {about && <p><Rich text={about} /></p>}
        <p><b className="topic">{text.reason}.</b> {why}</p>
        <div className="counsel-actions">
          <button type="button" className="action" onClick={() => { onLeave(); open(); }}>{go}</button>
          <button type="button" className="text-button" onClick={dismiss}>{text.dismiss}</button>
        </div>
      </div>
    </li>
  );
}

function Debates({ onLeave }: { onLeave: () => void }) {
  const { campaign, plan } = useCampaign();
  const follow = useCounselPath();
  const speakerName = useSpeakerName();
  // Un conseiller réduit au silence ne débat pas non plus.
  const debates = listDebates(campaign, plan).filter(({ sides }) => sides.every(({ advisor }) => !campaign.counsel.muted.includes(advisor)));
  if (debates.length === 0) return <p><Rich text={text.noDebate} /></p>;
  return (
    <>
      <p className="note"><Rich text={text.debateIntro} /></p>
      {debates.map((debate) => {
        const said = describeDebate(campaign, debate);
        return (
          <section key={debate.id} className="debate">
            <h3><Rich text={said.title} plain /></h3>
            <div>
              {debate.sides.map(({ advisor, path }, index) => (
                <button key={advisor} type="button" onClick={() => { onLeave(); follow(path); }}>
                  <Speaker advisor={advisor} /><strong><Rich text={speakerName(advisor)} plain /></strong><span><Rich text={said.sides[index]} plain /></span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

const RECENT_WEEKS = 18;
function Recent({ onLeave }: { onLeave: () => void }) {
  const { campaign, dynasty, week } = useDynasty();
  const { navigate } = useGameUi();
  const entries = dynasty.chronicle.filter((entry) => entry.weight >= 2 && entry.week > week - RECENT_WEEKS).slice(-12).toReversed();
  return (
    <>
      {entries.length === 0 ? <p><Rich text={text.noRecent} /></p> : (
        <ul className="moments council-lines">{entries.map((entry) => { const told = describeEntry(campaign, entry); const about = addsTo(told); return <li key={entry.id}><small><Rich text={describeSeason(entry.week)} plain /></small><strong><Rich text={told.title} plain /></strong>{about && <span><Rich text={about} plain /></span>}</li>; })}</ul>
      )}
      <button type="button" className="text-button" onClick={() => { onLeave(); navigate("chronicle"); }}>{text.history}</button>
    </>
  );
}

function Past() {
  const { campaign, act } = useCampaign();
  const past = pastCounsel(campaign);
  if (past.length === 0) return <p><Rich text={text.noPast} /></p>;
  return (
    <>
      <p className="note"><Rich text={text.pastIntro} /></p>
      <ul className="moments council-lines">
        {past.slice(0, 40).map(({ key, source, state, last, advisor }) => (
          <li key={key}>
            <small>{describeSeason(last)}, {text.advisors[advisor].name}</small>
            <strong><Rich text={describeCounsel(campaign, source).title} plain /></strong>
            <span>
              {state === "dismissed" ? text.dismissed : text.resolved}
              {state === "dismissed" && <button type="button" className="text-button" onClick={() => act({ kind: "recallCounsel", key })}>{text.recall}</button>}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Preferences() {
  const { campaign: { counsel, lineage }, act } = useCampaign();
  const { aims } = useSettings();
  const { settings: say } = text;
  return (
    <div className="advisor-settings">
      <section>
        <h3>{say.voices}</h3>
        {ADVISORS.map((id) => (
          <label key={id} className="switch">
            <input type="checkbox" role="switch" checked={!counsel.muted.includes(id)} onChange={(event) => act({ kind: "muteAdvisor", id, muted: !event.target.checked })} />
            <span><strong>{text.advisors[id].name}</strong><small>{text.advisors[id].focus}</small></span>
          </label>
        ))}
        <p className="note"><Rich text={say.voicesNote} /></p>
      </section>
      <section>
        <h3>{lineageTexts.notices.title}</h3>
        <p className="note"><Rich text={lineageTexts.notices.help} /></p>
        {NOTICE_TOPICS.map((id) => (
          <label key={id} className="switch">
            <input type="checkbox" role="switch" checked={!lineage.quiet.includes(id)} onChange={(event) => act({ kind: "quiet", topic: id, quiet: !event.target.checked })} />
            <span><strong>{lineageTexts.topics[id].name}</strong><small>{lineageTexts.topics[id].text}</small></span>
          </label>
        ))}
      </section>
      <section>
        <h3>{say.pace}</h3>
        <div className="choice-row" role="group" aria-label={say.pace}>
          {(Object.keys(PACES) as CounselPace[]).map((pace) => <button key={pace} type="button" aria-pressed={counsel.pace === pace} onClick={() => act({ kind: "counselPace", pace })}>{say.paces[pace].name}</button>)}
        </div>
        <p className="note"><Rich text={say.paces[counsel.pace].text} /></p>
      </section>
      <section>
        <label className="switch">
          <input type="checkbox" role="switch" checked={aims} onChange={(event) => changeSettings({ aims: event.target.checked })} />
          <span><strong>{say.panel}</strong><small>{say.panelNote}</small></span>
        </label>
      </section>
    </div>
  );
}
