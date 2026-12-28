"use client";

import { Rich } from "@/components/text/Rich";
import { MYSTERY_STAGES, directionTo, hasReached, mysteryDefinition } from "@/core/exploration";
import type { Mystery, MysteryChoice } from "@/core/types";
import { hexDistance, tileId } from "@/core/world/hex";
import { t } from "@/i18n";
import { describeAmounts, describeBoons } from "@/i18n/capitalTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

const text = t.living.exploration;
const CHOICES: readonly MysteryChoice[] = ["exploit", "preserve", "study"];
const STEPS = MYSTERY_STAGES.slice(1);

/** Les mystères dont on a entendu parler, et ce que l'on en sait aujourd'hui. */
export function MysteriesSection() {
  const { mysteries } = useCampaign().campaign.exploration;
  const heard = mysteries.filter(({ stage }) => stage !== "hidden");
  const untold = mysteries.length - heard.length;
  return (
    <div className="stack">
      <p className="lead"><Rich text={text.mysteryIntro} /></p>
      {heard.map((mystery) => <MysteryCard key={mystery.id} mystery={mystery} />)}
      {untold > 0 && <p className="note"><Rich text={text.untold(untold)} /></p>}
    </div>
  );
}

function MysteryCard({ mystery }: { mystery: Mystery }) {
  const { campaign, act } = useCampaign();
  const { showOnMap } = useGameUi();
  const { atlas } = campaign;
  const { id, siteId, stage, choice } = mystery;
  const told = text.mysteries[id];
  const { tile } = atlas.sites[siteId]!;
  const isLocated = hasReached(mystery, "located");
  return (
    <article className="mystery" data-stage={stage}>
      <header>
        <h3><Rich text={isLocated ? told.name : text.mysteryStages.rumoured} plain /></h3>
        <ol className="mystery-steps" aria-label={text.state}>
          {STEPS.map((step) => <li key={step} data-done={hasReached(mystery, step)} aria-current={step === stage ? "step" : undefined}><Rich text={text.mysteryStages[step]} /></li>)}
        </ol>
      </header>
      <p><Rich text={told.rumour} /></p>
      {/* La distance s'arrondit : une rumeur ne donne pas de coordonnées. */}
      {!isLocated && <p className="note"><Rich text={text.rumourArea(Math.max(5, Math.round(hexDistance(atlas.capitalTile, tile) / 5) * 5), text.compass[directionTo(campaign, tile)])} /></p>}
      {isLocated && <p>{told.located} <button type="button" className="text-button" onClick={() => showOnMap({ kind: "tile", id: tileId(tile) })}>{t.info.showOnMap}</button></p>}
      {hasReached(mystery, "investigated") && <p><Rich text={told.investigated} /></p>}
      {hasReached(mystery, "recovered") && !choice && <p><Rich text={told.recovered} /></p>}
      {choice && <p className="effect">{told.settled[choice]} {describeBoons(mysteryDefinition(id).choices[choice].boons).join(". ")}</p>}
      {text.nextStep[stage] && <p><strong>{text.nextStep[stage]}</strong></p>}
      {stage === "recovered" && (
        <div className="choices" role="group" aria-label={text.decide}>
          {CHOICES.map((option) => {
            const { boons, gain, insight, prestige } = mysteryDefinition(id).choices[option];
            return (
              <button key={option} type="button" onClick={() => act({ kind: "settleMystery", id, choice: option })}>
                <strong><Rich text={told.choices[option].name} plain /></strong>
                <span>{told.choices[option].text}<small><Rich text={[...describeBoons(boons), ...(Object.keys(gain).length > 0 ? [describeAmounts(gain)] : []), `${prestige} ${text.prestige}`, `${insight} ${text.insight}`].join(". ")} plain /></small></span>
              </button>
            );
          })}
        </div>
      )}
    </article>
  );
}
