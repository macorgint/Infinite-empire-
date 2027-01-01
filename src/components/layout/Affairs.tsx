"use client";

import { Rich } from "@/components/text/Rich";
import { useEffect, useRef, useState } from "react";
import { ObjectiveMeter, useObjectives } from "@/components/economy/ObjectiveList";
import { STATUS_TONE } from "@/components/economy/statusTone";
import { Icon } from "@/components/ui/Icon";
import { isWaiting } from "@/core/campaign";
import { t } from "@/i18n";
import { counselTexts } from "@/i18n/counselTexts";
import { stageTexts } from "@/i18n/stageTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { Forecast } from "./Forecast";
import { AFFAIR_LEVELS, useAffairs, type Affair } from "./useAffairs";

const { top: text } = stageTexts;

/** Affaires de l'État : un seul bouton dans la barre, et tout ce qui attend rangé par urgence. */
export function Affairs() {
  const [open, setOpen] = useState(false);
  const { forecastOpen, showForecast } = useGameUi();
  const affairs = useAffairs();
  const ref = useRef<HTMLDivElement>(null);
  const urgent = affairs.filter(({ level }) => level === "urgent").length;
  const count = urgent + affairs.filter(({ level }) => level === "attention").length;
  const isOpen = open || forecastOpen;

  useEffect(() => {
    if (!isOpen) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key !== "Escape" : ref.current?.contains(event.target as Node)) return;
      setOpen(false);
      showForecast(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [isOpen, showForecast]);

  return (
    <div ref={ref} className="affairs">
      <button type="button" className="affairs-button" data-urgent={urgent > 0} aria-expanded={isOpen} aria-label={text.affairsLabel(count)} title={text.affairsLabel(count)} onClick={() => { showForecast(false); setOpen(!isOpen); }}>
        <Icon name={urgent > 0 ? "alert" : "chronicle"} size={22} />
        <span>{text.affairs}</span>
        {count > 0 && <em aria-hidden="true">{count}</em>}
      </button>
      {forecastOpen ? <Forecast /> : open && <AffairsPanel affairs={affairs} onClose={() => setOpen(false)} />}
    </div>
  );
}

function AffairsPanel({ affairs, onClose }: { affairs: readonly Affair[]; onClose: () => void }) {
  const { campaign, status, endWeek, skipWeeks, restartGuides, act } = useCampaign();
  const { showForecast, showBriefing, openEconomy, showWindow } = useGameUi();
  const [goal] = useObjectives();
  const { week } = t.economy;
  const blocked = isWaiting(campaign);
  const leave = (act: () => void) => () => {
    onClose();
    act();
  };
  return (
    <div className="affairs-panel" role="dialog" aria-label={text.affairs}>
      <header>
        <h2>{text.affairs}</h2>
        <button type="button" className="round-button" aria-label={t.living.time.close} onClick={onClose}><Icon name="close" size={18} /></button>
      </header>
      <button type="button" className="affairs-status" data-tone={STATUS_TONE[status]} onClick={leave(() => openEconomy("overview"))}>
        <Icon name={STATUS_TONE[status] === "good" ? "check" : "alert"} size={22} />
        <span><strong>{t.economy.statuses[status].label}</strong>{t.economy.statuses[status].text}</span>
      </button>
      {affairs.length === 0 && <p><Rich text={text.calm} /></p>}
      {AFFAIR_LEVELS.map((level) => {
        const group = affairs.filter((affair) => affair.level === level);
        if (group.length === 0) return null;
        const list = <AffairList affairs={group} onOpen={onClose} />;
        return level === "minor" ? (
          <details key={level} className="disclosure"><summary>{text.minor} ({group.length})</summary>{list}</details>
        ) : (
          <section key={level} data-level={level}><h3>{text[level]}</h3>{list}</section>
        );
      })}
      <button type="button" className="text-button" aria-haspopup="dialog" onClick={leave(() => showWindow("advisorOpen", true))}>{counselTexts.more}</button>
      {goal && <ObjectiveMeter {...goal} />}
      <footer>
        <h3>{text.tools}</h3>
        <div className="affairs-tools">
          <button type="button" className="bar-button" onClick={leave(() => showForecast(true))}><Icon name="omen" size={20} />{week.forecast}</button>
          <button type="button" className="bar-button" onClick={leave(() => showBriefing(true))}><Icon name="chronicle" size={20} />{t.realm.briefing.open}</button>
          <button type="button" className="bar-button" title={week.skipHelp} disabled={blocked} onClick={leave(skipWeeks)}><Icon name="forward" size={20} />{week.skip}</button>
          <button type="button" className="bar-button" disabled={blocked} onClick={leave(endWeek)}><Icon name="hourglass" size={20} />{week.end}</button>
          <button type="button" className="bar-button" onClick={leave(() => { restartGuides(); act({ kind: "restartLessons" }); })}><Icon name="court" size={20} />{text.tutorial}</button>
        </div>
      </footer>
    </div>
  );
}

function AffairList({ affairs, onOpen }: { affairs: readonly Affair[]; onOpen: () => void }) {
  return (
    <ul className="affair-list">
      {affairs.map(({ id, icon, title, text: about, open, dismiss }) => (
        <li key={id}>
          <button type="button" className="affair-open" onClick={() => { onOpen(); open(); }}><Icon name={icon} size={20} /><span><strong><Rich text={title} plain /></strong>{about}</span></button>
          <button type="button" className="round-button" aria-label={t.dispatches.dismiss(title)} onClick={dismiss}><Icon name="close" size={16} /></button>
        </li>
      ))}
    </ul>
  );
}
