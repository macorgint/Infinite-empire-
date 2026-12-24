"use client";

import { Icon } from "@/components/ui/Icon";
import type { ViewId } from "@/core/types";
import { t } from "@/i18n";
import { useGameUi } from "@/state/GameUiProvider";
import { RulerBadge } from "./RulerBadge";

const SECTIONS: readonly ViewId[] = [
  "map",
  "capital",
  "provinces",
  "economy",
  "dynasty",
  "government",
  "diplomacy",
  "military",
  "war",
  "chronicle",
];

export function SideNav() {
  const { view, navigate } = useGameUi();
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
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
