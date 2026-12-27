"use client";

import { useSyncExternalStore } from "react";
import { languageNow, subscribeLanguage, type Language } from "@/i18n/language";

/*
 * Réglages du joueur : ils appartiennent à ce navigateur, jamais à une partie. Une nouvelle partie, un
 * chargement ou une sauvegarde abîmée ne les touchent pas.
 */
export type Quality = "light" | "standard" | "high";
export interface Settings {
  /** Finesse du dessin : moins de points et moins d'effets sur les petites machines. */
  quality: Quality;
  /** Mouvements décoratifs de la carte et de la maquette. */
  motion: boolean;
  /** Conseils affichés la première fois que le joueur rencontre un système. */
  hints: boolean;
  /** Panneau du Conseil impérial, sur la carte. */
  aims: boolean;
  /** Panneau du Conseil déplié. */
  advisorOpen: boolean;
}
export const DEFAULT_SETTINGS: Settings = { quality: "standard", motion: true, hints: true, aims: true, advisorOpen: true };
const KEY = "infinite-empire.settings";

let settings: Settings = DEFAULT_SETTINGS;
const listeners = new Set<() => void>();
export const settingsNow = (): Settings => settings;
export const subscribeSettings = (listener: () => void): (() => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Garde ce qui est compris, et remplace le reste par le réglage d'origine. */
export function readSettings(value: unknown): Settings {
  const told = (typeof value === "object" && value !== null ? value : {}) as Partial<Record<keyof Settings, unknown>>;
  const flag = (id: "motion" | "hints" | "aims" | "advisorOpen") => (typeof told[id] === "boolean" ? (told[id] as boolean) : DEFAULT_SETTINGS[id]);
  return { quality: told.quality === "light" || told.quality === "high" ? told.quality : "standard", motion: flag("motion"), hints: flag("hints"), aims: flag("aims"), advisorOpen: flag("advisorOpen") };
}
export function changeSettings(change: Partial<Settings>): void {
  settings = { ...settings, ...change };
  try { window.localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* navigation privée ou mémoire pleine */ }
  for (const listener of listeners) listener();
}
export function recallSettings(): void {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved === null) return;
    settings = readSettings(JSON.parse(saved));
    for (const listener of listeners) listener();
  } catch { /* réglages illisibles : ceux d'origine servent */ }
}

export const useSettings = (): Settings => useSyncExternalStore(subscribeSettings, settingsNow, () => DEFAULT_SETTINGS);
export const useLanguage = (): Language => useSyncExternalStore(subscribeLanguage, languageNow, () => "en" as const);
