"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { characterOf, seasonsBetween } from "@/core/dynasty";
import type { Reign } from "@/core/types";
import { t } from "@/i18n";
import { describeEntry, describeReign, describeSeason, nameOf } from "@/i18n/describeDynasty";
import { useGameUi } from "@/state/GameUiProvider";
import { CharacterPortrait } from "./CharacterPortrait";
import { useDynasty } from "./useDynasty";

const { chronicle: text } = t.dynasty;

/** Histoire de la maison, règne par règne. Chaque ligne vient d'un fait enregistré. */
export function HouseChronicle() {
  const { campaign, dynasty, week, reign: current } = useDynasty();
  const [reignId, setReignId] = useState(current.id);
  const [showAll, setShowAll] = useState(false);
  const reign = dynasty.reigns.find(({ id }) => id === reignId) ?? current;
  const entries = dynasty.chronicle.filter((entry) => entry.reignId === reign.id && (showAll || entry.weight >= 2)).toReversed();
  return (
    <>
      <section aria-label={text.reigns}>
        <h3>{text.reigns}</h3>
        <ol className="reigns">
          {dynasty.reigns.map((past) => (
            <li key={past.id}>
              <button type="button" aria-pressed={past.id === reign.id} onClick={() => setReignId(past.id)}>
                <span className="person-portrait"><CharacterPortrait dynasty={dynasty} person={characterOf(dynasty, past.rulerId)} week={week} /></span>
                <strong>{titleOf(past)}</strong>
                <small>{t.dynasty.gender(characterOf(dynasty, past.rulerId).gender)}</small>
                <small>{t.dynasty.seasons(seasonsBetween(past.startWeek, past.endWeek ?? week))}</small>
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="tablet-inset">
        <h3>{titleOf(reign)}</h3>
        <p>{describeSeason(reign.startWeek)} {t.dynasty.person.lived("", reign.endWeek === null ? text.present : describeSeason(reign.endWeek)).trim()}</p>
        <p>{describeReign(campaign, reign).join(" ")}</p>
      </section>

      <section>
        <div className="filters" role="group" aria-label={text.show}>
          {[false, true].map((value) => (
            <button key={String(value)} type="button" aria-pressed={value === showAll} onClick={() => setShowAll(value)}>
              {value ? text.all : text.major}
            </button>
          ))}
        </div>
        {entries.length === 0 ? <p className="note">{text.empty}</p> : (
          <ol className="chronicle">
            {entries.map((entry) => <Entry key={entry.id} id={entry.id} />)}
          </ol>
        )}
      </section>
    </>
  );

  function titleOf({ rulerId, epithet }: Reign) {
    const name = nameOf(dynasty, characterOf(dynasty, rulerId));
    return epithet ? `${name} ${t.dynasty.epithets[epithet].name}` : name;
  }
}

function Entry({ id }: { id: string }) {
  const { dynasty } = useDynasty();
  const { openPerson } = useGameUi();
  const entry = dynasty.chronicle.find((candidate) => candidate.id === id)!;
  const { title, text: story, category } = describeEntry(dynasty, entry);
  return (
    <li data-category={category} data-weight={entry.weight}>
      <span className="seal">
        <Icon name={category} size={20} />
      </span>
      <div>
        <p className="chronicle-date">{describeSeason(entry.week)}</p>
        <h3>{title}</h3>
        <p>{story}</p>
        {entry.who.length > 0 && (
          <p className="chronicle-people">
            {[...new Set(entry.who)].map((person) => (
              <button key={person} type="button" className="text-button" onClick={() => openPerson(person)}>{nameOf(dynasty, characterOf(dynasty, person))}</button>
            ))}
          </p>
        )}
      </div>
    </li>
  );
}
