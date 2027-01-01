"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { weeksFor } from "@/core/calendar";
import type { ResourceAmounts } from "@/core/types";
import { formatAmount, t } from "@/i18n";
import { amountEntries } from "@/i18n/capitalTexts";
import { useCampaign } from "@/state/CampaignProvider";

/** Coût d'un chantier ; ce que l'empire ne peut pas payer est signalé. */
export function CostList({ cost, days }: { cost: ResourceAmounts; days: number }) {
  const { stocks } = useCampaign().campaign;
  return (
    <ul className="cost" aria-label={t.capital.cost}>
      {amountEntries(cost).map(([id, amount]) => (
        <li key={id} data-resource={id} data-short={stocks[id] < amount}>
          <Icon name={id} size={17} />
          <span className="visually-hidden">{t.resources[id].name}</span>
          {formatAmount(id, amount)}
        </li>
      ))}
      <li className="cost-days"><Rich text={t.capital.duration(weeksFor(days))} /></li>
    </ul>
  );
}
