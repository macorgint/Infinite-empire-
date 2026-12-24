"use client";

import { useEffect } from "react";
import { ObjectiveMeter, useObjectives } from "@/components/economy/ObjectiveList";
import { Icon } from "@/components/ui/Icon";
import { createBriefing } from "@/core/dynasty";
import { listAdvice, recentNews } from "@/core/realm";
import { t } from "@/i18n";
import { describeAlert } from "@/i18n/describeEconomy";
import { describeEntry, describeMatter, describeSeason, nameOf } from "@/i18n/describeDynasty";
import { describeAdvice, describeNews } from "@/i18n/describeRealm";
import { returnsAfterAbsence, saveVisit } from "@/services/visitStorage";
import { useCampaign } from "@/state/CampaignProvider";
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
  text?: string;
  urgent: boolean;
  open: () => void;
}

function Lines({ lines }: { lines: readonly Line[] }) {
  return (
    <ul className="matters">
      {lines.map(({ key, topic, title, text: about, urgent, open }) => (
        <li key={key} data-urgent={urgent}>
          <button type="button" onClick={open}><strong>{title}</strong><span><b className="topic">{topic}.</b> {about}</span><em>{text.go}</em></button>
        </li>
      ))}
    </ul>
  );
}

/** Le rapport impérial : l'urgent d'abord, puis les occasions et les nouvelles. */
function Briefing({ onClose }: { onClose: () => void }) {
  const { campaign, dynasty, ruler } = useDynasty();
  const { alerts } = useCampaign();
  const { openDynasty, openEconomy, follow } = useGameUi();
  const [goal] = useObjectives();
  const { matters, news } = createBriefing(campaign);
  const { adviceTopics, briefing: labels } = t.realm;
  const advice = listAdvice(campaign).map((entry): Line & { isIdea: boolean } => ({
    key: [entry.id, entry.kingdomId, entry.landId, entry.factionId, entry.armyId].join("-"), topic: adviceTopics[entry.topic], ...describeAdvice(campaign, entry), urgent: entry.urgency === 3,
    isIdea: entry.urgency === 1, open: () => follow(entry.target),
  }));
  const urgent: readonly Line[] = [
    ...alerts.filter(({ severity }) => severity !== "notice").map((alert): Line => ({ key: alert.id + (alert.resource ?? ""), topic: adviceTopics.economy, title: describeAlert(alert), urgent: alert.severity === "critical", open: () => { onClose(); openEconomy("overview"); } })),
    ...matters.map((matter): Line => ({ key: matter.key, topic: t.views.dynasty.label, ...describeMatter(dynasty, matter), urgent: matter.urgent, open: () => openDynasty(matter.tab) })),
    ...advice.filter(({ isIdea }) => !isIdea),
  ].toSorted((a, b) => Number(b.urgent) - Number(a.urgent));
  const ideas = advice.filter(({ isIdea }) => isIdea);
  const events = [
    ...recentNews(campaign, 18, 8).map((item) => ({ key: item.id, week: item.week, title: describeNews(campaign, item) })),
    ...news.map((entry) => ({ key: entry.id, week: entry.week, title: describeEntry(dynasty, entry).title })),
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
          {urgent.length === 0 ? <p>{labels.calm}</p> : <Lines lines={urgent.slice(0, SHOWN)} />}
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
          {events.length === 0 ? <p className="note">{labels.noNews}</p> : (
            <ul className="moments">{events.map(({ key, week, title }) => <li key={key}><small>{describeSeason(week)}</small><strong>{title}</strong></li>)}</ul>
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
