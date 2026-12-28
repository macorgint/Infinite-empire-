"use client";

import { Rich } from "@/components/text/Rich";
import { Choices } from "@/components/realm/parts";
import { Meter } from "@/components/ui/Meter";
import { AIMS, FIELD_OF, PLAYSTYLES, aimProgress } from "@/core/aims";
import type { Aim, Playstyle } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { aimSubject } from "@/i18n/aimTexts";
import { describeAmounts, list } from "@/i18n/capitalTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const text = t.living.aims;

function AimMeter({ aim }: { aim: Aim }) {
  const { campaign } = useCampaign();
  const { value, target } = aimProgress(campaign, aim);
  return <Meter label={text.kinds[aim.kind].title} value={value} max={target} display={text.progress(formatNumber(value), formatNumber(target))} tone="gold" />;
}

const rewardOf = ({ kind }: Aim) => {
  const { prestige, insight, gain } = AIMS[kind].reward;
  return text.reward(list.format([text.prestige(prestige), ...(insight ? [text.insight(insight)] : []), ...(gain ? [describeAmounts(gain)] : [])]));
};

/** Manière de régner, desseins en cours et desseins accomplis. */
export function AimsSection() {
  const { campaign, act } = useCampaign();
  const { aims } = campaign;
  return (
    <section>
      <h3>{text.title}</h3>
      <p className="note"><Rich text={text.intro} /></p>
      <h4 className="aims-style">{text.style}</h4>
      <Choices label={text.style} options={PLAYSTYLES.map((id) => ({ id, ...text.styles[id] }))} current={aims.style} onChoose={(style: Playstyle) => act({ kind: "style", style })} />
      {aims.active.length === 0 && <p className="note"><Rich text={text.none} /></p>}
      <ul className="objectives aims">
        {aims.active.map((aim) => {
          const subject = aimSubject(campaign, aim.kind, aim.subject);
          return (
            <li key={aim.id}>
              <span className="objective-tier"><Rich text={text.fields[FIELD_OF[aim.kind]]} plain /></span>
              <AimMeter aim={aim} />
              {subject && <strong><Rich text={subject} plain /></strong>}
              <p><Rich text={text.kinds[aim.kind].text} /></p>
              <p className="note"><Rich text={rewardOf(aim)} /></p>
              <button type="button" className="text-button" onClick={() => act({ kind: "dropAim", id: aim.id })}>{text.drop}</button>
            </li>
          );
        })}
      </ul>
      {aims.done.length > 0 && (
        <details className="disclosure">
          <summary>{text.achieved(aims.done.length)}</summary>
          <ul className="achieved">{aims.done.toReversed().map(({ kind, subject, week }, rank) => <li key={rank}><strong>{text.kinds[kind].title}</strong> {[aimSubject(campaign, kind, subject), t.week(week)].filter(Boolean).join(", ")}</li>)}</ul>
        </details>
      )}
    </section>
  );
}

/** Rappel des desseins en cours, dans le panneau du trône. */
export function CurrentAims() {
  const { aims } = useCampaign().campaign;
  const { openDynasty } = useGameUi();
  if (aims.active.length === 0) return null;
  return (
    <section className="panel-section current-aims">
      <h3>{text.title}</h3>
      {aims.active.map((aim) => <AimMeter key={aim.id} aim={aim} />)}
      <button type="button" className="text-button" onClick={() => openDynasty("goals")}>{text.see}</button>
    </section>
  );
}
