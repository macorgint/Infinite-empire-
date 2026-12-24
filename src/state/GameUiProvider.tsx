"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import type { DispatchTarget, ProvinceId, Selection, ViewId } from "@/core/types";
import { gameEvents } from "@/game/bridge/gameEvents";

interface UiState {
  view: ViewId;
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
  | { type: "select"; selection: Selection | null }
  | { type: "showOnMap"; selection: Selection }
  | { type: "openProvince"; id: ProvinceId | null }
  | { type: "showThrone" }
  | { type: "closeInfo" }
  | { type: "dismissDispatch"; id: string };

const INITIAL_STATE: UiState = {
  view: "map",
  selection: null,
  infoOpen: false,
  dismissedDispatches: [],
  focus: null,
  openProvinceId: null,
};

function reduce(state: UiState, action: UiAction): UiState {
  switch (action.type) {
    case "navigate":
      return { ...state, view: action.view, infoOpen: false, openProvinceId: null };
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

interface GameUi extends UiState {
  navigate(view: ViewId): void;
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
