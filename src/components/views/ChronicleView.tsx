"use client";

import { useState } from "react";
import { HouseChronicle } from "@/components/dynasty/HouseChronicle";
import { Registry } from "@/components/journal/Registry";
import { Tabs } from "@/components/ui/Tabs";
import { ViewSheet } from "@/components/ui/ViewSheet";
import { t } from "@/i18n";

const TABS = ["registry", "house"] as const;

/** Mémoire de l'empire : les nouvelles de tous ses systèmes, puis l'histoire de la maison régnante. */
export function ChronicleView() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("registry");
  const { journal: text } = t.living;
  return (
    <ViewSheet view="chronicle">
      <Tabs name="chronicle" label={text.sections} tabs={TABS} labels={text.tabs} current={tab} onChange={setTab}>
        {tab === "registry" ? <Registry /> : <HouseChronicle />}
      </Tabs>
    </ViewSheet>
  );
}
