"use client";

import { Icon } from "@/components/ui/Icon";
import type { ViewId } from "@/core/types";
import { t } from "@/i18n";
import { stageTexts } from "@/i18n/stageTexts";
import { useGameUi } from "@/state/GameUiProvider";
import { NAV_GROUPS } from "./navigation";

/** Écrans réunis dans une même section du menu. */
export function SubNav({ view }: { view: ViewId }) {
  const { navigate } = useGameUi();
  const views = NAV_GROUPS.find((group) => group.views.includes(view))?.views ?? [];
  if (views.length < 2) return null;
  return (
    <nav className="subnav" aria-label={stageTexts.nav.inside}>
      {views.map((id) => <button key={id} type="button" aria-current={id === view ? "page" : undefined} onClick={() => navigate(id)}><Icon name={id} size={18} />{t.views[id].label}</button>)}
    </nav>
  );
}
