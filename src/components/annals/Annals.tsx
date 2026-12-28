"use client";

import { Rich } from "@/components/text/Rich";
import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { ANNAL_CATEGORIES, categoryOf } from "@/core/annals";
import { DAYS_PER_WEEK, dateOf } from "@/core/calendar";
import { legaciesOf } from "@/core/story";
import type { AnnalCategory, ChronicleEntry } from "@/core/types";
import { annalTexts as text } from "@/i18n/annalTexts";
import { describeLegacy } from "@/i18n/describeStory";
import { storyTexts } from "@/i18n/storyTexts";
import { EntryItem } from "./EntryItem";
import { ANNAL_ICONS } from "./icons";

type Filter = AnnalCategory | "all" | "major";
/** Entrées montrées d'un coup : une longue partie en compte des milliers. */
const PAGE = 40;

/** Histoire de l'empire, de la plus récente à la plus ancienne, sur une seule frise. */
export function Annals() {
  const { campaign, dynasty } = useDynasty();
  const [filter, setFilter] = useState<Filter>("all");
  const [withMinor, setWithMinor] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const entries = useMemo(
    () => dynasty.chronicle.filter((entry) => (filter === "major" ? entry.weight === 3 : (withMinor || entry.weight >= 2) && (filter === "all" || categoryOf(entry) === filter))).toReversed(),
    [dynasty.chronicle, filter, withMinor],
  );
  const pick = (next: Filter) => { setFilter(next); setShown(PAGE); };
  const years = useMemo(() => {
    const groups = new Map<number, ChronicleEntry[]>();
    for (const entry of entries.slice(0, shown)) {
      const { year } = dateOf(entry.week * DAYS_PER_WEEK);
      const group = groups.get(year);
      if (group) group.push(entry); else groups.set(year, [entry]);
    }
    return [...groups];
  }, [entries, shown]);
  const marks = legaciesOf(campaign);
  return (
    <>
      <p><Rich text={text.intro} /></p>
      {marks.length > 0 && (
        <section className="tablet-inset">
          <h3>{storyTexts.marks.title}</h3>
          <ul className="legacy-marks">
            {marks.map((mark) => { const { name, about, who, left } = describeLegacy(campaign, mark); return <li key={mark.id}><strong><Rich text={name} plain /></strong>{who && <b><Rich text={who} plain /></b>}<span><Rich text={about} plain /></span>{left && <small><Rich text={left} plain /></small>}</li>; })}
          </ul>
        </section>
      )}
      <div className="annal-tools">
        <div className="filters" role="group" aria-label={text.filter}>
          <button type="button" aria-pressed={filter === "all"} onClick={() => pick("all")}>{text.all}</button>
          <button type="button" aria-pressed={filter === "major"} onClick={() => pick("major")}><Icon name="chronicle" size={18} />{text.major}</button>
          {ANNAL_CATEGORIES.map((id) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => pick(id)}><Icon name={ANNAL_ICONS[id]} size={18} />{text.categories[id]}</button>)}
        </div>
        <p>
          <label><input type="checkbox" checked={withMinor} disabled={filter === "major"} onChange={(event) => { setWithMinor(event.target.checked); setShown(PAGE); }} />{text.minor}</label>
          <span><Rich text={text.count(entries.length)} plain /></span>
        </p>
      </div>
      {entries.length === 0 && <p className="note"><Rich text={text.none} /></p>}
      {years.map(([year, list]) => (
        <section key={year} className="annal-year">
          <h3><Rich text={text.year(year)} plain /></h3>
          <ol className="chronicle annals">{list.map((entry) => <EntryItem key={entry.id} entry={entry} />)}</ol>
        </section>
      ))}
      {entries.length > shown && <button type="button" className="action centered" onClick={() => setShown(shown + PAGE)}>{text.more(entries.length - shown)}</button>}
    </>
  );
}
