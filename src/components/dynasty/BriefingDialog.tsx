"use client";

import { Rich } from "@/components/text/Rich";
import { useEffect } from "react";
import { ObjectiveMeter, useObjectives } from "@/components/economy/ObjectiveList";
import { useCounsel } from "@/components/advisor/useCounsel";
import { Icon } from "@/components/ui/Icon";
import { createBriefing } from "@/core/dynasty";
import { recentNews } from "@/core/realm";
import { t } from "@/i18n";
import { counselTexts } from "@/i18n/counselTexts";
import { describeEntry } from "@/i18n/describeAnnals";
import { describeSeason, nameOf } from "@/i18n/describeDynasty";
import { describeNews } from "@/i18n/describeRealm";
import { returnsAfterAbsence, saveVisit } from "@/services/visitStorage";
import { useGameUi } from "@/state/GameUiProvider";
import { CourtScene } from "./CourtScene";
import { Dialog } from "./Dialog";
import { useDynasty } from "./useDynasty";

const { briefing: text } = t.dynasty;

/** Rapport impérial : proposé au joueur qui revient après une absence, et consultable à tout moment. */
export function BriefingDialog() {
  const { briefingOpen, showBriefing } = useGameUi();
  const { week } = useDynasty();
  const hasStarted = week > 0;

  useEffect(() => {
    const greet = () => {
      if (document.visibilityState === "visible" && returnsAfterAbsence() && hasStarted) showBriefing(true);
      saveVisit();
    };
    greet();
    document.addEventListener("visibilitychange", greet);
    return () => document.removeEventListener("visibilitychange", greet);
    // Une seule visite par ouverture de la page ; ensuite, seul le retour sur l'onglet compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return briefingOpen ? <Briefing onClose={() => showBriefing(false)} /> : null;
}

/** Lignes montrées d'emblée ; le reste se déplie. */
const SHOWN = 5;

interface Line {
  key: string;
  topic: string;
  title: string;
  text: string;
  go: string;
  urgent: boolean;
  open: () => void;
}

function Lines({ lines }: { lines: readonly Line[] }) {
  return (
    <ul className="matters">
      {lines.map(({ key, topic, title, text: about, go, urgent, open }) => (
        <li key={key} data-urgent={urgent}>
          <button type="button" onClick={open}><strong><Rich text={title} plain /></strong><span><b className="topic">{topic}.</b> {about}</span><em><Rich text={go} plain /></em></button>
        </li>
      ))}
    </ul>
  );
}

/** Le rapport impérial : l'urgent d'abord, puis les occasions et les nouvelles. */
function Briefing({ onClose }: { onClose: () => void }) {
  const { campaign, dynasty, ruler } = useDynasty();
  const [goal] = useObjectives();
  const { news } = createBriefing(campaign);
  const { briefing: labels } = t.realm;
  // Le rapport répète ce que dit le Conseil impérial : une seule liste, un seul avis.
  const counsel = useCounsel().map((line): Line & { isIdea: boolean } => ({
    key: line.key, topic: counselTexts.advisors[line.advisor].name, title: line.title, text: line.text || line.why, go: line.go, urgent: line.severity === "urgent", isIdea: line.severity === "opportunity" || line.severity === "development",
    open: () => { onClose(); line.open(); },
  }));
  const urgent = counsel.filter(({ isIdea }) => !isIdea);
  const ideas = counsel.filter(({ isIdea }) => isIdea);
  const events = [
    ...recentNews(campaign, 18, 8).map((item) => ({ key: item.id, week: item.week, title: describeNews(campaign, item) })),
    ...news.map((entry) => ({ key: entry.id, week: entry.week, title: describeEntry(campaign, entry).title })),
  ].toSorted((a, b) => b.week - a.week);
  return (
    <Dialog className="briefing" labelledBy="briefing-title" onClose={onClose}>
      <CourtScene people={[ruler]} tone="good" />
      <div className="event-body">
        <header data-category="court">
          <span className="seal"><Icon name="chronicle" size={22} /></span>
          <h2 id="briefing-title">{labels.title}</h2>
        </header>
        <p>{text.greeting(nameOf(dynasty, ruler))} {text.waited}</p>
        <section>
          <h3>{labels.now}</h3>
          {urgent.length === 0 ? <p><Rich text={labels.calm} /></p> : <Lines lines={urgent.slice(0, SHOWN)} />}
          {urgent.length > SHOWN && <details className="disclosure"><summary>{labels.more(urgent.length - SHOWN)}</summary><Lines lines={urgent.slice(SHOWN)} /></details>}
        </section>
        {ideas.length > 0 && (
          <section>
            <h3>{labels.ideas}</h3>
            <Lines lines={ideas.slice(0, 3)} />
            {ideas.length > 3 && <details className="disclosure"><summary>{labels.more(ideas.length - 3)}</summary><Lines lines={ideas.slice(3)} /></details>}
          </section>
        )}
        <section>
          <h3>{labels.since}</h3>
          {events.length === 0 ? <p className="note"><Rich text={labels.noNews} /></p> : (
            <ul className="moments">{events.map(({ key, week, title }) => <li key={key}><small><Rich text={describeSeason(week)} plain /></small><strong><Rich text={title} plain /></strong></li>)}</ul>
          )}
        </section>
        {goal && (
          <section>
            <h3>{text.objective}</h3>
            <ObjectiveMeter {...goal} />
          </section>
        )}
        <button type="button" className="action centered" onClick={onClose}>{text.enter}</button>
      </div>
    </Dialog>
  );
}
