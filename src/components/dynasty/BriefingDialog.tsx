"use client";

import { useEffect } from "react";
import { ObjectiveMeter, useObjectives } from "@/components/economy/ObjectiveList";
import { Icon } from "@/components/ui/Icon";
import { createBriefing } from "@/core/dynasty";
import { t } from "@/i18n";
import { describeAlert } from "@/i18n/describeEconomy";
import { describeEntry, describeMatter, describeSeason, nameOf } from "@/i18n/describeDynasty";
import { returnsAfterAbsence, saveVisit } from "@/services/visitStorage";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { CourtScene } from "./CourtScene";
import { Dialog } from "./Dialog";
import { useDynasty } from "./useDynasty";

const { briefing: text } = t.dynasty;

/** Rapport royal : proposé au joueur qui revient après une absence, et consultable à tout moment. */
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

function Briefing({ onClose }: { onClose: () => void }) {
  const { campaign, dynasty, ruler } = useDynasty();
  const { alerts } = useCampaign();
  const { openDynasty, openEconomy } = useGameUi();
  const [goal] = useObjectives();
  const { matters, news } = createBriefing(campaign);
  const [alert] = alerts.filter(({ severity }) => severity !== "notice");
  return (
    <Dialog className="briefing" labelledBy="briefing-title" onClose={onClose}>
      <CourtScene people={[ruler]} tone="good" />
      <div className="event-body">
        <header data-category="court">
          <span className="seal"><Icon name="chronicle" size={22} /></span>
          <h2 id="briefing-title">{text.title}</h2>
        </header>
        <p>{text.greeting(nameOf(dynasty, ruler))} {text.waited}</p>
        <section>
          <h3>{text.matters}</h3>
          {matters.length === 0 && !alert ? <p>{text.calm}</p> : (
            <ul className="matters">
              {alert && (
                <li data-urgent="true">
                  <button type="button" onClick={() => { onClose(); openEconomy("overview"); }}><strong>{describeAlert(alert)}</strong><em>{text.go}</em></button>
                </li>
              )}
              {matters.map((matter) => {
                const { title, text: about } = describeMatter(dynasty, matter);
                return (
                  <li key={matter.key} data-urgent={matter.urgent}>
                    <button type="button" onClick={() => openDynasty(matter.tab)}><strong>{title}</strong><span>{about}</span><em>{text.go}</em></button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        {news.length > 0 && (
          <section>
            <h3>{text.news}</h3>
            <ul className="moments">
              {news.toReversed().map((entry) => (
                <li key={entry.id}><small>{describeSeason(entry.week)}</small><strong>{describeEntry(dynasty, entry).title}</strong></li>
              ))}
            </ul>
          </section>
        )}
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
