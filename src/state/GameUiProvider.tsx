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
import type { AdviceTarget } from "@/core/realm";
import type { BuildingType, CharacterId, JournalLink, KingdomId, ProvinceId, Selection, UnitId, ViewId } from "@/core/types";
import { gameEvents } from "@/game/bridge/gameEvents";
import type { EconomicLens, MapMode } from "@/game/map/mapPlan";

export const CAPITAL_TABS = ["city", "build", "growth"] as const;
export type CapitalTab = (typeof CAPITAL_TABS)[number];
export const ECONOMY_TABS = ["overview", "production", "population", "treasury", "market", "council", "report"] as const;
export type EconomyTab = (typeof ECONOMY_TABS)[number];
export const DYNASTY_TABS: readonly DynastyTab[] = ["ruler", "family", "houses", "succession", "court", "chronicle", "goals"];

export const MILITARY_TABS = ["armies", "recruit", "reports"] as const;
export type MilitaryTab = (typeof MILITARY_TABS)[number];

export const GOVERNMENT_TABS = ["factions", "council", "provinces"] as const;
export type GovernmentTab = (typeof GOVERNMENT_TABS)[number];

export const TRADE_TABS = ["routes", "market", "contracts", "partners", "covert"] as const;
export type TradeTab = (typeof TRADE_TABS)[number];

interface UiState {
  view: ViewId;
  capitalTab: CapitalTab;
  economyTab: EconomyTab;
  dynastyTab: DynastyTab;
  militaryTab: MilitaryTab;
  governmentTab: GovernmentTab;
  tradeTab: TradeTab;
  mapMode: MapMode;
  /** Lecture choisie dans le plan économique. */
  economicLens: EconomicLens;
  /** Royaume étranger dont la fiche est ouverte dans la vue Diplomatie. */
  openKingdomId: KingdomId | null;
  /** Royaume contre lequel le joueur prépare une guerre. */
  warTargetId: KingdomId | null;
  /** Rapport de bataille ouvert. */
  battleId: string | null;
  /** Armée qui attend une destination sur la carte. */
  marchingId: string | null;
  /** Recrutement demandé depuis une province ou un conseil. */
  recruiting: { landId: ProvinceId | null; unit: UnitId };
  /** Personne dont la fiche est ouverte, par-dessus la vue. */
  personId: CharacterId | null;
  /** Personne dont l'arbre de famille part ; nulle pour le souverain. */
  treeFocus: CharacterId | null;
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
  /** Case choisie sur la carte pour la prochaine expédition. */
  expeditionTile: number | null;
}

type UiAction =
  | { type: "navigate"; view: ViewId }
  | { type: "openCapital"; tab: CapitalTab; building: BuildingType | null }
  | { type: "openEconomy"; tab: EconomyTab }
  | { type: "openDynasty"; tab: DynastyTab }
  | { type: "openPerson"; id: CharacterId | null }
  | { type: "showInTree"; id: CharacterId | null }
  | { type: "openMilitary"; tab: MilitaryTab; landId?: ProvinceId | null; unit?: UnitId }
  | { type: "openGovernment"; tab: GovernmentTab }
  | { type: "openTrade"; tab: TradeTab }
  | { type: "openKingdom"; id: KingdomId | null }
  | { type: "prepareWar"; id: KingdomId | null }
  | { type: "openBattle"; id: string | null }
  | { type: "march"; armyId: string | null }
  | { type: "setMapMode"; mode: MapMode }
  | { type: "setLens"; lens: EconomicLens }
  | { type: "showBriefing"; open: boolean }
  | { type: "showForecast"; open: boolean }
  | { type: "postponeEvent"; week: number | null }
  | { type: "select"; selection: Selection | null }
  | { type: "showOnMap"; selection: Selection }
  | { type: "openProvince"; id: ProvinceId | null }
  | { type: "showThrone" }
  | { type: "closeInfo" }
  | { type: "planExpedition"; tile: number | null }
  | { type: "dismissDispatch"; id: string };

const INITIAL_STATE: UiState = {
  view: "map",
  capitalTab: "city",
  economyTab: "overview",
  dynastyTab: "ruler",
  militaryTab: "armies",
  governmentTab: "factions",
  tradeTab: "routes",
  mapMode: "political",
  economicLens: "production",
  openKingdomId: null,
  warTargetId: null,
  battleId: null,
  marchingId: null,
  recruiting: { landId: null, unit: "infantry" },
  personId: null,
  treeFocus: null,
  briefingOpen: false,
  wantedBuilding: null,
  forecastOpen: false,
  postponedEvent: null,
  selection: null,
  infoOpen: false,
  dismissedDispatches: [],
  focus: null,
  openProvinceId: null,
  expeditionTile: null,
};

/** Ce qui se referme quand on change d'écran. */
const CLOSED = {
  infoOpen: false, openProvinceId: null, openKingdomId: null, wantedBuilding: null, forecastOpen: false, briefingOpen: false, warTargetId: null, battleId: null, marchingId: null,
} as const;

