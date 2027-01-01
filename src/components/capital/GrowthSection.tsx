"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { weekOf } from "@/core/calendar";
import { CAPITAL_STAGES, checkExpansion, isMet, priceOfStage } from "@/core/capital";
import type { Campaign } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { describeRequirement } from "@/i18n/capitalTexts";
import { nameById } from "@/i18n/describeDynasty";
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
          {CAPITAL_STAGES.map((stage) => {
            const { level, slots, housing, days, requires } = stage;
            const { name, description } = t.capitalStages[level];
            const isNext = level === capital.level + 1;
            return (
              <li key={level} data-state={level < capital.level ? "reached" : level === capital.level ? "current" : isNext ? "next" : "later"}>
                <span className="stage-level">{level}</span>
                <div>
                  <h4><Rich text={name} plain /></h4>
                  <p><Rich text={description} /></p>
                  <ul className="effects">
                    <li><Rich text={t.capital.opensSlots(slots)} /></li>
                    <li><Rich text={t.capital.houses(formatNumber(housing))} /></li>
                  </ul>
                  {level === capital.level && <p className="stage-state"><Rich text={t.capital.current} /></p>}
                  {level > capital.level && (
                    <ul className="requirements" aria-label={t.capital.requires}>
                      {requires.map((requirement) => {
                        const text = describeRequirement(requirement);
                        const met = isMet(requirement, campaign);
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
                        <CostList cost={priceOfStage(campaign, stage)} days={days} />
                        <OrderButton label={t.capital.expand(level)} refusal={checkExpansion(campaign)} onOrder={expand} />
                      </>
                    ))}
                </div>
              </li>
            );
          })}
        </ol>
        {capital.level === CAPITAL_STAGES.length && <p className="note"><Rich text={t.capital.topLevel} /></p>}
      </section>
      <section className="tablet-inset">
        <h3>{t.capital.monument}</h3>
        <p className="inset-title"><Rich text={t.capital.monumentName} /></p>
        <p><Rich text={describeMonument(campaign)} /></p>
      </section>
    </div>
  );
}

/** Le monument naît d'une décision royale : son état se lit dans l'histoire de la dynastie. */
function describeMonument({ dynasty, day }: Campaign): string {
  const { monumentStates } = t.capital;
  const raised = dynasty.chronicle.findLast(({ kind, detail }) => kind === "decision" && detail?.startsWith("monumentDone/"));
  if (raised) return monumentStates.raised(nameById(dynasty, dynasty.reigns.find(({ id }) => id === raised.reignId)!.rulerId));
  const works = dynasty.followUps.find(({ id }) => id === "monumentDone");
  return works ? monumentStates.building(t.economy.weeks(Math.max(1, works.week - weekOf(day)))) : monumentStates.none;
}
