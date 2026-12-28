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
import type { CharacterId, JournalLink, KingdomId, ProvinceId, Selection, BuildingType, SettlementId, TechId, UnitId, ViewId, WorkId } from "@/core/types";
import { gameEvents } from "@/game/bridge/gameEvents";
import { MAP_FILTERS, MAP_MODES, type MapFilter, type MapMode } from "@/game/map/mapPlan";

export const CAPITAL_TABS = ["overview", "build", "people", "work", "model"] as const;
export type CapitalTab = (typeof CAPITAL_TABS)[number];
export const ECONOMY_TABS = ["overview", "production", "population", "treasury", "market", "council", "report"] as const;
export type EconomyTab = (typeof ECONOMY_TABS)[number];
export const DYNASTY_TABS: readonly DynastyTab[] = ["ruler", "family", "registry", "household", "houses", "unions", "succession", "court", "chronicle", "goals"];

export const MILITARY_TABS = ["overview", "armies", "commanders", "recruit", "reports"] as const;
export type MilitaryTab = (typeof MILITARY_TABS)[number];

export const DIPLOMACY_TABS = ["courts", "blocs", "summat", "spies", "council", "world"] as const;
export type DiplomacyTab = (typeof DIPLOMACY_TABS)[number];

export const GOVERNMENT_TABS = ["factions", "council", "provinces"] as const;
export type GovernmentTab = (typeof GOVERNMENT_TABS)[number];

export const TRADE_TABS = ["routes", "caravans", "market", "contracts", "summat", "partners", "covert"] as const;
export type TradeTab = (typeof TRADE_TABS)[number];

/** Route que le joueur prépare sur la carte. Rien n'existe dans la partie avant sa confirmation. */
export interface RouteDraft {
  originId: SettlementId | null;
  siteId: SettlementId | null;
  /** Bout que le prochain appui sur la carte désigne. */
  picking: "origin" | "destination" | null;
}

/** Case que le joueur cherche sur la carte : pour une ville nouvelle, ou pour un ouvrage. */
export type Siting =
  | { purpose: "city"; landId: ProvinceId; tile: number | null }
  | { purpose: "work"; cityId: SettlementId; work: WorkId; tile: number | null };

/** Fenêtres que l'on ouvre par-dessus n'importe quel écran. */
export type GameWindow = "settingsOpen" | "worldOpen" | "advisorOpen";

interface UiState {
  view: ViewId;
  capitalTab: CapitalTab;
  economyTab: EconomyTab;
  dynastyTab: DynastyTab;
  militaryTab: MilitaryTab;
  governmentTab: GovernmentTab;
  tradeTab: TradeTab;
  mapMode: MapMode;
  /** Lecture choisie dans chaque plan. */
  filters: Readonly<Record<MapMode, MapFilter>>;
  diplomacyTab: DiplomacyTab;
  routeDraft: RouteDraft | null;
  siting: Siting | null;
  /** Ville ouverte dans l'écran des villes ; nulle pour Memses. */
  cityId: SettlementId | null;
  /** Attaque que le joueur étudie avant de l'ordonner. */
  battlePlan: { armyId: string; landId: ProvinceId } | null;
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
  /** Personne pour qui l'on cherche un parti dans le registre ; nulle pour la première qui est libre. */
  matchFor: CharacterId | null;
  briefingOpen: boolean;
  /** Bâtiment à montrer dans le catalogue, quand un conseil y renvoie. */
  wantedBuilding: BuildingType | WorkId | null;
  /** Technique à montrer dans l'arbre, quand un chantier la demande. */
  wantedTech: TechId | null;
  forecastOpen: boolean;
  settingsOpen: boolean;
  worldOpen: boolean;
  /** Salle du Conseil impérial. */
  advisorOpen: boolean;
  /** Semaine où le joueur a mis de côté l'événement, la décision ou la succession ; la question suivante s'ouvre d'elle-même. */
  postponedEvent: number | null;
  selection: Selection | null;
  /** Sur petit écran, le panneau d'information s'ouvre par-dessus la vue. */
  infoOpen: boolean;
  /** Lieu à montrer sur la carte ; un nouvel objet relance le déplacement. */
  focus: { selection: Selection } | null;
  /** Province dont la fiche complète est ouverte dans la vue Provinces. */
  openProvinceId: ProvinceId | null;
  /** Case choisie sur la carte pour la prochaine expédition. */
  expeditionTile: number | null;
}