function reduce(state: UiState, action: UiAction): UiState {
  switch (action.type) {
    case "navigate":
      return { ...state, ...CLOSED, view: action.view };
    case "openCapital":
      return { ...state, ...CLOSED, view: "capital", capitalTab: action.tab, wantedBuilding: action.building };
    case "openEconomy":
      return { ...state, ...CLOSED, view: "economy", economyTab: action.tab };
    case "openDynasty":
      return { ...state, ...CLOSED, view: "dynasty", dynastyTab: action.tab, personId: null };
    case "openMilitary":
      return {
        ...state, ...CLOSED, view: "military", militaryTab: action.tab,
        recruiting: { landId: action.landId === undefined ? state.recruiting.landId : action.landId, unit: action.unit ?? state.recruiting.unit },
      };
    case "openGovernment":
      return { ...state, ...CLOSED, view: "government", governmentTab: action.tab };
    case "openTrade":
      return { ...state, ...CLOSED, view: "trade", tradeTab: action.tab };
    case "planExpedition":
      return { ...state, ...CLOSED, view: "exploration", expeditionTile: action.tile };
    case "openKingdom":
      return { ...state, ...CLOSED, view: "diplomacy", openKingdomId: action.id };
    case "prepareWar":
      return { ...state, warTargetId: action.id };
    case "openBattle":
      return { ...state, battleId: action.id };
    case "march":
      return action.armyId === null ? { ...state, marchingId: null } : { ...state, ...CLOSED, view: "map", marchingId: action.armyId };
    case "setMapMode":
      return { ...state, mapMode: action.mode };
    case "setLens":
      return { ...state, economicLens: action.lens };
    case "showInTree":
      return { ...state, ...CLOSED, view: "dynasty", dynastyTab: "family", personId: null, treeFocus: action.id };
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
        ...state, ...CLOSED,
        view: "provinces",
        openProvinceId: action.id,
        selection: action.id === null ? state.selection : { kind: "province", id: action.id },
      };
    case "select":
      return { ...state, selection: action.selection, infoOpen: action.selection !== null };
    case "showOnMap":
      return {
        ...state, ...CLOSED,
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

const adviceAction = (target: AdviceTarget): UiAction => {
  switch (target.kind) {
    case "land":
      return { type: "openProvince", id: target.id };
    case "kingdom":
      return { type: "openKingdom", id: target.id };
    case "army":
      return { type: "openMilitary", tab: "armies" };
    case "view":
      return { type: "navigate", view: target.view };
  }
};

/** Écran où une nouvelle se lit en détail. */
const linkAction = (link: JournalLink): UiAction => {
  switch (link.to) {
    case "land":
      return { type: "openProvince", id: link.id };
    case "kingdom":
      return { type: "openKingdom", id: link.id };
    case "person":
      return { type: "openPerson", id: link.id };
    case "tile":
      return { type: "showOnMap", selection: { kind: "tile", id: link.id } };
    case "view":
      return link.view === "families" ? { type: "openDynasty", tab: "houses" } : link.view === "covert" ? { type: "openTrade", tab: "covert" } : { type: "navigate", view: link.view };
  }
};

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
  showInTree(id: CharacterId | null): void;
  openMilitary(tab: MilitaryTab, options?: { landId?: ProvinceId | null; unit?: UnitId }): void;
  openGovernment(tab: GovernmentTab): void;
  /** Ouvre la fiche d'un royaume, ou revient à la liste. */
  openKingdom(id: KingdomId | null): void;
  prepareWar(id: KingdomId | null): void;
  openBattle(id: string | null): void;
  /** Demande une destination pour une armée, sur la carte. */
  march(armyId: string | null): void;
  setMapMode(mode: MapMode): void;
  setLens(lens: EconomicLens): void;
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
  follow(target: AdviceTarget): void;
  openLink(link: JournalLink): void;
  openTrade(tab: TradeTab): void;
  /** Prépare une expédition vers une case, ou oublie la destination. */
  planExpedition(tile: number | null): void;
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

  useEffect(() => gameEvents.on("map:opened", ({ link }) => dispatch(linkAction(link))), []);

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
      showInTree: (id) => dispatch({ type: "showInTree", id }),
      openPerson: (id) => dispatch({ type: "openPerson", id }),
      openMilitary: (tab, options) => dispatch({ type: "openMilitary", tab, ...options }),
      openGovernment: (tab) => dispatch({ type: "openGovernment", tab }),
      openKingdom: (id) => dispatch({ type: "openKingdom", id }),
      prepareWar: (id) => dispatch({ type: "prepareWar", id }),
      openBattle: (id) => dispatch({ type: "openBattle", id }),
      march: (armyId) => dispatch({ type: "march", armyId }),
      setMapMode: (mode) => dispatch({ type: "setMapMode", mode }),
      setLens: (lens) => dispatch({ type: "setLens", lens }),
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
      openLink: (link) => dispatch(linkAction(link)),
      openTrade: (tab) => dispatch({ type: "openTrade", tab }),
      planExpedition: (tile) => dispatch({ type: "planExpedition", tile }),
      follow: (target) => dispatch(adviceAction(target)),
    }),
    [state],
  );

  return <GameUiContext value={value}>{children}</GameUiContext>;
}
