"use client";

import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { weeksFor } from "@/core/calendar";
import { daysOfLevel, stageOf } from "@/core/capital";
import { OBJECTIVES, decreeDefinition, eventDefinition } from "@/core/economy";
import type { CapitalLevel, JournalTopic } from "@/core/types";
import { formatAmount, formatChange, formatNumber, formatSigned, t } from "@/i18n";
import { describeAmounts, describeRefusal } from "@/i18n/capitalTexts";
import { describeChoice, describeDecreeRefusal } from "@/i18n/describeEconomy";
import { courtTexts } from "@/i18n/courtTexts";
import { mentorTexts } from "@/i18n/mentorTexts";
import { describeEntry } from "@/i18n/describeAnnals";
import { describeLivingRefusal, describeNote } from "@/i18n/describeLiving";
import { describeNews } from "@/i18n/describeRealm";
import { describeRoyalAct, describeRoyalRefusal } from "@/i18n/describeRoyalActs";
import { describeStateAct, describeStateRefusal } from "@/i18n/describeStateActs";
import { useCampaign } from "@/state/CampaignProvider";
import { LASTING_NOTICES, isMinor, type Notice, type NoticeContent } from "@/state/campaignReducer";
import { useGameUi } from "@/state/GameUiProvider";

const VISIBLE_FOR = 6_500;

/** Annonces du jeu : ordre accepté ou refusé, semaine close, chantier achevé. */
export function Notices() {
  const { notices, dismissNotice } = useCampaign();
  return (
    <section className="notices" aria-label={t.notices.label} aria-live="polite">
      <Digest notices={notices.filter(({ content }) => isMinor(content))} onDismiss={dismissNotice} />
      {notices.filter(({ content }) => !isMinor(content)).map((notice) => <NoticeCard key={notice.id} notice={notice} onDismiss={dismissNotice} />)}
    </section>
  );
}

