"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Tip } from "@/components/layout/Tip";
import { newDraft } from "@/components/trade/newDraft";
import { CROWN_CATEGORY, citiesOf, ownWorks, workDefinition } from "@/core/cities";
import { LESSON_IDS } from "@/core/mentor/state";
import { foreignKingdoms, haveContact, activeTreaties } from "@/core/realm";
import type { Campaign, LessonId, WorkCategory } from "@/core/types";
import { mentorTexts } from "@/i18n/mentorTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

type Ui = ReturnType<typeof useGameUi>;
interface Practice {
  /** Mène là où la leçon se pratique. */
  show: (campaign: Campaign, ui: Ui) => void;
  /** Grandit quand le joueur a fait ce que la leçon propose. */
  measure: (campaign: Campaign, ui: Ui) => number;
}

/** Niveaux bâtis ou commandés par l'empire, pour les catégories demandées. */
function levelsIn(campaign: Campaign, accepts: (category: WorkCategory) => boolean): number {
  const count = (list: readonly { level: number; project: unknown }[]) => list.reduce((sum, { level, project }) => sum + level + (project ? 1 : 0), 0);
  return count(campaign.capital.buildings.filter(({ type }) => accepts(CROWN_CATEGORY[type]))) + count(ownWorks(campaign).filter(({ type }) => accepts(workDefinition(type).category)));
}

export const PRACTICE: Readonly<Record<LessonId, Practice>> = {
  map: { show: (_, ui) => { ui.navigate("map"); ui.setMapMode("provinces"); }, measure: (_, ui) => Number(ui.view === "map" && (ui.selection !== null || ui.mapMode !== "political")) },
  capital: { show: (_, ui) => ui.openCapital("overview"), measure: (_, ui) => Number(ui.view === "capital") },
  economy: { show: (_, ui) => ui.openEconomy("overview"), measure: (_, ui) => Number(ui.view === "economy") },
  infrastructure: { show: (_, ui) => ui.openCapital("build"), measure: (campaign) => levelsIn(campaign, () => true) },
  housing: { show: (_, ui) => ui.openCapital("people"), measure: (_, ui) => Number(ui.view === "capital" && ui.capitalTab === "people") },
  population: { show: (_, ui) => ui.openCapital("work"), measure: (_, ui) => Number(ui.view === "capital" && ui.capitalTab === "work") },
  research: { show: (_, ui) => ui.navigate("technology"), measure: ({ research }) => research.done.length + research.queue.length + Number(research.current !== null) },
  industry: { show: (_, ui) => ui.openCapital("build", "estate"), measure: (campaign) => levelsIn(campaign, (category) => category === "agricultural" || category === "industrial") },
  trade: { show: (campaign, ui) => ui.draftRoute(newDraft(campaign)), measure: ({ trade }) => trade.routes.length },
  expansion: { show: (_, ui) => ui.navigate("exploration"), measure: (campaign) => campaign.exploration.expeditions.length + citiesOf(campaign, campaign.realm.playerId).length },
  dynasty: { show: (_, ui) => ui.openDynasty("succession"), measure: (_, ui) => Number(ui.view === "dynasty") },
  politics: { show: (_, ui) => ui.openDiplomacy("courts"), measure: ({ realm }) => foreignKingdoms(realm).filter(({ id }) => haveContact(realm, realm.playerId, id)).length + activeTreaties(realm, realm.playerId).length },
};
/** Temps laissé pour lire la réussite avant la leçon suivante. */
const PRAISE_TIME = 3_600;

/** Une leçon à la fois, que l'on pratique, passe ou ferme. `instead` prend sa place tant qu'elle n'est pas réussie. */
export function LessonGuide({ id, instead }: { id: LessonId; instead: ReactNode }) {
  const { campaign, act } = useCampaign();
  const ui = useGameUi();
  const { show, measure } = PRACTICE[id];
  const value = measure(campaign, ui);
  const [start] = useState(value);
  const [isDone, setDone] = useState(false);
  if (!isDone && value > start) setDone(true);
  useEffect(() => {
    if (!isDone) return;
    const timer = setTimeout(() => act({ kind: "lessonDone", id }), PRAISE_TIME);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `act` change à chaque jour ; le délai ne doit pas repartir.
  }, [isDone, id]);
  if (instead && !isDone) return instead;
  const { guide } = mentorTexts;
  const { title, text, show: open, done } = mentorTexts.lessons[id];
  const rank = LESSON_IDS.indexOf(id) + 1;
  return (
    <Tip
      title={title} text={text} show={open} label={guide.label} progress={guide.step(rank, LESSON_IDS.length)} isLast={rank === LESSON_IDS.length} success={isDone ? done : null}
      onShow={() => show(campaign, ui)} onNext={() => act({ kind: "lessonDone", id })} onStop={() => act({ kind: "lessons", on: false })}
    />
  );
}
