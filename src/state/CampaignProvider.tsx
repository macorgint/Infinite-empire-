"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from "react";
import { dateOf, type GameDate } from "@/core/calendar";
import { advanceCampaign, listStocks, reportOf, startCampaign } from "@/core/campaign";
import {
  orderConstruction, orderExpansion, orderUpgrade, type CapitalReport, type CompletionEvent, type OrderResult, type Refusal,
} from "@/core/capital";
import type { BuildingType, Campaign, ProvinceId, ResourceStock } from "@/core/types";
import { gameEvents } from "@/game/bridge/gameEvents";
import { loadCampaign, saveCampaign } from "@/services/campaignStorage";
import { startClock } from "@/services/gameClock";
import { useWorld } from "./WorldProvider";

type Order =
  | { kind: "construct"; provinceId: ProvinceId; type: BuildingType }
  | { kind: "upgrade"; buildingId: string; type: BuildingType }
  | { kind: "expand" };

/** Ce que l'interface doit annoncer au joueur. */
export type NoticeContent =
  | { kind: "ordered"; order: Order; campaign: Campaign }
  | { kind: "refused"; order: Order; refusal: Refusal }
  | { kind: "completed"; event: CompletionEvent }
  | { kind: "migrated"; seed: string }
  | { kind: "notSaved" };

export interface Notice {
  id: number;
  content: NoticeContent;
}

interface State {
  campaign: Campaign;
  notices: readonly Notice[];
  nextNotice: number;
}

type Action =
  | { type: "advance"; days: number }
  | { type: "order"; order: Order }
  | { type: "notify"; content: NoticeContent }
  | { type: "dismiss"; id: number };

/** Au-delà, les messages les plus anciens laissent la place. */
const MAX_NOTICES = 3;

function announce(state: State, contents: readonly NoticeContent[]): State {
  if (contents.length === 0) return state;
  const added = contents.map((content, index) => ({ id: state.nextNotice + index, content }));
  return { ...state, notices: [...state.notices, ...added].slice(-MAX_NOTICES), nextNotice: state.nextNotice + added.length };
}

function execute(campaign: Campaign, order: Order): OrderResult {
  switch (order.kind) {
    case "construct":
      return orderConstruction(campaign, order.provinceId, order.type);
    case "upgrade":
      return orderUpgrade(campaign, order.buildingId);
    case "expand":
      return orderExpansion(campaign);
  }
}

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case "advance": {
      const { campaign, events } = advanceCampaign(state.campaign, action.days);
      return announce({ ...state, campaign }, events.map((event) => ({ kind: "completed", event })));
    }
    case "order": {
      const { order } = action;
      const result = execute(state.campaign, order);
      if (!result.ok) return announce(state, [{ kind: "refused", order, refusal: result.refusal }]);
      return announce({ ...state, campaign: result.campaign }, [{ kind: "ordered", order, campaign: result.campaign }]);
    }
    case "notify":
      return announce(state, [action.content]);
    case "dismiss":
      return { ...state, notices: state.notices.filter(({ id }) => id !== action.id) };
  }
}

interface GameCampaign {
  campaign: Campaign;
  report: CapitalReport;
  stocks: readonly ResourceStock[];
  date: GameDate;
  notices: readonly Notice[];
  construct(type: BuildingType): void;
  upgrade(buildingId: string, type: BuildingType): void;
  expand(): void;
  dismissNotice(id: number): void;
}

const CampaignContext = createContext<GameCampaign | null>(null);

export function useCampaign(): GameCampaign {
  const context = useContext(CampaignContext);
  if (!context) throw new Error("useCampaign doit être utilisé dans CampaignProvider");
  return context;
}

/** Partie en cours : fait passer le temps, exécute les ordres et sauvegarde. */
export function CampaignProvider({ children }: { children: ReactNode }) {
  const { world, isMigrated } = useWorld();
  const [state, dispatch] = useReducer(reduce, null, (): State => ({
    campaign: loadCampaign(world.seed) ?? startCampaign(world),
    notices: isMigrated ? [{ id: 0, content: { kind: "migrated", seed: world.seed } }] : [],
    nextNotice: 1,
  }));
  const { campaign, notices } = state;
  const saveFailed = useRef(false);
  // Stable d'un rendu à l'autre : le temps qui passe ne prolonge pas les messages.
  const dismissNotice = useCallback((id: number) => dispatch({ type: "dismiss", id }), []);

  useEffect(() => startClock((days) => dispatch({ type: "advance", days })), []);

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

  const value = useMemo<GameCampaign>(() => {
    const report = reportOf(campaign);
    return {
      campaign,
      report,
      stocks: listStocks(campaign, report),
      date: dateOf(campaign.day),
      notices,
      construct: (type) => dispatch({ type: "order", order: { kind: "construct", provinceId: campaign.capital.provinceId, type } }),
      upgrade: (buildingId, type) => dispatch({ type: "order", order: { kind: "upgrade", buildingId, type } }),
      expand: () => dispatch({ type: "order", order: { kind: "expand" } }),
      dismissNotice,
    };
  }, [campaign, notices, dismissNotice]);

  return <CampaignContext value={value}>{children}</CampaignContext>;
}