type UiAction =
  | { type: "navigate"; view: ViewId }
  | { type: "openCapital"; tab: CapitalTab; building: BuildingType | WorkId | null }
  | { type: "openEconomy"; tab: EconomyTab }
  | { type: "openDynasty"; tab: DynastyTab }
  | { type: "openPerson"; id: CharacterId | null }
  | { type: "showInTree"; id: CharacterId | null }
  | { type: "openRegistry"; id: CharacterId | null }
  | { type: "openMilitary"; tab: MilitaryTab; landId?: ProvinceId | null; unit?: UnitId }
  | { type: "openGovernment"; tab: GovernmentTab }
  | { type: "openTrade"; tab: TradeTab }
  | { type: "openKingdom"; id: KingdomId | null }
  | { type: "prepareWar"; id: KingdomId | null }
  | { type: "openBattle"; id: string | null }
  | { type: "march"; armyId: string | null; landId?: ProvinceId }
  | { type: "setMapMode"; mode: MapMode }
  | { type: "setFilter"; mode: MapMode; filter: MapFilter }
  | { type: "openDiplomacy"; tab: DiplomacyTab }
  | { type: "draftRoute"; draft: RouteDraft | null }
  | { type: "site"; siting: Siting | null }
  | { type: "openCity"; id: SettlementId | null; tab: CapitalTab; building: BuildingType | WorkId | null }
  | { type: "openTech"; id: TechId }
  | { type: "planBattle"; plan: UiState["battlePlan"] }
  | { type: "showBriefing"; open: boolean }
  | { type: "showForecast"; open: boolean }
  | { type: "showWindow"; window: GameWindow; open: boolean }
  | { type: "postponeEvent"; week: number | null }
  | { type: "select"; selection: Selection | null; fromMap?: boolean }
  | { type: "showOnMap"; selection: Selection }
  | { type: "openProvince"; id: ProvinceId | null }
  | { type: "showThrone" }
  | { type: "closeInfo" }
  | { type: "planExpedition"; tile: number | null };

const INITIAL_STATE: UiState = {
  view: "map",
  capitalTab: "overview",
  economyTab: "overview",
  dynastyTab: "ruler",
  militaryTab: "overview",
  governmentTab: "factions",
  tradeTab: "routes",
  mapMode: "political",
  filters: Object.fromEntries(MAP_MODES.map((mode) => [mode, MAP_FILTERS[mode][0]])) as UiState["filters"],
  diplomacyTab: "courts",
  routeDraft: null,
  siting: null,
  cityId: null,
  battlePlan: null,
  openKingdomId: null,
  warTargetId: null,
  battleId: null,
  marchingId: null,
  recruiting: { landId: null, unit: "infantry" },
  personId: null,
  treeFocus: null,
  matchFor: null,
  briefingOpen: false,
  wantedBuilding: null,
  wantedTech: null,
  forecastOpen: false,
  settingsOpen: false,
  worldOpen: false,
  advisorOpen: false,
  postponedEvent: null,
  selection: null,
  infoOpen: false,
  focus: null,
  openProvinceId: null,
  expeditionTile: null,
};

/** Ce qui se referme quand on change d'écran. */
const CLOSED = {
  infoOpen: false, openProvinceId: null, openKingdomId: null, wantedBuilding: null, wantedTech: null, forecastOpen: false, briefingOpen: false, warTargetId: null, battleId: null, marchingId: null, routeDraft: null, siting: null, battlePlan: null,
} as const;

