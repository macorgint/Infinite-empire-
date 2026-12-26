"use client";

import { useMemo } from "react";
import type { IconName } from "@/components/ui/Icon";
import { newDraft } from "@/components/trade/newDraft";
import { weekOf } from "@/core/calendar";
import { cityById, memsesId, type CityWarning } from "@/core/cities";
import { listDevelopments, type AdviceArea, type Development } from "@/core/mentor/advice";
import type { Campaign, PeopleId } from "@/core/types";
import { formatNumber, t } from "@/i18n";
import { cityTexts } from "@/i18n/cityTexts";
import { kingdomName } from "@/i18n/describeRealm";
import { mentorTexts } from "@/i18n/mentorTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

export const AREA_ICONS: Readonly<Record<AdviceArea, IconName>> = { economy: "economy", infrastructure: "capital", workforce: "people", technology: "technology", expansion: "exploration", trade: "trade", diplomacy: "diplomacy", dynasty: "dynasty" };

export interface DevelopmentLine { key: string; area: AdviceArea; weight: number; title: string; text: string; go: string; open: () => void }

/** Noms et nombres d'un conseil, tels que le joueur les lit. */
function paramsOf(campaign: Campaign, { params }: Development): Record<string, string> {
  const told: Record<string, string> = Object.fromEntries(Object.entries(params).map(([key, value]) => [key, typeof value === "number" ? formatNumber(value) : value]));
  if (told.cityId) told.city = cityById(campaign, told.cityId)?.name ?? "Memses";
  if (told.kingdomId) told.kingdom = kingdomName(campaign.realm, told.kingdomId);
  if (told.warning) told.need = t.living.cities.warnings[told.warning as CityWarning];
  if (told.group) told.group = cityTexts.people[told.group as PeopleId].toLowerCase();
  return told;
}

/** Conseils du moment. Un jour ordinaire ne les recalcule pas : une semaine ou une décision, si. */
export function useDevelopments(): readonly DevelopmentLine[] {
  const { campaign, plan } = useCampaign();
  const ui = useGameUi();
  const { realm, research, statecraft, intelligence, trade, capital, cities } = campaign;
  const week = weekOf(campaign.day);
  const list = useMemo(
    () => listDevelopments(campaign, plan),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ce sont les décisions et les semaines qui changent un conseil, pas chaque jour.
    [week, realm.contacts, realm.treaties, research.current, research.queue, statecraft.invitations, statecraft.accords, intelligence.crises, trade.routes.length, capital.buildings, cities.works, cities.list.length, campaign.exploration.expeditions.length],
  );
  return list.map((entry) => {
    const text = mentorTexts.developments[entry.id];
    const params = paramsOf(campaign, entry);
    const { path } = entry;
    const open = () => {
      switch (path.to) {
        case "city": return path.cityId === memsesId(campaign) ? ui.openCapital(path.tab, path.building) : ui.openCity(path.cityId, path.tab, path.building);
        case "economy": return ui.openEconomy("treasury");
        case "technology": return ui.navigate("technology");
        case "exploration": return ui.navigate("exploration");
        case "route": return ui.draftRoute(newDraft(campaign));
        case "summat": return ui.openTrade("summat");
        case "accords": return ui.openDiplomacy("summat");
        case "blocs": return ui.openDiplomacy("blocs");
        case "spies": return ui.openDiplomacy("spies");
        case "heir": return ui.openDynasty("succession");
        case "site": return ui.site({ purpose: "city", landId: capital.provinceId, tile: null });
        case "kingdom": return ui.openKingdom(path.id);
      }
    };
    return { key: entry.key, area: entry.area, weight: entry.weight, title: text.title(params), text: text.text(params), go: text.go, open };
  });
}
