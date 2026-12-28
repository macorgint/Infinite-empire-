"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";
import { dateOf, weekOf, type GameDate } from "@/core/calendar";
import { listStocks, reportOf, startCampaign } from "@/core/campaign";
import type { CapitalReport } from "@/core/capital";
import { listAlerts, planWeek, statusOfEconomy, type Alert, type EconomicStatus, type Trade } from "@/core/economy";
import type {
  BuildingType, Campaign, Clock, DecreeId, DynastyGuideStep, EconomicEventId, GuideStep, RealmGuideStep, ResourceStock, TaxPolicy, WeekPlan,
} from "@/core/types";
import { gameEvents } from "@/game/bridge/gameEvents";
import { loadCampaign } from "@/services/campaignStorage";
import { reduceCampaign, type CampaignState, type Notice, type NoticeContent } from "./campaignReducer";
import type { LivingAct } from "./livingActs";
import type { RoyalAct } from "./royalActs";
import type { StateAct } from "./stateActs";
import { useAutosave } from "./useAutosave";
import { useGameClock } from "./useGameClock";
import { useWorld, type GameWorld } from "./WorldProvider";

interface GameCampaign {
  campaign: Campaign;
  report: CapitalReport;
  /** Ce que donnera la semaine en cours si le joueur la clôt maintenant. */
  plan: WeekPlan;
  alerts: readonly Alert[];
  status: EconomicStatus;
  stocks: readonly ResourceStock[];
  date: GameDate;
  notices: readonly Notice[];
  /** Met le temps en marche, en pause, ou change son allure. */
  setClock(change: Partial<Clock>): void;
  readJournal(): void;
  /** Passe d'un coup le reste de la semaine. */
  endWeek(): void;
  /** Enchaîne les semaines calmes, jusqu'à la prochaine décision. */
  skipWeeks(): void;
  construct(type: BuildingType): void;
  upgrade(buildingId: string, type: BuildingType): void;
  expand(): void;
  exchange(trade: Trade): void;
  decree(id: DecreeId): void;
  chooseTax(tax: TaxPolicy): void;
  answer(event: EconomicEventId, choice: string): void;
  markGuide(step: GuideStep): void;
  stopGuide(): void;
  /** Donne un ordre à la maison royale. */
  command(act: RoyalAct): void;
  markDynastyGuide(step: DynastyGuideStep): void;
  stopDynastyGuide(): void;
  /** Donne un ordre d'État : provinces, diplomatie, armées, guerre et conseil. */
  order(act: StateAct): void;
  markRealmGuide(step: RealmGuideStep): void;
  stopRealmGuide(): void;
  /** Reprend tous les conseils depuis le premier. */
  restartGuides(): void;
  /** Donne un ordre aux systèmes vivants : exploration, recherche, commerce et familles. */
  act(act: LivingAct): void;
  dismissNotice(id: number): void;
}

const CampaignContext = createContext<GameCampaign | null>(null);

export function useCampaign(): GameCampaign {
  const context = useContext(CampaignContext);
  if (!context) throw new Error("useCampaign doit être utilisé dans CampaignProvider");
  return context;
}

function openCampaign({ world, isMigrated, conversion, difficulty }: GameWorld): CampaignState {
  const saved = loadCampaign(world);
  const contents: NoticeContent[] = [];
  if (isMigrated) contents.push({ kind: "migrated", seed: world.seed });
  if (conversion) contents.push({ kind: "converted", seed: world.seed, isSaved: conversion === "saved" });
  if (saved?.isEnlarged) contents.push({ kind: "enlarged" });
  if (saved?.isRevived) contents.push({ kind: "revived" });
  if (saved?.isDeepened) contents.push({ kind: "deepened" });
  if (saved?.isEnlivened) contents.push({ kind: "enlivened" });
  if (saved?.isModernised) contents.push({ kind: "modernised" });
  if (saved?.isUpgraded) contents.push({ kind: "renewed" });
  if (saved?.isAwakened) contents.push({ kind: "awakened" });
  else if (saved) contents.push({ kind: "stood" });
  // Rien ne se passe pendant l'absence du joueur, et rien ne repart sans lui.
  const campaign = saved?.campaign ?? startCampaign(world, difficulty ?? undefined);
  return {
    campaign: { ...campaign, clock: { ...campaign.clock, paused: true } },
    notices: contents.map((content, id) => ({ id, content })),
    nextNotice: contents.length,
  };
}

/** Partie en cours : exécute les ordres, fait passer les jours et sauvegarde. */
export function CampaignProvider({ children }: { children: ReactNode }) {
  const opened = useWorld();
  const [state, dispatch] = useReducer(reduceCampaign, null, () => openCampaign(opened));
  const { campaign, notices } = state;
  // Stable d'un rendu à l'autre : une nouvelle décision ne prolonge pas les messages.
  const dismissNotice = useCallback((id: number) => dispatch({ type: "dismiss", id }), []);

  useAutosave(campaign, useCallback(() => dispatch({ type: "notify", content: { kind: "notSaved" } }), []));
  useGameClock(campaign, dispatch);

  // La carte ne redessine Memses que si un bâtiment ou un niveau change.
  const { capital } = campaign;
  const { level, buildings } = capital;
  useEffect(() => {
    const send = () => gameEvents.emit("capital:changed", { level, buildings });
    send();
    return gameEvents.on("game:ready", send);
  }, [level, buildings]);

  const game = useMemo<Omit<GameCampaign, "notices" | "dismissNotice">>(() => {
    const plan = planWeek(campaign);
    const alerts = listAlerts(campaign, plan);
    const week = weekOf(campaign.day);
    return {
      campaign,
      report: reportOf(campaign),
      plan,
      alerts,
      status: statusOfEconomy(campaign, plan, alerts),
      stocks: listStocks(campaign, plan),
      date: dateOf(campaign.day),
      setClock: (change) => dispatch({ type: "clock", change }),
      readJournal: () => dispatch({ type: "readJournal" }),
      endWeek: () => dispatch({ type: "endWeek", week }),
      skipWeeks: () => dispatch({ type: "skip", week }),
      construct: (type) => dispatch({ type: "order", order: { kind: "construct", provinceId: campaign.capital.provinceId, type } }),
      upgrade: (buildingId, type) => dispatch({ type: "order", order: { kind: "upgrade", buildingId, type } }),
      expand: () => dispatch({ type: "order", order: { kind: "expand" } }),
      exchange: (trade) => dispatch({ type: "trade", trade }),
      decree: (id) => dispatch({ type: "decree", id }),
      chooseTax: (tax) => dispatch({ type: "tax", tax }),
      answer: (event, choice) => dispatch({ type: "answer", event, choice }),
      markGuide: (seen) => dispatch({ type: "guide", seen }),
      stopGuide: () => dispatch({ type: "stopGuide" }),
      command: (act) => dispatch({ type: "royal", act }),
      markDynastyGuide: (seen) => dispatch({ type: "dynastyGuide", seen }),
      stopDynastyGuide: () => dispatch({ type: "stopDynastyGuide" }),
      order: (act) => dispatch({ type: "state", act }),
      act: (act) => dispatch({ type: "living", act }),
      markRealmGuide: (seen) => dispatch({ type: "realmGuide", seen }),
      stopRealmGuide: () => dispatch({ type: "stopRealmGuide" }),
      restartGuides: () => dispatch({ type: "restartGuides" }),
    };
  }, [campaign]);

  const value = useMemo<GameCampaign>(() => ({ ...game, notices, dismissNotice }), [game, notices, dismissNotice]);

  return <CampaignContext value={value}>{children}</CampaignContext>;
}