function reduce(state: UiState, action: UiAction): UiState {
  switch (action.type) {
    case "navigate":
      return { ...state, ...CLOSED, view: action.view };
    case "openCapital":
      return { ...state, ...CLOSED, view: "capital", capitalTab: action.tab, cityId: null, wantedBuilding: action.building };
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
      return { ...state, ...CLOSED, view: "diplomacy", diplomacyTab: "courts", openKingdomId: action.id };
    case "prepareWar":
      return { ...state, warTargetId: action.id };
    case "openBattle":
      return { ...state, battleId: action.id };
    case "march":
      return action.armyId === null ? { ...state, marchingId: null } : { ...state, ...CLOSED, view: "map", marchingId: action.armyId, selection: action.landId ? { kind: "province", id: action.landId } : null, infoOpen: action.landId !== undefined };
    case "setMapMode":
      return { ...state, mapMode: action.mode };
    case "setFilter":
      return { ...state, filters: { ...state.filters, [action.mode]: action.filter } };
    case "openDiplomacy":
      return { ...state, ...CLOSED, view: "diplomacy", diplomacyTab: action.tab };
    case "draftRoute":
      if (action.draft === null) return { ...state, routeDraft: null, infoOpen: false, selection: null };
      return state.view === "map" ? { ...state, routeDraft: action.draft, marchingId: null, mapMode: "trade", infoOpen: true } : { ...state, ...CLOSED, view: "map", routeDraft: action.draft, mapMode: "trade", infoOpen: true };
    case "site":
      // Chercher une case montre la carte ; y renoncer laisse le joueur où il est.
      if (action.siting === null) return { ...state, siting: null, infoOpen: false, selection: null };
      return state.view === "map" ? { ...state, siting: action.siting, routeDraft: null, marchingId: null, infoOpen: true } : { ...state, ...CLOSED, view: "map", siting: action.siting, infoOpen: true };
    case "openCity":
      return { ...state, ...CLOSED, view: "capital", capitalTab: action.tab, cityId: action.id, wantedBuilding: action.building };
    case "openTech":
      return { ...state, ...CLOSED, view: "technology", wantedTech: action.id };
    case "planBattle":
      return { ...state, battlePlan: action.plan };
    case "showInTree":
      return { ...state, ...CLOSED, view: "dynasty", dynastyTab: "family", personId: null, treeFocus: action.id };
    case "openRegistry":
      return { ...state, ...CLOSED, view: "dynasty", dynastyTab: "registry", personId: null, matchFor: action.id };
    case "openPerson":
      return { ...state, personId: action.id };
    case "showBriefing":
      return { ...state, briefingOpen: action.open };
    case "showForecast":
      return { ...state, forecastOpen: action.open };
    case "showWindow":
      return { ...state, [action.window]: action.open };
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
      // Pendant le choix d'une ville, la route en préparation écoute la carte elle-même ; un appui égaré ne la fait pas perdre.
      if ((state.routeDraft || state.siting) && action.fromMap) return state;
      return { ...state, selection: action.selection, infoOpen: action.selection !== null, routeDraft: null, siting: null };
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
      return { ...state, selection: null, infoOpen: false, routeDraft: null, siting: null };
  }
}

const adviceAction = (target: AdviceTarget): UiAction => {
  switch (target.kind) {
    case "land":
      return { type: "openProvince", id: target.id };
    case "kingdom":
      return { type: "openKingdom", id: target.id };
    case "army":
      return { type: "showOnMap", selection: { kind: "army", id: target.id } };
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
      return link.view === "families" ? { type: "openDynasty", tab: "houses" } : link.view === "spies" || link.view === "blocs" ? { type: "openDiplomacy", tab: link.view } : link.view === "covert" ? { type: "openTrade", tab: "covert" } : { type: "navigate", view: link.view };
  }
};

function destinationOf(remedy: Remedy): UiAction {
  switch (remedy.kind) {
    case "build":
      return { type: "openCapital", tab: "build", building: remedy.type };
    case "expand":
      return { type: "openCapital", tab: "overview", building: null };
    case "market":
      return { type: "openEconomy", tab: "market" };
    case "decree":
    case "tax":
      return { type: "openEconomy", tab: "council" };
  }
}

