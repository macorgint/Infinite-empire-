"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { CitySection } from "@/components/capital/CitySection";
import { ConstructionSection } from "@/components/capital/ConstructionSection";
import { GrowthSection } from "@/components/capital/GrowthSection";
import { CapitalVista } from "@/components/ui/CapitalVista";
import { Icon } from "@/components/ui/Icon";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

const TABS = ["city", "build", "growth"] as const;
type Tab = (typeof TABS)[number];

/** Écran de gestion de la capitale. */
export function CapitalView() {
  const { showOnMap } = useGameUi();
  const { capital } = useWorld().index;
  const { level, buildings } = useCampaign().campaign.capital;
  const [tab, setTab] = useState<Tab>("city");
  const tabsRef = useRef<HTMLDivElement>(null);

  const open = (next: Tab) => {
    setTab(next);
    tabsRef.current?.scrollIntoView({ block: "nearest" });
  };
  const moveFocus = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]!;
    setTab(next);
    tabsRef.current?.querySelector<HTMLButtonElement>(`#capital-tab-${next}`)?.focus();
  };

  return (
    <ViewSheet
      view="capital"
      action={
        <button type="button" className="action" onClick={() => showOnMap({ kind: "settlement", id: capital.id })}>
          <Icon name="locate" size={20} />
          {t.info.showOnMap}
        </button>
      }
    >
      <CapitalVista level={level} buildings={buildings} />
      <div ref={tabsRef} className="tabs" role="tablist" aria-label={t.capital.sections} onKeyDown={moveFocus}>
        {TABS.map((id) => (
          <button
            key={id}
            id={`capital-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={id === tab}
            aria-controls="capital-panel"
            tabIndex={id === tab ? 0 : -1}
            onClick={() => setTab(id)}
          >
            {t.capital.tabs[id]}
          </button>
        ))}
      </div>
      <div id="capital-panel" className="tab-panel" role="tabpanel" aria-labelledby={`capital-tab-${tab}`}>
        {tab === "city" && <CitySection onBuild={() => open("build")} />}
        {tab === "build" && <ConstructionSection />}
        {tab === "growth" && <GrowthSection />}
      </div>
    </ViewSheet>
  );
}
