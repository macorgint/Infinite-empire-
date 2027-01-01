"use client";

import { Rich } from "@/components/text/Rich";
import { Icon } from "@/components/ui/Icon";
import { managementOf } from "@/core/territory";
import type { ProvinceId } from "@/core/types";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";

/** Dit d'emblée ce que le joueur peut faire de la province. */
export function ManagementNotice({ landId }: { landId: ProvinceId }) {
  const { campaign } = useCampaign();
  const management = managementOf(landId, campaign);
  const { title, text } = t.management[management];
  const isOwn = campaign.realm.lands[landId]?.ownerId === campaign.realm.playerId;
  return (
    <div className="management" data-own={isOwn}>
      <Icon name={isOwn ? "capital" : "lock"} size={22} />
      <p>
        <strong><Rich text={title} plain /></strong>
        {text}
      </p>
    </div>
  );
}