/** Nouvelles mineures réunies dans un seul rapport, que le joueur déplie s'il le souhaite. */
function Digest({ notices, onDismiss }: { notices: readonly Notice[]; onDismiss: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  const { digest } = courtTexts;
  const lines = notices.flatMap(({ id, content }) => { const said = describe(content); return said?.text ? [{ id, ...said }] : []; }).toReversed();
  if (lines.length === 0) return null;
  const clear = () => { setOpen(false); notices.forEach(({ id }) => onDismiss(id)); };
  return (
    <div className="notice digest" data-tone="plain">
      <Icon name="chronicle" size={20} />
      <div>
        <button type="button" className="notice-link" aria-expanded={open} onClick={() => setOpen(!open)}>{digest.title(lines.length)}. {open ? digest.close : digest.open}</button>
        {open && <ul>{lines.map(({ id, tone, icon, text }) => <li key={id} data-tone={tone}><Icon name={icon} size={16} />{text}</li>)}</ul>}
      </div>
      <button type="button" className="notice-dismiss" aria-label={digest.clear} onClick={clear}><Icon name="close" size={16} /></button>
    </div>
  );
}

function NoticeCard({ notice: { id, content }, onDismiss }: { notice: Notice; onDismiss: (id: number) => void }) {
  const { navigate, showBriefing, openLink } = useGameUi();
  const isLasting = LASTING_NOTICES.has(content.kind);
  useEffect(() => {
    if (isLasting) return;
    const timer = setTimeout(() => onDismiss(id), VISIBLE_FOR);
    return () => clearTimeout(timer);
  }, [isLasting, onDismiss, id]);

  const description = describe(content);
  if (!description) return null;
  const { tone, icon, text } = description;
  return (
    <div className="notice" data-tone={tone}>
      <Icon name={icon} size={20} />
      <p>
        {text}
        {content.kind === "note" && content.entry.link && (
          <button type="button" className="notice-link" onClick={() => openLink(content.entry.link!)}>
            {t.living.journal.open}
          </button>
        )}
        {content.kind === "realmNews" && (
          <button type="button" className="notice-link" onClick={() => showBriefing(true)}>
            {t.realm.briefing.open}
          </button>
        )}
        {content.kind === "news" && (
          <button type="button" className="notice-link" onClick={() => navigate("chronicle")}>
            {t.dynasty.notices.more}
          </button>
        )}
      </p>
      <button type="button" className="notice-dismiss" aria-label={t.notices.dismiss} onClick={() => onDismiss(id)}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

export const NOTE_ICONS: Readonly<Record<JournalTopic, IconName>> = {
  exploration: "exploration", family: "dynasty", technology: "technology", trade: "trade", covert: "covert", dynasty: "court", realm: "government", city: "capital", industry: "trade",
};

const durationOf = (days: number) => t.capital.duration(weeksFor(days));

function describe(content: NoticeContent): { tone: "good" | "bad" | "plain"; icon: IconName; text: string } | null {
  switch (content.kind) {
    case "ordered": {
      const { order, campaign } = content;
      if (order.kind === "expand") {
        return { tone: "plain", icon: "works", text: t.notices.expanding(durationOf(stageOf((campaign.capital.level + 1) as CapitalLevel).days)) };
      }
      const { name } = t.buildings[order.type];
      if (order.kind === "construct") return { tone: "plain", icon: "works", text: t.notices.started(name, durationOf(daysOfLevel(order.type, 1))) };
      const level = campaign.capital.buildings.find(({ id }) => id === order.buildingId)?.project?.targetLevel ?? 1;
      return { tone: "plain", icon: "works", text: t.notices.upgrading(name, level, durationOf(daysOfLevel(order.type, level))) };
    }
    case "refused": {
      const { order, refusal } = content;
      const name = order.kind === "expand" ? t.capital.growth : t.buildings[order.type].name;
      return { tone: "bad", icon: "alert", text: t.notices.refused(name, describeRefusal(refusal)) };
    }
    case "week": {
      const { reports } = content;
      const balance = reports.reduce((total, { flows }) => total + flows.gold.after - flows.gold.before, 0);
      const people = reports.at(-1)!.population.after - reports[0]!.population.before;
      return {
        tone: balance < 0 || people < 0 ? "bad" : "plain",
        icon: "hourglass",
        text: t.notices.week(reports.length, formatChange("gold", balance), formatSigned(people)),
      };
    }
    case "completed": {
      const { event } = content;
      const text =
        event.kind === "expanded"
          ? t.notices.expanded(event.level, stageOf(event.level).slots)
          : event.kind === "built"
            ? t.notices.built(t.buildings[event.type].name)
            : t.notices.upgraded(t.buildings[event.type].name, event.level);
      return { tone: "good", icon: "check", text };
    }
    case "objective": {
      const { reward } = OBJECTIVES.find(({ id }) => id === content.id)!;
      return { tone: "good", icon: "check", text: t.notices.objective(t.economy.objectives[content.id].title, describeAmounts(reward)) };
    }
    case "traded": {
      const { trade, total } = content;
      const say = trade.side === "buy" ? t.notices.bought : t.notices.sold;
      return {
        tone: "good",
        icon: "trade",
        text: say(formatAmount(trade.good, trade.quantity), t.resources[trade.good].name.toLowerCase(), formatNumber(total)),
      };
    }
    case "tradeRefused":
      return { tone: "bad", icon: "alert", text: t.economy.tradeRefusals[content.refusal] };
    case "decreed":
      return { tone: "good", icon: "court", text: t.notices.decreed(t.economy.modifiers[content.id], t.economy.weeks(decreeDefinition(content.id).weeks)) };
    case "decreeRefused":
      return { tone: "bad", icon: "alert", text: t.notices.refused(t.economy.modifiers[content.id], describeDecreeRefusal(content.refusal)) };
    case "answered": {
      const choice = eventDefinition(content.event).choices.find(({ id }) => id === content.choice)!;
      return { tone: "plain", icon: "court", text: t.notices.answered(t.economy.events[content.event].title, describeChoice(choice).join(". ")) };
    }
    case "answerRefused":
      return { tone: "bad", icon: "alert", text: t.economy.event.unaffordable(describeAmounts(content.missing)) };
    case "migrated":
      return { tone: "plain", icon: "works", text: t.notices.migrated(content.seed) };
    case "converted":
      return { tone: "plain", icon: "works", text: (content.isSaved ? t.notices.converted : t.notices.convertedUnsaved)(content.seed) };
    case "news": {
      const { title, text } = describeEntry(content.campaign, content.entry);
      const { kind, detail } = content.entry;
      return { tone: kind === "death" || kind === "ailing" || (kind === "tale" && detail?.endsWith("|lose")) ? "bad" : "good", icon: "court", text: `${title}. ${text}` };
    }
    case "royal":
      return { tone: content.luck === "lose" ? "bad" : content.luck === "win" ? "good" : "plain", icon: "court", text: describeRoyalAct(content.before, content.act, content.luck) };
    case "royalRefused":
      return { tone: "bad", icon: "alert", text: describeRoyalRefusal(content.before.dynasty, content.refusal) };
    case "realmNews": {
      const { item, campaign } = content;
      return { tone: item.tone, icon: item.topic === "military" ? "war" : item.topic === "diplomacy" ? "diplomacy" : "government", text: describeNews(campaign, item) };
    }
    case "state": {
      const said = describeStateAct(content.before, content.act, content.outcome);
      return said && { ...said, icon: said.tone === "bad" ? "alert" : "check" };
    }
    case "stateRefused":
      return { tone: "bad", icon: "alert", text: describeStateRefusal(content.campaign, content.refusal) };
    case "livingRefused":
      return { tone: "bad", icon: "alert", text: describeLivingRefusal(content.refusal) };
    case "note": {
      const { entry, campaign } = content;
      return { tone: entry.tone, icon: NOTE_ICONS[entry.topic], text: describeNote(campaign, entry) ?? "" };
    }
    case "enlarged":
      return { tone: "plain", icon: "map", text: courtTexts.enlarged };
    case "revived":
      return { tone: "plain", icon: "map", text: mentorTexts.revived };
    case "deepened":
      return { tone: "plain", icon: "ages", text: mentorTexts.deepened };
    case "enlivened":
      return { tone: "plain", icon: "chronicle", text: mentorTexts.enlivened };
    case "modernised":
      return { tone: "plain", icon: "capital", text: mentorTexts.modernised };
    case "awakened":
      return { tone: "plain", icon: "hourglass", text: t.notices.awakened };
    case "stood":
      return { tone: "plain", icon: "hourglass", text: t.notices.stood };
    case "halted":
      return { tone: "plain", icon: "pause", text: t.notices.halted };
    case "renewed":
      return { tone: "plain", icon: "court", text: t.notices.renewed };
    case "notSaved":
      return { tone: "bad", icon: "alert", text: t.notices.notSaved };
  }
}
