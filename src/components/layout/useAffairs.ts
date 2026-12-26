"use client";

import { useMemo } from "react";
import type { IconName } from "@/components/ui/Icon";
import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { citiesOf, isSettled, reportCity } from "@/core/cities";
import { openAffairs, planPlants } from "@/core/summat";
import { listMatters } from "@/core/dynasty";
import { listAdvice, type AdviceTopic } from "@/core/realm";
import type { Campaign } from "@/core/types";
import { t } from "@/i18n";
import { describeAlert } from "@/i18n/describeEconomy";
import { describeMatter } from "@/i18n/describeDynasty";
import { describeAdvice, kingdomName } from "@/i18n/describeRealm";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";

export type AffairLevel = "urgent" | "attention" | "minor";
export const AFFAIR_LEVELS: readonly AffairLevel[] = ["urgent", "attention", "minor"];

export interface Affair {
  id: string;
  level: AffairLevel;
  icon: IconName;
  title: string;
  text: string;
  open: () => void;
}

const ICONS: Readonly<Record<AdviceTopic, IconName>> = { economy: "economy", politics: "government", diplomacy: "diplomacy", military: "military", opportunity: "map" };
const LEVEL_OF = { 3: "urgent", 2: "attention", 1: "minor" } as const;

const { cities, summat } = t.living;
/** Villes en peine, usines arrêtées, décisions et acheteurs de Summat. */
function listCivic(campaign: Campaign, season: number, { openCity, openTrade }: Pick<ReturnType<typeof useGameUi>, "openCity" | "openTrade">): readonly Affair[] {
  const { industry, realm, day } = campaign;
  const industryTab = () => openTrade("summat");
  return [
    ...citiesOf(campaign, realm.playerId).filter((city) => isSettled(city, day)).flatMap((city): Affair[] => { const [warning] = reportCity(campaign, city.id).warnings; return warning ? [{ id: `city-${city.id}-${warning}-${season}`, level: warning === "food" || warning === "unrest" ? "urgent" : "attention", icon: "capital", title: city.name, text: cities.warnings[warning], open: () => openCity(city.id) }] : []; }),
    ...openAffairs(campaign).map((affair): Affair => ({ id: affair.id, level: "attention", icon: "works", title: summat.affairs[affair.kind].title, text: summat.affairUntil(affair.until - day), open: industryTab })),
    ...planPlants(campaign).filter(({ status }) => status === "noSumm" || status === "noCrystals" || status === "full").slice(0, 1).map(({ work, status }): Affair => ({ id: `plant-${work.id}-${status}-${season}`, level: "attention", icon: "works", title: cities.works[work.type].name, text: summat.statuses[status].text, open: industryTab })),
    ...industry.delegations.filter(({ until }) => until > day).map(({ id, merchant, kingdomId, until }): Affair => ({ id, level: "minor", icon: "trade", title: summat.delegation.from(merchant, kingdomName(realm, kingdomId)), text: summat.delegation.stays(until - day), open: industryTab })),
  ];
}

/** Tout ce qui attend le joueur, rangé par urgence : l'économie, la maison et l'État. */
export function useAffairs(): readonly Affair[] {
  const { campaign, alerts } = useCampaign();
  const { dismissedDispatches, follow, openDynasty, openEconomy, openCity, openTrade } = useGameUi();
  return useMemo(() => {
    // Une affaire écartée revient à la saison suivante si elle n'est toujours pas réglée.
    const season = Math.floor(weekOf(campaign.day) / WEEKS_PER_SEASON);
    const all: Affair[] = [
      ...alerts.map((alert): Affair => ({
        id: ["economy", alert.id, alert.resource, season].join("-"), level: alert.severity === "critical" ? "urgent" : alert.severity === "warning" ? "attention" : "minor", icon: alert.resource ?? "economy", title: t.economy.week.status, text: describeAlert(alert), open: () => openEconomy("overview"),
      })),
      // La décision et la succession ont déjà leur fenêtre et leur bouton.
      ...listMatters(campaign).filter(({ kind }) => kind !== "decision" && kind !== "succession").map((matter): Affair => ({
        id: matter.key, level: matter.urgent ? "urgent" : "attention", icon: "dynasty", ...describeMatter(campaign.dynasty, matter), open: () => openDynasty(matter.tab),
      })),
      ...listAdvice(campaign).map((advice): Affair => ({
        id: [advice.id, advice.kingdomId, advice.landId, advice.factionId, advice.armyId, season].join("-"), level: LEVEL_OF[advice.urgency], icon: ICONS[advice.topic], ...describeAdvice(campaign, advice), open: () => follow(advice.target),
      })),
    ];
    all.push(...listCivic(campaign, season, { openCity, openTrade }));
    return all.filter(({ id }) => !dismissedDispatches.includes(id));
  }, [campaign, alerts, dismissedDispatches, follow, openDynasty, openEconomy, openCity, openTrade]);
}
