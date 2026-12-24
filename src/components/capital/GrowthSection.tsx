"use client";

import { Icon } from "@/components/ui/Icon";
import { Meter } from "@/components/ui/Meter";
import { CAPITAL_STAGES, checkExpansion, isMet } from "@/core/capital";
import { MONUMENT } from "@/data/mock/realm";
import { formatNumber, t } from "@/i18n";
import { describeRequirement } from "@/i18n/capitalTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { CostList } from "./CostList";
import { OrderButton } from "./OrderButton";
import { ProjectProgress } from "./ProjectProgress";

/** Étapes de croissance de la capitale, puis monument royal. */
export function GrowthSection() {
  const { campaign, expand } = useCampaign();
  const { capital } = campaign;
  return (
    <div className="split">
      <section>
        <h3>{t.capital.growth}</h3>
        <ol className="stages">
          {CAPITAL_STAGES.map(({ level, slots, housing, cost, days, requires }) => {
            const { name, description } = t.capitalStages[level];
            const isNext = level === capital.level + 1;
            return (
              <li key={level} data-state={level < capital.level ? "reached" : level === capital.level ? "current" : isNext ? "next" : "later"}>
                <span className="stage-level">{level}</span>
                <div>
                  <h4>{name}</h4>
                  <p>{description}</p>
                  <ul className="effects">
                    <li>{t.capital.opensSlots(slots)}</li>
                    <li>{t.capital.houses(formatNumber(housing))}</li>
                  </ul>
                  {level === capital.level && <p className="stage-state">{t.capital.current}</p>}
                  {level > capital.level && (
                    <ul className="requirements" aria-label={t.capital.requires}>
                      {requires.map((requirement) => {
                        const text = describeRequirement(requirement);
                        const met = isMet(requirement, capital);
                        return (
                          <li key={text} data-met={met}>
                            <Icon name={met ? "check" : "lock"} size={16} />
                            {text}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {isNext &&
                    (capital.expansion ? (
                      <ProjectProgress label={t.capital.growth} project={capital.expansion} />
                    ) : (
                      <>
                        <CostList cost={cost} days={days} />
                        <OrderButton label={t.capital.expand(level)} refusal={checkExpansion(campaign)} onOrder={expand} />
                      </>
                    ))}
                </div>
              </li>
            );
          })}
        </ol>
        {capital.level === CAPITAL_STAGES.length && <p className="note">{t.capital.topLevel}</p>}
      </section>
      <section className="tablet-inset">
        <h3>{t.capital.monument}</h3>
        <p className="inset-title">{MONUMENT.name}</p>
        <p>{MONUMENT.description}</p>
        <Meter label={t.capital.progress} value={MONUMENT.progress} max={100} display={`${MONUMENT.progress}%`} tone="gold" />
        <p className="note">{t.capital.seasonsLeft(MONUMENT.seasonsLeft)}</p>
      </section>
    </div>
  );
}
