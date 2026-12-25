"use client";

import { useState } from "react";
import { KnownSection, ResearchSection } from "@/components/technology/ResearchSection";
import { TechTree } from "@/components/technology/TechTree";
import { Meter } from "@/components/ui/Meter";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { costOfTech, daysToLearn } from "@/core/research";
import { t } from "@/i18n";
import { useCampaign } from "@/state/CampaignProvider";

const TABS = ["tree", "research", "known"] as const;
const text = t.living.technology;

export function TechnologyView() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("tree");
  const { campaign } = useCampaign();
  const { current, progress } = campaign.research;
  return (
    <ViewSheet view="technology" action={
      <div className="sheet-gauge"><Meter label={current ? text.technologies[current].name : text.none} value={current ? (progress[current] ?? 0) : 0} max={current ? costOfTech(current) : 1} display={current ? text.left(daysToLearn(campaign, current)) : ""} /></div>
    }>
      <Tabs name="technology" label={text.sections} tabs={TABS} labels={text.tabs} current={tab} onChange={setTab}>
        {tab === "tree" && <TechTree />}
        {tab === "research" && <ResearchSection onOpenTree={() => setTab("tree")} />}
        {tab === "known" && <KnownSection />}
      </Tabs>
    </ViewSheet>
  );
}
