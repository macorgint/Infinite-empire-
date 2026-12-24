import type { Building, CapitalLevel, Selection } from "@/core/types";

/**
 * Seul point de contact entre l'interface React et les scènes Phaser.
 * Ce module n'importe ni React ni Phaser.
 */
export interface GameEventMap {
  /** Phaser vers interface */
  "game:ready": undefined;
  "game:stopped": undefined;
  "camera:changed": { zoom: number };
  "map:selected": { selection: Selection | null };
  /** Interface vers Phaser */
  "camera:zoom": { direction: 1 | -1 };
  "camera:reset": undefined;
  "selection:changed": { selection: Selection | null };
  /** Largeur de carte, en pixels CSS, cachée à droite par le panneau d'information. */
  "map:inset": { right: number };
  "map:focus": { selection: Selection };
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
