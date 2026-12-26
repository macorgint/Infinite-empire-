"use client";

import { useEffect, useState } from "react";
import { newDraft } from "@/components/trade/newDraft";
import { citiesOf, ownWorks } from "@/core/cities";
import { summFields, summatPlants } from "@/core/summat";
import { activeTreaties, armiesOf, foreignKingdoms, haveContact, hopsIn, landOf } from "@/core/realm";
import type { Campaign, RealmGuideStep } from "@/core/types";
import { t } from "@/i18n";
import { courtTexts } from "@/i18n/courtTexts";
import { useCampaign } from "@/state/CampaignProvider";
import { useGameUi } from "@/state/GameUiProvider";
import { Tip } from "./Tip";

type Ui = ReturnType<typeof useGameUi>;
type GrandStep = keyof typeof courtTexts.guide.steps;

/** Cour étrangère la plus proche : c'est elle que les premiers conseils montrent. */
function nearestCourt(campaign: Campaign) {
  const hops = hopsIn(campaign.realm, campaign.capital.provinceId);
  return foreignKingdoms(campaign.realm).toSorted((a, b) => (hops.get(a.capitalId) ?? 99) - (hops.get(b.capitalId) ?? 99))[0];
}

interface GrandLesson {
  /** Mène le joueur là où la leçon se pratique. */
  show: (campaign: Campaign, ui: Ui) => void;
  /** Mesure qui grandit quand le joueur a fait ce que la leçon propose. */
  measure: (campaign: Campaign, ui: Ui) => number;
}

const men = ({ realm }: Campaign) => realm.recruits.filter(({ kingdomId }) => kingdomId === realm.playerId).length;

/** Dix-sept leçons, dans l'ordre où une partie les demande. Chacune se pratique, aucune ne bloque. */
const LESSONS: Readonly<Record<GrandStep, GrandLesson>> = {
  diploMap: { show: (_, ui) => { ui.navigate("map"); ui.setMapMode("diplomatic"); }, measure: (_, ui) => Number(ui.view === "map" && ui.mapMode === "diplomatic") },
  neighbour: {
    show: (campaign, ui) => { const court = nearestCourt(campaign); if (court) ui.showOnMap({ kind: "province", id: court.capitalId }); },
    measure: ({ realm }, { selection, openKingdomId }) => { const owner = selection?.kind === "province" ? landOf(realm, selection.id).ownerId : openKingdomId; return Number(owner !== null && owner !== realm.playerId); },
  },
  contact: { show: (campaign, ui) => ui.openKingdom(nearestCourt(campaign)?.id ?? null), measure: ({ realm }) => foreignKingdoms(realm).filter(({ id }) => haveContact(realm, realm.playerId, id)).length + realm.embassies.filter(({ from }) => from === realm.playerId).length },
  agreement: { show: (campaign, ui) => ui.openKingdom(nearestCourt(campaign)?.id ?? null), measure: ({ realm }) => activeTreaties(realm, realm.playerId).length },
  firstRoute: { show: (campaign, ui) => ui.draftRoute(newDraft(campaign)), measure: ({ trade }) => trade.routes.length },
  foundCity: { show: (campaign, ui) => ui.site({ purpose: "city", landId: campaign.capital.provinceId, tile: null }), measure: (campaign) => citiesOf(campaign, campaign.realm.playerId).length },
  cityWork: { show: (campaign, ui) => ui.openCity(citiesOf(campaign, campaign.realm.playerId)[0]?.id ?? null), measure: (campaign) => ownWorks(campaign).length },
  summField: { show: (_, ui) => { ui.navigate("map"); ui.setMapMode("economic"); ui.setFilter("economic", "summ"); }, measure: (campaign) => summFields(campaign).length },
  summatPlant: { show: (_, ui) => ui.openTrade("summat"), measure: (campaign) => summatPlants(campaign).length },
  recruits: { show: (_, ui) => ui.openMilitary("recruit"), measure: men },
  army: { show: (_, ui) => ui.openMilitary("armies"), measure: ({ realm }) => armiesOf(realm, realm.playerId).length },
  commander: { show: (_, ui) => ui.openMilitary("commanders"), measure: ({ realm }) => armiesOf(realm, realm.playerId).filter(({ commanderId }) => commanderId !== null).length },
  marchOrder: { show: ({ realm }, ui) => { const [army] = armiesOf(realm, realm.playerId); if (army) ui.showOnMap({ kind: "army", id: army.id }); else ui.openMilitary("recruit"); }, measure: ({ realm }) => armiesOf(realm, realm.playerId).filter(({ route }) => route.length > 0).length },
  terrain: { show: (_, ui) => { ui.navigate("map"); ui.setMapMode("military"); }, measure: (_, ui) => Number(ui.view === "map" && ui.mapMode === "military") },
  battle: { show: (_, ui) => ui.openMilitary("reports"), measure: (_, ui) => Number(ui.battlePlan !== null || ui.battleId !== null) },
  arms: { show: (_, ui) => ui.navigate("technology"), measure: ({ research }) => research.done.length + Number(research.current !== null) },
  complaints: { show: (_, ui) => ui.openDiplomacy("council"), measure: (_, ui) => Number(ui.view === "diplomacy" && ui.diplomacyTab === "council") },
};
export const GRAND_STEPS = Object.keys(LESSONS) as GrandStep[] satisfies RealmGuideStep[];

/** Temps laissé pour lire la réussite avant la leçon suivante. */
const PRAISE_TIME = 3_200;

export function GrandGuide({ step }: { step: GrandStep }) {
  const { campaign, markRealmGuide, stopRealmGuide } = useCampaign();
  const ui = useGameUi();
  const { show, measure } = LESSONS[step];
  const value = measure(campaign, ui);
  const [start] = useState(value);
  const [isDone, setDone] = useState(false);
  if (!isDone && value > start) setDone(true);
  useEffect(() => {
    if (!isDone) return;
    const timer = setTimeout(() => markRealmGuide(step), PRAISE_TIME);
    return () => clearTimeout(timer);
  }, [isDone, markRealmGuide, step]);
  const { guide } = courtTexts;
  return (
    <Tip
      {...guide.steps[step]} label={guide.label} progress={t.economy.guide.step(GRAND_STEPS.indexOf(step) + 1, GRAND_STEPS.length)} isLast={step === GRAND_STEPS.at(-1)} success={isDone ? guide.done : null}
      onShow={() => show(campaign, ui)} onNext={() => markRealmGuide(step)} onStop={stopRealmGuide}
    />
  );
}
