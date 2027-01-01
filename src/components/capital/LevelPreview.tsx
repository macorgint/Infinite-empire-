"use client";

import { Rich } from "@/components/text/Rich";
import { previewLevel } from "@/core/economy";
import type { BuildingType } from "@/core/types";
import { formatChange, t } from "@/i18n";
import { amountEntries } from "@/i18n/capitalTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { Icon } from "@/components/ui/Icon";

/** Ce qu'un niveau de plus changerait chaque semaine, bonus et entretien compris. */
export function LevelPreview({ type, buildingId }: { type: BuildingType; buildingId: string | null }) {
  const { campaign, plan } = useCampaign();
  const changes = amountEntries(previewLevel(campaign, type, buildingId, plan));
  if (changes.length === 0) return <p className="note"><Rich text={t.economy.noPreview} /></p>;
  return (
    <div className="level-preview">
      <p><Rich text={t.economy.preview} /></p>
      <ul>
        {changes.map(([id, amount]) => (
          <li key={id} data-trend={amount < 0 ? "down" : "up"}>
            <Icon name={id} size={16} />
            {formatChange(id, amount)} <span className="visually-hidden">{t.resources[id].name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
