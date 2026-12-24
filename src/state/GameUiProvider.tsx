"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import type { Remedy } from "@/core/economy";
import type { DynastyTab } from "@/core/dynasty";
import type { BuildingType, CharacterId, DispatchTarget, ProvinceId, Selection, ViewId } from "@/core/types";
import { gameEvents } from "@/game/bridge/gameEvents";

export const CAPITAL_TABS = ["city", "build", "growth"] as const;
export type CapitalTab = (typeof CAPITAL_TABS)[number];
export const ECONOMY_TABS = ["overview", "production", "population", "treasury", "market", "council", "report"] as const;
export type EconomyTab = (typeof ECONOMY_TABS)[number];
export const DYNASTY_TABS: readonly DynastyTab[] = ["ruler", "family", "succession", "court", "chronicle", "goals"];

interface UiState {
  view: ViewId;
  capitalTab: CapitalTab;
  economyTab: EconomyTab;
  dynastyTab: DynastyTab;
  /** Personne dont la fiche est ouverte, par-dessus la vue. */
  personId: CharacterId | null;
  briefingOpen: boolean;
  /** Bâtiment à montrer dans le catalogue, quand un conseil y renvoie. */
  wantedBuilding: BuildingType | null;
  forecastOpen: boolean;
  /** Semaine où le joueur a mis de côté l'événement, la décision ou la succession ; la question suivante s'ouvre d'elle-même. */
  postponedEvent: number | null;
  selection: Selection | null;
  /** Sur petit écran, le panneau d'information s'ouvre par-dessus la vue. */
  infoOpen: boolean;
  dismissedDispatches: readonly string[];
  /** Lieu à montrer sur la carte ; un nouvel objet relance le déplacement. */
  focus: { selection: Selection } | null;
  /** Province dont la fiche complète est ouverte dans la vue Provinces. */
  openProvinceId: ProvinceId | null;
}

type UiAction =
  | { type: "navigate"; view: ViewId }
  | { type: "openCapital"; tab: CapitalTab; building: BuildingType | null }
  | { type: "openEconomy"; tab: EconomyTab }
  | { type: "openDynasty"; tab: DynastyTab }
  | { type: "openPerson"; id: CharacterId | null }
  | { type: "showBriefing"; open: boolean }
  | { type: "showForecast"; open: boolean }
  | { type: "postponeEvent"; week: number | null }
  | { type: "select"; selection: Selection | null }
  | { type: "showOnMap"; selection: Selection }
  | { type: "openProvince"; id: ProvinceId | null }
  | { type: "showThrone" }
  | { type: "closeInfo" }
  | { type: "dismissDispatch"; id: string };

const INITIAL_STATE: UiState = {
  view: "map",
  capitalTab: "city",
  economyTab: "overview",
  dynastyTab: "ruler",
  personId: null,
  briefingOpen: false,
  wantedBuilding: null,
  forecastOpen: false,
  postponedEvent: null,
  selection: null,
  infoOpen: false,
  dismissedDispatches: [],
  focus: null,
  openProvinceId: null,
};

function reduce(state: UiState, action: UiAction): UiState {
  switch (action.type) {
    case "navigate":
      return { ...state, view: action.view, infoOpen: false, openProvinceId: null, wantedBuilding: null, forecastOpen: false };
    case "openCapital":
      return {
        ...state, view: "capital", capitalTab: action.tab, wantedBuilding: action.building, infoOpen: false, openProvinceId: null, forecastOpen: false,
      };
    case "openEconomy":
      return { ...state, view: "economy", economyTab: action.tab, infoOpen: false, openProvinceId: null, forecastOpen: false };
    case "openDynasty":
      return { ...state, view: "dynasty", dynastyTab: action.tab, infoOpen: false, openProvinceId: null, forecastOpen: false, personId: null, briefingOpen: false };
    case "openPerson":
      return { ...state, personId: action.id };
    case "showBriefing":
      return { ...state, briefingOpen: action.open };
    case "showForecast":
      return { ...state, forecastOpen: action.open };
    case "postponeEvent":
      return { ...state, postponedEvent: action.week };
    case "openProvince":
      return {
        ...state,
        view: "provinces",
        openProvinceId: action.id,
        selection: action.id === null ? state.selection : { kind: "province", id: action.id },
        infoOpen: false,
      };
    case "select":
      return { ...state, selection: action.selection, infoOpen: action.selection !== null };
    case "showOnMap":
      return {
        ...state,
        view: "map",
        selection: action.selection,
        infoOpen: true,
        focus: { selection: action.selection },
      };
    case "showThrone":
      return { ...state, selection: null, infoOpen: true };
    case "closeInfo":
      return { ...state, selection: null, infoOpen: false };
    case "dismissDispatch":
      return { ...state, dismissedDispatches: [...state.dismissedDispatches, action.id] };
  }
}

