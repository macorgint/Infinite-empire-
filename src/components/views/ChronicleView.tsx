"use client";

import { useState } from "react";
import { Annals } from "@/components/annals/Annals";
import { Reigns } from "@/components/annals/Reigns";
import { Registry } from "@/components/journal/Registry";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { t } from "@/i18n";
import { annalTexts } from "@/i18n/annalTexts";

const TABS = ["annals", "reigns", "registry"] as const;

/** Chronique impériale : l'histoire qui reste, les règnes, puis les nouvelles qui passent. */
export function ChronicleView() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("annals");
  return (
    <ViewSheet view="chronicle">
      <Tabs name="chronicle" label={t.living.journal.sections} tabs={TABS} labels={annalTexts.tabs} current={tab} onChange={setTab}>
        {tab === "annals" ? <Annals /> : tab === "reigns" ? <Reigns /> : <Registry />}
      </Tabs>
    </ViewSheet>
  );
}
