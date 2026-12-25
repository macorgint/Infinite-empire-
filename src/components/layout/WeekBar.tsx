"use client";

import { useEffect, useRef } from "react";
import { ObjectiveMeter, useObjectives } from "@/components/economy/ObjectiveList";
import { Icon } from "@/components/ui/Icon";
import { isWaiting } from "@/core/campaign";
import type { EconomicStatus } from "@/core/economy";
import { t } from "@/i18n";
import { describeAlert } from "@/i18n/describeEconomy";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { Forecast } from "./Forecast";
import { TimeControls } from "./TimeControls";

export const STATUS_TONE: Readonly<Record<EconomicStatus, "good" | "warning" | "critical">> = {
  waterCrisis: "critical",
  foodShortage: "critical",
  emptyTreasury: "critical",
  unrest: "warning",
  deficit: "warning",
  strained: "warning",
  stable: "good",
  prosperous: "good",
};

/** Le cycle du jeu, toujours sous la main : le temps, l'état de l'empire et la prévision. */
export function WeekBar() {
  const { campaign, alerts, status, date, endWeek, skipWeeks } = useCampaign();
  const { forecastOpen, showForecast, postponeEvent, openEconomy, showBriefing } = useGameUi();
  const [goal] = useObjectives();
  const barRef = useRef<HTMLElement>(null);
  const { week: text } = t.economy;
  const tone = STATUS_TONE[status];
  const [reason] = tone === "good" ? [] : alerts;
  const { economy, dynasty } = campaign;
  // Une seule question à la fois : l'événement, puis la succession, puis la décision, puis l'affaire d'État.
  const question = economy.event ? text.answer : dynasty.succession ? text.succeed : dynasty.decision ? text.decide : text.counsel;

  useEffect(() => {
    if (!forecastOpen) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !barRef.current?.contains(event.target as Node)) showForecast(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [forecastOpen, showForecast]);

  return (
    <section ref={barRef} className="weekbar" aria-label={text.label}>
      <TimeControls />
      {forecastOpen && <Forecast />}
      <button type="button" className="status" data-tone={tone} onClick={() => openEconomy("overview")}>
        <Icon name={tone === "good" ? "check" : "alert"} size={22} />
        <span className="status-text">
          <span className="visually-hidden">{text.status}: </span>
          <strong>{t.economy.statuses[status].label}</strong>
          <span className="status-reason">{reason ? describeAlert(reason) : t.economy.statuses[status].text}</span>
        </span>
      </button>
      {goal && (
        <div className="weekbar-goal">
          <ObjectiveMeter {...goal} />
        </div>
      )}
      <div className="weekbar-actions">
        <button type="button" className="bar-button forecast-button" aria-expanded={forecastOpen} aria-label={text.forecast} onClick={() => showForecast(!forecastOpen)}>
          <Icon name="omen" size={20} />
          <span>{text.forecast}</span>
        </button>
        <button type="button" className="bar-button briefing-button" aria-label={t.realm.briefing.title} title={t.realm.briefing.title} onClick={() => showBriefing(true)}>
          <Icon name="chronicle" size={20} />
          <span>{t.realm.briefing.open}</span>
        </button>
        {isWaiting(campaign) ? (
          <button type="button" className="end-week" data-waiting="true" onClick={() => postponeEvent(null)}>
            <Icon name="chronicle" size={20} />
            {question}
          </button>
        ) : (
          <>
            <button type="button" className="bar-button skip-button" aria-label={text.skip} title={text.skipHelp} onClick={skipWeeks}>
              <Icon name="forward" size={20} />
              <span>{text.skip}</span>
            </button>
            <button type="button" className="bar-button finish-button" aria-label={text.ending(t.seasons[date.season], date.week)} title={text.ending(t.seasons[date.season], date.week)} onClick={endWeek}>
              <Icon name="hourglass" size={20} />
              <span>{text.end}</span>
            </button>
          </>
        )}
      </div>
    </section>
  );
}
