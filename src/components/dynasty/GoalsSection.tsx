"use client";

import { Rich } from "@/components/text/Rich";
import { AimsSection } from "@/components/aims/AimsSection";
import { Meter } from "@/components/ui/Meter";
import { DYNASTY_OBJECTIVES, activeDynastyObjectives, type DynastyObjective } from "@/core/dynasty";
import { formatNumber, t } from "@/i18n";
import { describeAmounts, list } from "@/i18n/capitalTexts";
import { useDynasty } from "./useDynasty";

const { goals: text } = t.dynasty;

const describeReward = ({ experience, prestige, gain }: DynastyObjective["reward"]) =>
  text.reward(list.format([
    ...(experience ? [text.experience(experience)] : []), ...(prestige ? [text.prestige(prestige)] : []), ...(gain ? [describeAmounts(gain)] : []),
  ]));

/** Un objectif par horizon : maintenant, ce règne, la dynastie, les générations. */
export function GoalsSection() {
  const { campaign, dynasty } = useDynasty();
  const active = activeDynastyObjectives(campaign);
  const achieved = dynasty.completed.map((key) => DYNASTY_OBJECTIVES.find(({ id }) => id === key.split("@")[0])!);
  return (
    <div className="stack">
    <AimsSection />
    <section>
      <h3>{text.title}</h3>
      {active.length === 0 && <p><Rich text={text.all} /></p>}
      <ul className="objectives">
        {active.map((objective) => {
          const { id, tier, target, measure, reward } = objective;
          const value = Math.min(target, Math.floor(measure(campaign)));
          return (
            <li key={id}>
              <span className="objective-tier">{t.dynasty.tiers[tier]}</span>
              <Meter label={t.dynasty.objectives[id].title} value={value} max={target} display={`${formatNumber(value)} / ${formatNumber(target)}`} tone="gold" />
              <p><Rich text={t.dynasty.objectives[id].text} /></p>
              <p className="note"><Rich text={describeReward(reward)} /></p>
            </li>
          );
        })}
      </ul>
      {achieved.length > 0 && (
        <details className="disclosure">
          <summary>{text.achieved(achieved.length)}</summary>
          <ul className="achieved">
            {achieved.map(({ id }, index) => (
              <li key={index}>
                <strong>{t.dynasty.objectives[id].title}</strong> {t.dynasty.objectives[id].text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
    </div>
  );
}
