"use client";

import type { Character } from "@/core/types";
import { nameOf } from "@/i18n/describeDynasty";
import { CharacterPortrait } from "./CharacterPortrait";
import { GenderTag } from "./GenderTag";
import { useDynasty } from "./useDynasty";

/** Frise peinte en tête d'une fenêtre royale : les personnes en scène, sous le ciel de Memphis. */
export function CourtScene({ people, tone = "plain" }: { people: readonly Character[]; tone?: "good" | "bad" | "plain" | "offer" }) {
  const { dynasty, week } = useDynasty();
  return (
    <div className="court-scene" data-tone={tone}>
      {people.map((person) => (
        <figure key={person.id}>
          <span className="naos"><CharacterPortrait dynasty={dynasty} person={person} week={week} /></span>
          <figcaption>{nameOf(dynasty, person)}<GenderTag person={person} /></figcaption>
        </figure>
      ))}
    </div>
  );
}
