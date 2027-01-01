"use client";

import { Rich } from "@/components/text/Rich";
import type { ReactNode } from "react";
import { reignOf } from "@/core/dynasty";
import type { Character } from "@/core/types";
import { t } from "@/i18n";
import { nameOf } from "@/i18n/describeDynasty";
import { useGameUi } from "@/state/GameUiProvider";
import { CharacterPortrait } from "./CharacterPortrait";
import { GenderTag } from "./GenderTag";
import { useDynasty } from "./useDynasty";

/** Portrait et nom d'une personne ; un appui ouvre sa fiche. */
export function PersonButton({ person, children }: { person: Character; children?: ReactNode }) {
  const { dynasty, week } = useDynasty();
  const { openPerson } = useGameUi();
  const name = nameOf(dynasty, person);
  return (
    <button
      type="button" className="person" aria-label={t.dynasty.open(name)} data-ruler={reignOf(dynasty).rulerId === person.id}
      data-deceased={person.deathWeek !== null} onClick={() => openPerson(person.id)}
    >
      <span className="person-portrait">
        <CharacterPortrait dynasty={dynasty} person={person} week={week} />
      </span>
      <span className="person-text">
        <strong><Rich text={name} plain /></strong>
        <GenderTag person={person} />
        {children}
      </span>
    </button>
  );
}
