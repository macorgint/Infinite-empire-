"use client";

import type { ComponentType } from "react";
import { CouncilSection } from "@/components/economy/CouncilSection";
import { MarketSection } from "@/components/economy/MarketSection";
import { OverviewSection } from "@/components/economy/OverviewSection";
import { PopulationSection } from "@/components/economy/PopulationSection";
import { ProductionSection } from "@/components/economy/ProductionSection";
import { ReportSection } from "@/components/economy/ReportSection";
import { TreasurySection } from "@/components/economy/TreasurySection";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { t } from "@/i18n";
import { ECONOMY_TABS, useGameUi, type EconomyTab } from "@/state/GameUiProvider";

const SECTIONS: Record<EconomyTab, ComponentType> = {
  overview: OverviewSection,
  production: ProductionSection,
  population: PopulationSection,
  treasury: TreasurySection,
  market: MarketSection,
  council: CouncilSection,
  report: ReportSection,
};

/** Tableau de bord de l'économie. */
export function EconomyView() {
  const { economyTab, openEconomy } = useGameUi();
  const Section = SECTIONS[economyTab];
  return (
    <ViewSheet view="economy">
      <Tabs name="economy" label={t.economy.sections} tabs={ECONOMY_TABS} labels={t.economy.tabs} current={economyTab} onChange={openEconomy}>
        <Section key={economyTab} />
      </Tabs>
    </ViewSheet>
  );
}