function destinationOf(remedy: Remedy): UiAction {
  switch (remedy.kind) {
    case "build":
      return { type: "openCapital", tab: "build", building: remedy.type };
    case "expand":
      return { type: "openCapital", tab: "growth", building: null };
    case "market":
      return { type: "openEconomy", tab: "market" };
    case "decree":
    case "tax":
      return { type: "openEconomy", tab: "council" };
  }
}

interface GameUi extends UiState {
  navigate(view: ViewId): void;
  openCapital(tab: CapitalTab, building?: BuildingType): void;
  openEconomy(tab: EconomyTab): void;
  openDynasty(tab: DynastyTab): void;
  /** Ouvre la fiche d'une personne, ou la ferme. */
  openPerson(id: CharacterId | null): void;
  showBriefing(open: boolean): void;
  /** Ouvre l'écran où un conseil peut être suivi. */
  followRemedy(remedy: Remedy): void;
  showForecast(open: boolean): void;
  postponeEvent(week: number | null): void;
  select(selection: Selection | null): void;
  showOnMap(selection: Selection): void;
  /** Ouvre la fiche complète d'une province, ou revient à la liste. */
  openProvince(id: ProvinceId | null): void;
  showThrone(): void;
  closeInfo(): void;
  dismissDispatch(id: string): void;
  follow(target: DispatchTarget): void;
}

const GameUiContext = createContext<GameUi | null>(null);

export function useGameUi(): GameUi {
  const context = useContext(GameUiContext);
  if (!context) throw new Error("useGameUi doit être utilisé dans GameUiProvider");
  return context;
}

/** État de l'interface : vue ouverte et sélection, synchronisées avec la carte. */
export function GameUiProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reduce, INITIAL_STATE);
  const { selection, focus } = state;

  useEffect(
    () =>
      gameEvents.on("map:selected", (event) =>
        dispatch({ type: "select", selection: event.selection }),
      ),
    [],
  );

  useEffect(() => {
    const send = () => gameEvents.emit("selection:changed", { selection });
    send();
    // La carte peut démarrer après la première sélection.
    return gameEvents.on("game:ready", send);
  }, [selection]);

  // Après la sélection : le déplacement demandé l'emporte sur le recentrage automatique.
  useEffect(() => {
    if (focus) gameEvents.emit("map:focus", focus);
  }, [focus]);

  const value = useMemo<GameUi>(
    () => ({
      ...state,
      navigate: (view) => dispatch({ type: "navigate", view }),
      openCapital: (tab, building) => dispatch({ type: "openCapital", tab, building: building ?? null }),
      openEconomy: (tab) => dispatch({ type: "openEconomy", tab }),
      openDynasty: (tab) => dispatch({ type: "openDynasty", tab }),
      openPerson: (id) => dispatch({ type: "openPerson", id }),
      showBriefing: (open) => dispatch({ type: "showBriefing", open }),
      followRemedy: (remedy) => dispatch(destinationOf(remedy)),
      showForecast: (open) => dispatch({ type: "showForecast", open }),
      postponeEvent: (week) => dispatch({ type: "postponeEvent", week }),
      select: (target) => dispatch({ type: "select", selection: target }),
      showOnMap: (target) => dispatch({ type: "showOnMap", selection: target }),
      openProvince: (id) => dispatch({ type: "openProvince", id }),
      showThrone: () => dispatch({ type: "showThrone" }),
      closeInfo: () => dispatch({ type: "closeInfo" }),
      dismissDispatch: (id) => dispatch({ type: "dismissDispatch", id }),
      follow: (target) =>
        target.kind === "view"
          ? dispatch({ type: "navigate", view: target.view })
          : dispatch({ type: "showOnMap", selection: target.selection }),
    }),
    [state],
  );

  return <GameUiContext value={value}>{children}</GameUiContext>;
}
