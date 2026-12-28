"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { categoryOf } from "@/core/annals";
import type { ChronicleEntry } from "@/core/types";
import { annalTexts as text } from "@/i18n/annalTexts";
import { addsTo, describeEntry, placesOf } from "@/i18n/describeAnnals";
import { describeSeason, nameOf } from "@/i18n/describeDynasty";
import { useGameUi } from "@/state/GameUiProvider";
import { ANNAL_ICONS } from "./icons";

/** Une ligne des archives : sa date, son titre, son récit, et ceux qu'elle concerne. */
export function EntryItem({ entry }: { entry: ChronicleEntry }) {
  const { campaign, dynasty } = useDynasty();
  const { openPerson, openKingdom, openProvince } = useGameUi();
  const told = describeEntry(campaign, entry);
  const [{ title }, story] = [told, addsTo(told)];
  const category = categoryOf(entry);
  const { kingdoms, land } = placesOf(campaign, entry);
  const people = [...new Set(entry.who)].map((id) => dynasty.characters[id]).filter((person) => person !== undefined);
  return (
    <li data-annal={category} data-weight={entry.weight}>
      <span className="seal"><Icon name={ANNAL_ICONS[category]} size={20} /></span>
      <div>
        <p className="chronicle-date">{describeSeason(entry.week)}. <span>{text.categories[category]}</span></p>
        <h3><Rich text={title} plain /></h3>
        {story && <p><Rich text={story} /></p>}
        {(people.length > 0 || kingdoms.length > 0 || land) && (
          <p className="chronicle-people">
            {people.map((person) => <button key={person.id} type="button" className="text-button" onClick={() => openPerson(person.id)}>{nameOf(dynasty, person)}</button>)}
            {land && <button type="button" className="text-button" onClick={() => openProvince(land.id)}>{land.name}</button>}
            {kingdoms.map(({ id, name }) => <button key={id} type="button" className="text-button" onClick={() => openKingdom(id)}>{name}</button>)}
          </p>
        )}
      </div>
    </li>
  );
}
