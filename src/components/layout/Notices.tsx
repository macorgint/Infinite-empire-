"use client";

import { useEffect } from "react";
import { Icon } from "@/components/ui/Icon";
import { daysOfLevel, stageOf } from "@/core/capital";
import type { CapitalLevel } from "@/core/types";
import { t } from "@/i18n";
import { describeRefusal } from "@/i18n/capitalTexts";
import { useCampaign, type Notice, type NoticeContent } from "@/state/CampaignProvider";

const VISIBLE_FOR = 6_500;

/** Annonces du jeu : ordre accepté ou refusé, chantier achevé. */
export function Notices() {
  const { notices, dismissNotice } = useCampaign();
  return (
    <section className="notices" aria-label={t.notices.label} aria-live="polite">
      {notices.map((notice) => (
        <NoticeCard key={notice.id} notice={notice} onDismiss={dismissNotice} />
      ))}
    </section>
  );
}

function NoticeCard({ notice: { id, content }, onDismiss }: { notice: Notice; onDismiss: (id: number) => void }) {
  // La mise à jour d'une ancienne partie reste affichée jusqu'à ce que le joueur l'ait lue.
  const isLasting = content.kind === "migrated" || content.kind === "notSaved";
  useEffect(() => {
    if (isLasting) return;
    const timer = setTimeout(() => onDismiss(id), VISIBLE_FOR);
    return () => clearTimeout(timer);
  }, [isLasting, onDismiss, id]);

  const { tone, icon, text } = describe(content);
  return (
    <div className="notice" data-tone={tone}>
      <Icon name={icon} size={20} />
      <p>{text}</p>
      <button type="button" aria-label={t.notices.dismiss} onClick={() => onDismiss(id)}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

function describe(content: NoticeContent): { tone: "good" | "bad" | "plain"; icon: "check" | "alert" | "works"; text: string } {
  switch (content.kind) {
    case "ordered": {
      const { order, campaign } = content;
      if (order.kind === "expand") {
        return { tone: "plain", icon: "works", text: t.notices.expanding(stageOf((campaign.capital.level + 1) as CapitalLevel).days) };
      }
      const { name } = t.buildings[order.type];
      if (order.kind === "construct") return { tone: "plain", icon: "works", text: t.notices.started(name, daysOfLevel(order.type, 1)) };
      const level = campaign.capital.buildings.find(({ id }) => id === order.buildingId)?.project?.targetLevel ?? 1;
      return { tone: "plain", icon: "works", text: t.notices.upgrading(name, level, daysOfLevel(order.type, level)) };
    }
    case "refused": {
      const { order, refusal } = content;
      const name = order.kind === "expand" ? t.capital.growth : t.buildings[order.type].name;
      return { tone: "bad", icon: "alert", text: t.notices.refused(name, describeRefusal(refusal)) };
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
    case "migrated":
      return { tone: "plain", icon: "works", text: t.notices.migrated(content.seed) };
    case "notSaved":
      return { tone: "bad", icon: "alert", text: t.notices.notSaved };
  }
}
