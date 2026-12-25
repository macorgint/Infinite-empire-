"use client";

import { Icon } from "@/components/ui/Icon";
import { unreadCount } from "@/core/journal";
import { stageTexts } from "@/i18n/stageTexts";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { NAV_GROUPS } from "./navigation";
import { RulerBadge } from "./RulerBadge";

export function SideNav() {
  const { view, navigate } = useGameUi();
  const unread = unreadCount(useCampaign().campaign.journal);
  return (
    <div className="sidenav">
      <RulerBadge />
      <nav aria-label={t.nav.label}>
        <ul>
          {NAV_GROUPS.map(({ id, views }) => (
            <li key={id}>
              <button
                type="button"
                className="nav-button"
                aria-current={views.includes(view) ? "page" : undefined}
                onClick={() => navigate(views[0])}
              >
                <Icon name={views[0]} size={25} />
                <span>{stageTexts.nav.groups[id]}</span>
                {id === "chronicle" && unread > 0 && <em className="nav-count" aria-label={t.living.journal.unread(unread)}>{unread}</em>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