interface GameUi extends UiState {
  navigate(view: ViewId): void;
  openCapital(tab: CapitalTab, building?: BuildingType | WorkId): void;
  openEconomy(tab: EconomyTab): void;
  openDynasty(tab: DynastyTab): void;
  /** Ouvre la fiche d'une personne, ou la ferme. */
  openPerson(id: CharacterId | null): void;
  showInTree(id: CharacterId | null): void;
  /** Ouvre le registre des mariages pour une personne de la famille. */
  openRegistry(id: CharacterId | null): void;
  openMilitary(tab: MilitaryTab, options?: { landId?: ProvinceId | null; unit?: UnitId }): void;
  openGovernment(tab: GovernmentTab): void;
  /** Ouvre la fiche d'un royaume, ou revient à la liste. */
  openKingdom(id: KingdomId | null): void;
  prepareWar(id: KingdomId | null): void;
  openBattle(id: string | null): void;
  /** Demande une destination pour une armée, sur la carte. */
  march(armyId: string | null, landId?: ProvinceId): void;
  setMapMode(mode: MapMode): void;
  setFilter(mode: MapMode, filter: MapFilter): void;
  openDiplomacy(tab: DiplomacyTab): void;
  /** Prépare une route sur la carte, ou abandonne. */
  draftRoute(draft: RouteDraft | null): void;
  /** Cherche une case sur la carte, ou abandonne. */
  site(siting: Siting | null): void;
  /** Ouvre une ville de l'empire, sur la rubrique et le bâtiment voulus. */
  openCity(id: SettlementId | null, tab?: CapitalTab, building?: BuildingType | WorkId): void;
  openTech(id: TechId): void;
  planBattle(plan: { armyId: string; landId: ProvinceId } | null): void;
  showBriefing(open: boolean): void;
  /** Ouvre l'écran où un conseil peut être suivi. */
  followRemedy(remedy: Remedy): void;
  showForecast(open: boolean): void;
  showWindow(window: GameWindow, open: boolean): void;
  postponeEvent(week: number | null): void;
  select(selection: Selection | null): void;
  showOnMap(selection: Selection): void;
  /** Ouvre la fiche complète d'une province, ou revient à la liste. */
  openProvince(id: ProvinceId | null): void;
  showThrone(): void;
  closeInfo(): void;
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
        dispatch({ type: "select", selection: event.selection, fromMap: true }),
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
      openRegistry: (id) => dispatch({ type: "openRegistry", id }),
      openPerson: (id) => dispatch({ type: "openPerson", id }),
      openMilitary: (tab, options) => dispatch({ type: "openMilitary", tab, ...options }),
      openGovernment: (tab) => dispatch({ type: "openGovernment", tab }),
      openKingdom: (id) => dispatch({ type: "openKingdom", id }),
      prepareWar: (id) => dispatch({ type: "prepareWar", id }),
      openBattle: (id) => dispatch({ type: "openBattle", id }),
      march: (armyId, landId) => dispatch({ type: "march", armyId, landId }),
      setMapMode: (mode) => dispatch({ type: "setMapMode", mode }),
      setFilter: (mode, filter) => dispatch({ type: "setFilter", mode, filter }),
      openDiplomacy: (tab) => dispatch({ type: "openDiplomacy", tab }),
      draftRoute: (draft) => dispatch({ type: "draftRoute", draft }),
      site: (siting) => dispatch({ type: "site", siting }),
      openCity: (id, tab, building) => dispatch({ type: "openCity", id, tab: tab ?? "overview", building: building ?? null }),
      openTech: (id) => dispatch({ type: "openTech", id }),
      planBattle: (plan) => dispatch({ type: "planBattle", plan }),
      showBriefing: (open) => dispatch({ type: "showBriefing", open }),
      followRemedy: (remedy) => dispatch(destinationOf(remedy)),
      showForecast: (open) => dispatch({ type: "showForecast", open }),
      showWindow: (window, open) => dispatch({ type: "showWindow", window, open }),
      postponeEvent: (week) => dispatch({ type: "postponeEvent", week }),
      select: (target) => dispatch({ type: "select", selection: target }),
      showOnMap: (target) => dispatch({ type: "showOnMap", selection: target }),
      openProvince: (id) => dispatch({ type: "openProvince", id }),
      showThrone: () => dispatch({ type: "showThrone" }),
      closeInfo: () => dispatch({ type: "closeInfo" }),
      openLink: (link) => dispatch(linkAction(link)),
      openTrade: (tab) => dispatch({ type: "openTrade", tab }),
      planExpedition: (tile) => dispatch({ type: "planExpedition", tile }),
      follow: (target) => dispatch(adviceAction(target)),
    }),
    [state],
  );

  return <GameUiContext value={value}>{children}</GameUiContext>;
}
