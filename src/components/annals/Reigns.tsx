"use client";

import { Rich } from "@/components/text/Rich";
import { useMemo, useState } from "react";
import { CharacterPortrait } from "@/components/dynasty/CharacterPortrait";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { summarizeReign } from "@/core/annals";
import { characterOf, seasonsBetween } from "@/core/dynasty";
import type { ChronicleEntry, Reign } from "@/core/types";
import { t } from "@/i18n";
import { annalTexts } from "@/i18n/annalTexts";
import { REIGN_GROUPS, describeEntry, describeGroup, describeMarks, describeReignGrowth, describeReignLine } from "@/i18n/describeAnnals";
import { describeReign, describeSeason, nameOf } from "@/i18n/describeDynasty";
import { EntryItem } from "./EntryItem";

const { chronicle: text } = t.dynasty;
const { reign: say } = annalTexts;
const PAGE = 40;

/** Histoire de la maison, règne par règne : le bilan de chacun, puis ses grands moments. */
export function Reigns() {
  const { campaign, dynasty, week, reign: current } = useDynasty();
  const [reignId, setReignId] = useState(current.id);
  const [showAll, setShowAll] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const reign = dynasty.reigns.find(({ id }) => id === reignId) ?? current;
  const summary = useMemo(() => summarizeReign(campaign, reign), [campaign, reign]);
  const entries = dynasty.chronicle.filter((entry) => entry.reignId === reign.id && (showAll || entry.weight >= 2)).toReversed();
  const titleOf = ({ rulerId, epithet }: Reign) => { const name = nameOf(dynasty, characterOf(dynasty, rulerId)); return epithet ? `${name} ${t.dynasty.epithets[epithet].name}` : name; };
  const marks = summary.closing && describeMarks(summary.closing.legacies);
  return (
    <>
      <section aria-label={text.reigns}>
        <h3>{text.reigns}</h3>
        <ol className="reigns">
          {dynasty.reigns.map((past) => (
            <li key={past.id}>
              <button type="button" aria-pressed={past.id === reign.id} onClick={() => { setReignId(past.id); setShown(PAGE); }}>
                <span className="person-portrait"><CharacterPortrait dynasty={dynasty} person={characterOf(dynasty, past.rulerId)} week={week} /></span>
                <strong><Rich text={titleOf(past)} plain /></strong>
                <small><Rich text={t.dynasty.gender(characterOf(dynasty, past.rulerId).gender)} plain /></small>
                <small><Rich text={t.dynasty.seasons(seasonsBetween(past.startWeek, past.endWeek ?? week))} plain /></small>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="tablet-inset reign-record">
        <h3>{annalTexts.themes[summary.theme].name}</h3>
        <p className="reign-line"><Rich text={describeReignLine(campaign, reign, summary)} /></p>
        <p>{describeSeason(reign.startWeek)} {t.dynasty.person.lived("", reign.endWeek === null ? text.present : describeSeason(reign.endWeek)).trim()}. {describeReign(campaign, reign).join(" ")}</p>
        {describeReignGrowth(summary) && <p><Rich text={describeReignGrowth(summary)} /></p>}
        <dl className="reign-groups">
          {(Object.keys(REIGN_GROUPS) as (keyof typeof REIGN_GROUPS)[]).map((id) => <div key={id}><dt>{say[id]}</dt><dd><Rich text={describeGroup(summary.facts, REIGN_GROUPS[id])} /></dd></div>)}
        </dl>
        <div className="reign-lists">
          <Moments title={say.achievements} entries={summary.achievements} none={say.noAchievements} tone="good" />
          <Moments title={say.failures} entries={summary.failures} none={say.noFailures} tone="bad" />
          <Moments title={say.choices} entries={summary.choices} none={say.noChoices} tone="plain" />
        </div>
        {marks && summary.isOver && <p><Rich text={marks} /></p>}
      </section>

      <section>
        <div className="filters" role="group" aria-label={text.show}>
          {[false, true].map((value) => (
            <button key={String(value)} type="button" aria-pressed={value === showAll} onClick={() => { setShowAll(value); setShown(PAGE); }}>{value ? text.all : text.major}</button>
          ))}
        </div>
        {entries.length === 0 ? <p className="note"><Rich text={text.empty} /></p> : <ol className="chronicle annals">{entries.slice(0, shown).map((entry) => <EntryItem key={entry.id} entry={entry} />)}</ol>}
        {entries.length > shown && <button type="button" className="action centered" onClick={() => setShown(shown + PAGE)}>{annalTexts.more(entries.length - shown)}</button>}
      </section>
    </>
  );
}

function Moments({ title, entries, none, tone }: { title: string; entries: readonly ChronicleEntry[]; none: string; tone: "good" | "bad" | "plain" }) {
  const { campaign } = useDynasty();
  return (
    <section data-tone={tone}>
      <h4><Rich text={title} plain /></h4>
      {entries.length === 0 ? <p className="note"><Rich text={none} /></p> : <ul>{entries.map((entry) => <li key={entry.id}><small><Rich text={describeSeason(entry.week)} plain /></small>{describeEntry(campaign, entry).title}</li>)}</ul>}
    </section>
  );
}
