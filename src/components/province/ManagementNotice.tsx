"use client";

import { Icon } from "@/components/ui/Icon";
import { managementOf } from "@/core/territory";
import type { Province } from "@/core/types";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";

/** Dit d'emblée si le joueur contrôle la province. */
export function ManagementNotice({ province }: { province: Province }) {
  const management = managementOf(province, useCampaign().campaign);
  const { title, text } = t.management[management];
  const isOwn = management === "capital" || management === "controlled";
  return (
    <div className="management" data-own={isOwn}>
      <Icon name={isOwn ? "capital" : "lock"} size={22} />
      <p>
        <strong>{title}</strong>
        {text}
      </p>
    </div>
  );
}
