import type { Building, CapitalLevel, JournalLink, Point, ProvinceId, Selection, TileId } from "@/core/types";
import type { CellPlan, CivicPlan, ConvoyPlan } from "../map/civicPlan";
import type { LivePlan } from "../map/livePlan";
import type { MapPlan } from "../map/mapPlan";
import type { RouteLine } from "../map/routePlan";

/**
 * Seul point de contact entre l'interface React et les scènes Phaser.
 * Ce module n'importe ni React ni Phaser.
 */
export interface GameEventMap {
  /** Phaser vers interface */
  /** La scène écoute l'interface ; `game:ready` viendra quand le terrain sera dessiné. */
  "game:started": undefined;
  "game:ready": undefined;
  "game:stopped": undefined;
  "camera:changed": { zoom: number };
  /** Case survolée de près, et la place du pointeur en pixels CSS dans la carte. */
  "map:hovered": { tile: TileId; x: number; y: number } | null;
  "map:selected": { selection: Selection | null };
  /** Appui sur une expédition ou une caravane. */
  "map:opened": { link: JournalLink };
  /** Interface vers Phaser */
  "camera:zoom": { direction: 1 | -1 };
  "camera:reset": undefined;
  "selection:changed": { selection: Selection | null };
  /** Largeur de carte, en pixels CSS, cachée à droite par le panneau d'information. */
  "map:inset": { right: number };
  "map:focus": { selection: Selection };
  /** Plan politique : territoires, armées, guerres et routes. */
  "plan:changed": { plan: MapPlan };
  /** Brouillard, expéditions et caravanes : ce qui change d'un jour à l'autre. */
  "live:changed": { plan: LivePlan };
  /** Villes, ouvrages et routes posés sur la carte. */
  "civic:changed": { plan: CivicPlan };
  /** Convois du jour ; `pace` : durée d'un jour en millisecondes, nulle quand le temps est arrêté. */
  "convoys:changed": { convoys: readonly ConvoyPlan[]; pace: number | null };
  /** Cases colorées, case étudiée ; `isPicking` : le prochain appui désigne une case, à tous les zooms. */
  "cells:changed": { cells: readonly CellPlan[]; chosen: number | null; isPicking: boolean };
  /** Routes commerciales et leur état ; `isBold` sur le plan du commerce. */
  "routes:changed": { lines: readonly RouteLine[]; isBold: boolean };
  /** Ordre que le joueur étudie avant de le donner : une marche ou une route. */
  "preview:changed": { march: readonly ProvinceId[] | null; route: readonly Point[] | null };
  "capital:changed": { level: CapitalLevel; buildings: readonly Building[] };
}

type Handler<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void;
type EmitArgs<K extends keyof GameEventMap> = GameEventMap[K] extends undefined
  ? []
  : [payload: GameEventMap[K]];

const handlers: { [K in keyof GameEventMap]?: Set<Handler<K>> } = {};

export const gameEvents = {
  /** Abonne une fonction et renvoie celle qui la désabonne. */
  on<K extends keyof GameEventMap>(event: K, handler: Handler<K>): () => void {
    const existing = handlers[event] as Set<Handler<K>> | undefined;
    const set = existing ?? new Set<Handler<K>>();
    if (!existing) Object.assign(handlers, { [event]: set });
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  },

  emit<K extends keyof GameEventMap>(event: K, ...args: EmitArgs<K>): void {
    const set = handlers[event] as Set<Handler<K>> | undefined;
    set?.forEach((handler) => handler(args[0] as GameEventMap[K]));
  },
};
