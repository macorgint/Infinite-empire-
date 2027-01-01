import type { AttributeId, Attributes } from "@/core/types";

export const ATTRIBUTES: readonly AttributeId[] = ["administration", "diplomacy", "military", "scholarship", "charisma"];
export const MAX_ATTRIBUTE = 10;

/** Le `+ 0` efface le zéro négatif, qu'une sauvegarde ne sait pas garder. */
export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value)) + 0;

/** Construit un jeu complet d'attributs, chacun entre 1 et 10. */
export const attributesFrom = (valueOf: (id: AttributeId) => number): Attributes =>
  Object.fromEntries(ATTRIBUTES.map((id) => [id, clamp(Math.round(valueOf(id)), 1, MAX_ATTRIBUTE)])) as Record<AttributeId, number>;

export const totalOf = (attributes: Attributes): number => ATTRIBUTES.reduce((sum, id) => sum + attributes[id], 0);
export const bestOf = (attributes: Attributes): AttributeId => ATTRIBUTES.reduce((best, id) => (attributes[id] > attributes[best] ? id : best));
