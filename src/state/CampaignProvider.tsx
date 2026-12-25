"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { dateOf, weekOf, type GameDate } from "@/core/calendar";
import { listStocks, reportOf, startCampaign } from "@/core/campaign";
import type { CapitalReport } from "@/core/capital";
import { listAlerts, planWeek, statusOfEconomy, type Alert, type EconomicStatus, type Trade } from "@/core/economy";
import type {
  BuildingType, Campaign, DecreeId, DynastyGuideStep, EconomicEventId, GuideStep, RealmGuideStep, ResourceStock, TaxPolicy, WeekPlan,
} from "@/core/types";
import { gameEvents } from "@/game/bridge/gameEvents";
import { loadCampaign, saveCampaign } from "@/services/campaignStorage";
import { reduceCampaign, type CampaignState, type Notice, type NoticeContent } from "./campaignReducer";
import type { RoyalAct } from "./royalActs";
import type { StateAct } from "./stateActs";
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
  dismissNotice(id: number): void;
}

const CampaignContext = createContext<GameCampaign | null>(null);

export function useCampaign(): GameCampaign {
  const context = useContext(CampaignContext);
  if (!context) throw new Error("useCampaign doit être utilisé dans CampaignProvider");
  return context;
}

function openCampaign({ world, isMigrated, conversion }: GameWorld): CampaignState {
  const saved = loadCampaign(world);
  const contents: NoticeContent[] = [];
  if (isMigrated) contents.push({ kind: "migrated", seed: world.seed });
  if (conversion) contents.push({ kind: "converted", seed: world.seed, isSaved: conversion === "saved" });
  if (saved?.isUpgraded) contents.push({ kind: "renewed" });
  return {
    campaign: saved?.campaign ?? startCampaign(world),
    notices: contents.map((content, id) => ({ id, content })),
    nextNotice: contents.length,
  };
}

/** Partie en cours : exécute les ordres, clôt les semaines et sauvegarde. Le temps n'avance que sur ordre du joueur. */
export function CampaignProvider({ children }: { children: ReactNode }) {
  const opened = useWorld();
  const [state, dispatch] = useReducer(reduceCampaign, null, () => openCampaign(opened));
  const { campaign, notices } = state;
  const saveFailed = useRef(false);
  // Stable d'un rendu à l'autre : une nouvelle décision ne prolonge pas les messages.
  const dismissNotice = useCallback((id: number) => dispatch({ type: "dismiss", id }), []);

  useEffect(() => {
    if (saveCampaign(campaign) || saveFailed.current) return;
    saveFailed.current = true;
    dispatch({ type: "notify", content: { kind: "notSaved" } });
  }, [campaign]);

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
      markRealmGuide: (seen) => dispatch({ type: "realmGuide", seen }),
      stopRealmGuide: () => dispatch({ type: "stopRealmGuide" }),
    };
  }, [campaign]);

  const value = useMemo<GameCampaign>(() => ({ ...game, notices, dismissNotice }), [game, notices, dismissNotice]);

  return <CampaignContext value={value}>{children}</CampaignContext>;
}
