"use client";

import { CaravansSection } from "@/components/civic/CaravansSection";
import { SummatSection } from "@/components/civic/SummatSection";
import { CovertSection } from "@/components/covert/CovertSection";
import { ContractsSection } from "@/components/trade/ContractsSection";
import { GoodsSection } from "@/components/trade/GoodsSection";
import { PartnersSection } from "@/components/trade/PartnersSection";
import { RoutesSection } from "@/components/trade/RoutesSection";
import { TradeAccounts } from "@/components/trade/TradeAccounts";
import { Meter } from "@/components/ui/Meter";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { commercialReputation, standingFor } from "@/core/trade";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";
import { TRADE_TABS, useGameUi } from "@/state/GameUiProvider";

const text = t.living.trade;

export function TradeView() {
  const { campaign } = useCampaign();
  const { tradeTab, openTrade } = useGameUi();
  const reputation = commercialReputation(campaign);
  return (
    <ViewSheet view="trade" action={<div className="sheet-gauge"><Meter label={text.reputation} value={reputation} max={100} display={text.standings[standingFor(reputation)]} tone="gold" /></div>}>
      <Tabs name="trade" label={text.sections} tabs={TRADE_TABS} labels={text.tabs} current={tradeTab} onChange={openTrade}>
        {tradeTab === "routes" && <TradeAccounts />}
        {tradeTab === "routes" && <RoutesSection />}
        {tradeTab === "caravans" && <CaravansSection />}
        {tradeTab === "summat" && <SummatSection />}
        {tradeTab === "market" && <GoodsSection />}
        {tradeTab === "contracts" && <ContractsSection />}
        {tradeTab === "partners" && <PartnersSection />}
        {tradeTab === "covert" && <CovertSection />}
      </Tabs>
    </ViewSheet>
  );
}
