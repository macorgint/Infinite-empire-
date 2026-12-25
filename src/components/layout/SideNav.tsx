"use client";

import { Icon } from "@/components/ui/Icon";
import { unreadCount } from "@/core/journal";
import type { ViewId } from "@/core/types";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { RulerBadge } from "./RulerBadge";

const SECTIONS: readonly ViewId[] = [
  "map",
  "exploration",
  "capital",
  "provinces",
  "economy",
  "trade",
  "technology",
  "dynasty",
  "government",
  "diplomacy",
  "military",
  "war",
  "chronicle",
];

export function SideNav() {
  const { view, navigate } = useGameUi();
  const unread = unreadCount(useCampaign().campaign.journal);
  return (
    <div className="sidenav">
      <RulerBadge />
      <nav aria-label={t.nav.label}>
        <ul>
          {SECTIONS.map((section) => (
            <li key={section}>
              <button
                type="button"
                className="nav-button"
                aria-current={section === view ? "page" : undefined}
                onClick={() => navigate(section)}
              >
                <Icon name={section} size={25} />
                <span>{t.views[section].label}</span>
                {section === "chronicle" && unread > 0 && <em className="nav-count" aria-label={t.living.journal.unread(unread)}>{unread}</em>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
