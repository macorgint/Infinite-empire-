"use client";

import type { ComponentType } from "react";
import { CourtSection } from "@/components/dynasty/CourtSection";
import { FamilySection } from "@/components/dynasty/FamilySection";
import { GoalsSection } from "@/components/dynasty/GoalsSection";
import { HouseChronicle } from "@/components/dynasty/HouseChronicle";
import { HousesSection } from "@/components/dynasty/HousesSection";
import { RulerSection } from "@/components/dynasty/RulerSection";
import { SuccessionSection } from "@/components/dynasty/SuccessionSection";
import { Icon } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import type { DynastyTab } from "@/core/dynasty";
import { t } from "@/i18n";
import { DYNASTY_TABS, useGameUi } from "@/state/GameUiProvider";

const SECTIONS: Readonly<Record<DynastyTab, ComponentType>> = {
  ruler: RulerSection, family: FamilySection, houses: HousesSection, succession: SuccessionSection, court: CourtSection, chronicle: HouseChronicle, goals: GoalsSection,
};

/** La maison royale : souverain, famille, succession, cour, histoire et objectifs. */
export function DynastyView() {
  const { dynastyTab, openDynasty, showBriefing } = useGameUi();
  const Section = SECTIONS[dynastyTab];
  return (
    <ViewSheet
      view="dynasty"
      action={
        <button type="button" className="action" onClick={() => showBriefing(true)}>
          <Icon name="chronicle" size={20} />
          {t.dynasty.briefing.open}
        </button>
      }
    >
      <Tabs name="dynasty" label={t.dynasty.sections} tabs={DYNASTY_TABS} labels={t.dynasty.tabs} current={dynastyTab} onChange={openDynasty}>
        <Section />
      </Tabs>
    </ViewSheet>
  );
}
