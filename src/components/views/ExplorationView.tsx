"use client";

import { useState } from "react";
import { DiscoveriesSection } from "@/components/exploration/DiscoveriesSection";
import { ExpeditionsSection } from "@/components/exploration/ExpeditionsSection";
import { MinesSection } from "@/components/exploration/MinesSection";
import { MysteriesSection } from "@/components/exploration/MysteriesSection";
import { Meter } from "@/components/ui/Meter";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { knownShare } from "@/core/exploration";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";

const TABS = ["expeditions", "discoveries", "mysteries", "deposits"] as const;
const text = t.living.exploration;

export function ExplorationView() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("expeditions");
  const { campaign } = useCampaign();
  const share = Math.round(knownShare(campaign) * 100);
  return (
    <ViewSheet view="exploration" action={<div className="sheet-gauge"><Meter label={text.known} value={share} max={100} display={`${share}${t.percent}`} /></div>}>
      <Tabs name="exploration" label={text.sections} tabs={TABS} labels={text.tabs} current={tab} onChange={setTab}>
        {tab === "expeditions" && <ExpeditionsSection />}
        {tab === "discoveries" && <DiscoveriesSection onStudy={() => setTab("expeditions")} />}
        {tab === "mysteries" && <MysteriesSection />}
        {tab === "deposits" && <MinesSection />}
      </Tabs>
    </ViewSheet>
  );
}
