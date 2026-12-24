import type { DeedId, Dynasty, Reign } from "@/core/types";
import { clamp } from "./attributes";
import { devotionOf } from "./effects";
import { editReign } from "./edit";
import { characterOf, governorOf, reignOf } from "./query";
import { loyaltyOf } from "./relationships";
import { gainPrestige } from "./progression";

/*
 * Trois mesures, trois questions :
 * - la légitimité dit si le souverain a le droit de régner ;
 * - la réputation dit si on l'aime ;
 * - le prestige dit ce que l'histoire retiendra.
 */

/** Niveau vers lequel tend la légitimité quand rien ne se passe. */
export function legitimacyTarget(dynasty: Dynasty): number {
  const reign = reignOf(dynasty);
  const { priest } = dynasty.court;
  const holder = priest ? characterOf(dynasty, priest) : null;
  const blessing = holder ? holder.attributes.charisma * devotionOf(loyaltyOf(dynasty, holder)) : 0;
  const { charisma } = governorOf(dynasty).attributes;
  // Régner longtemps et avec éclat finit par faire taire les doutes.
  return clamp(Math.round(44 + (charisma - 5) * 2 + blessing + Math.min(14, reign.prestige / 14) - (dynasty.regentId ? 12 : 0)), 15, 92);
}

export const reputationTarget = (dynasty: Dynasty, satisfaction: number): number =>
  clamp(Math.round(50 + (governorOf(dynasty).attributes.charisma - 5) * 2 + (satisfaction - 55) * 0.35), 15, 85);

/** Plus on s'éloigne de son niveau naturel, plus vite on y revient. */
const towards = (value: number, target: number) => {
  const step = Math.max(2, Math.abs(target - value) * 0.14);
  return value + clamp(target - value, -step, step);
};

/** Une saison passe : les deux mesures reviennent lentement vers leur niveau naturel. */
export const driftStanding = (dynasty: Dynasty, satisfaction: number): Dynasty => {
  const { legitimacy, reputation } = reignOf(dynasty);
  return editReign(dynasty, {
    legitimacy: towards(legitimacy, legitimacyTarget(dynasty)),
    reputation: towards(reputation, reputationTarget(dynasty, satisfaction)),
  });
};

export interface StandingChange {
  legitimacy?: number;
  prestige?: number;
  reputation?: number;
}

export function changeStanding(dynasty: Dynasty, { legitimacy = 0, prestige = 0, reputation = 0 }: StandingChange): Dynasty {
  const reign = reignOf(dynasty);
  const next = legitimacy || reputation
    ? editReign(dynasty, { legitimacy: clamp(reign.legitimacy + legitimacy, 0, 100), reputation: clamp(reign.reputation + reputation, 0, 100) })
    : dynasty;
  return gainPrestige(next, prestige);
}

export function addDeeds(dynasty: Dynasty, deeds: Readonly<Partial<Record<DeedId, number>>>): Dynasty {
  const current = reignOf(dynasty).deeds;
  const entries = (Object.entries(deeds) as [DeedId, number][]).map(([id, points]) => [id, current[id] + points]);
  return entries.length === 0 ? dynasty : editReign(dynasty, { deeds: { ...current, ...Object.fromEntries(entries) } });
}

/** Prestige de toute la maison : ce que chaque règne a laissé. */
export const housePrestige = ({ reigns }: Dynasty): number => reigns.reduce((sum, { prestige }: Reign) => sum + prestige, 0);
