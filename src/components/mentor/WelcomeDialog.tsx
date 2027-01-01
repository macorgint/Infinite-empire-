"use client";

import { Rich } from "@/components/text/Rich";
import { useState } from "react";
import { NewGameDialog } from "@/components/difficulty/DifficultyDialog";
import { Dialog } from "@/components/dynasty/Dialog";
import { CourtScene } from "@/components/dynasty/CourtScene";
import { useDynasty } from "@/components/dynasty/useDynasty";
import { mentorTexts } from "@/i18n/mentorTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useWorld } from "@/state/WorldProvider";
import { LanguageChoice } from "./LanguageChoice";

const { welcome: text } = mentorTexts;

/** Premier écran d'une partie neuve : qui l'on est, ce que l'on peut faire, puis le niveau et le choix d'être guidé ou non. */
export function WelcomeDialog() {
  return useCampaign().campaign.mentor.welcomed ? null : <Welcome />;
}

function Welcome() {
  const { act } = useCampaign();
  const { ruler } = useDynasty();
  // Le niveau se choisit une fois : ici à la première visite, ou dans la fenêtre du monde pour une nouvelle partie.
  const { difficulty } = useWorld();
  const [lessons, setLessons] = useState<boolean | null>(null);
  const enter = (withLessons: boolean) => (difficulty ? act({ kind: "welcome", lessons: withLessons }) : setLessons(withLessons));
  if (lessons !== null) return <NewGameDialog back={text.back} onBack={() => setLessons(null)} onBegin={(level) => { act({ kind: "beginAt", difficulty: level }); act({ kind: "welcome", lessons }); }} />;
  return (
    <Dialog className="welcome" labelledBy="welcome-title" onClose={() => enter(false)}>
      <CourtScene people={[ruler]} tone="good" />
      <div className="event-body">
        <h2 id="welcome-title">{text.title}</h2>
        <p><strong>{text.lead}</strong></p>
        <p><Rich text={text.text} /></p>
        <p><Rich text={text.path} /></p>
        <LanguageChoice label={text.language} />
        <div className="welcome-choices">
          <button type="button" className="action" onClick={() => enter(true)}>{text.learn}</button>
          <button type="button" className="text-button" onClick={() => enter(false)}>{text.alone}</button>
        </div>
      </div>
    </Dialog>
  );
}
