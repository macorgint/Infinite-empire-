"use client";

import { Rich } from "@/components/text/Rich";
import { useEffect, useMemo, useState } from "react";
import { NOTE_ICONS } from "@/components/layout/Notices";
import { Pick } from "@/components/realm/parts";
import { Icon } from "@/components/ui/Icon";
import { DAYS_PER_SEASON, dateOf } from "@/core/calendar";
import type { JournalEntry, JournalTopic } from "@/core/types";
import { t } from "@/i18n";
import { describeNote } from "@/i18n/describeLiving";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const { journal: text } = t.living;

/** Registre des nouvelles, saison par saison : les grandes en clair, les petites réunies en un rapport. */
export function Registry() {
  const { campaign, readJournal } = useCampaign();
  const [topic, setTopic] = useState<JournalTopic | "all">("all");
  const { entries } = campaign.journal;
  // Ouvrir le registre, c'est l'avoir lu.
  useEffect(readJournal, [readJournal]);

  const seasons = useMemo(() => {
    const groups = new Map<number, JournalEntry[]>();
    for (const entry of entries.toReversed()) {
      if (topic !== "all" && entry.topic !== topic) continue;
      const season = Math.floor(Math.max(0, entry.day - 1) / DAYS_PER_SEASON);
      groups.set(season, [...(groups.get(season) ?? []), entry]);
    }
    return [...groups];
  }, [entries, topic]);

  const options = [["all", text.all], ...Object.entries(text.topics)] as const;
  return (
    <>
      <div className="registry-tools"><Pick label={text.filter} value={topic} options={options as readonly (readonly [string, string])[]} onPick={(id) => setTopic(id as JournalTopic | "all")} /></div>
      {seasons.length === 0 && <p className="note"><Rich text={text.empty} /></p>}
      {seasons.map(([season, list]) => {
        const date = dateOf(season * DAYS_PER_SEASON);
        const minor = list.filter(({ weight }) => weight === 1);
        return (
          <section key={season} className="registry-season">
            <h3><Rich text={text.season(t.seasons[date.season], date.year)} plain /></h3>
            <ul className="registry">{list.filter(({ weight }) => weight > 1).map((entry) => <Entry key={entry.id} entry={entry} />)}</ul>
            {minor.length > 0 && (
              <details className="disclosure">
                <summary>{text.minor(minor.length)}</summary>
                <ul className="registry">{minor.map((entry) => <Entry key={entry.id} entry={entry} />)}</ul>
              </details>
            )}
          </section>
        );
      })}
    </>
  );
}

function Entry({ entry }: { entry: JournalEntry }) {
  const { campaign } = useCampaign();
  const { openLink } = useGameUi();
  const said = describeNote(campaign, entry);
  if (!said) return null;
  return (
    <li data-tone={entry.tone} data-weight={entry.weight}>
      <Icon name={NOTE_ICONS[entry.topic]} size={20} />
      <p>
        <small>{text.day(dateOf(entry.day).day)}, {text.topics[entry.topic]}</small>
        {said}
        {entry.link && <button type="button" className="text-button" onClick={() => openLink(entry.link!)}>{text.open}</button>}
      </p>
    </li>
  );
}
