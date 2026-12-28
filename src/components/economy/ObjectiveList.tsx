"use client";

import { Rich } from "@/components/text/Rich";
import { Meter } from "@/components/ui/Meter";
import { OBJECTIVES, activeObjectives, type ObjectiveDefinition } from "@/core/economy";
import { formatNumber, t } from "@/i18n";
import { describeAmounts } from "@/i18n/capitalTexts";
import { useCampaign } from "@/state/CampaignProvider";

/** Avancement d'un objectif, sans jamais dépasser sa cible. */
export function useObjectives() {
  const { campaign, plan } = useCampaign();
  return activeObjectives(campaign).map((objective) => ({ objective, value: Math.min(objective.target, Math.floor(objective.measure(campaign, plan))) }));
}

export function ObjectiveMeter({ objective: { id, target }, value }: { objective: ObjectiveDefinition; value: number }) {
  return (
    <Meter label={t.economy.objectives[id].title} value={value} max={target} display={`${formatNumber(value)} / ${formatNumber(target)}`} tone="gold" />
  );
}

/** Objectifs en cours, puis ceux déjà atteints. */
export function ObjectiveList() {
  const { completed } = useCampaign().campaign.economy;
  const { objectives, tiers, overview } = t.economy;
  return (
    <>
      <ul className="objectives">
        {useObjectives().map(({ objective, value }) => (
          <li key={objective.id}>
            <span className="objective-tier"><Rich text={tiers[objective.tier]} plain /></span>
            <ObjectiveMeter objective={objective} value={value} />
            <p><Rich text={objectives[objective.id].text} /></p>
            <p className="note"><Rich text={overview.reward(describeAmounts(objective.reward))} /></p>
          </li>
        ))}
      </ul>
      {completed.length > 0 && (
        <details className="disclosure">
          <summary>{overview.achieved(completed.length, OBJECTIVES.length)}</summary>
          <ul className="achieved">
            {completed.map((id) => (
              <li key={id}>
                <strong><Rich text={objectives[id].title} plain /></strong> {objectives[id].text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
