"use client";

import { CitySection } from "@/components/capital/CitySection";
import { ConstructionSection } from "@/components/capital/ConstructionSection";
import { GrowthSection } from "@/components/capital/GrowthSection";
import { CityBuilder } from "@/components/civic/CityBuilder";
import { CapitalVista } from "@/components/ui/CapitalVista";
import { Icon } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { CAPITAL_TABS, useGameUi } from "@/state/GameUiProvider";
import { useWorld } from "@/state/WorldProvider";

/** Écran de gestion de la capitale. */
export function CapitalView() {
  const { showOnMap, capitalTab, openCapital } = useGameUi();
  const { capital } = useWorld().index;
  const { level, buildings } = useCampaign().campaign.capital;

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
      {capitalTab !== "cities" && <CapitalVista level={level} buildings={buildings} />}
      <Tabs name="capital" label={t.capital.sections} tabs={CAPITAL_TABS} labels={t.capital.tabs} current={capitalTab} onChange={(tab) => openCapital(tab)}>
        {capitalTab === "city" && <CitySection onBuild={() => openCapital("build")} />}
        {capitalTab === "build" && <ConstructionSection />}
        {capitalTab === "growth" && <GrowthSection />}
        {capitalTab === "cities" && <CityBuilder />}
      </Tabs>
    </ViewSheet>
  );
}
