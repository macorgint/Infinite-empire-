import { NO_COUNSEL, isSoundCounsel } from "@/core/advisor/counsel";
import { NO_ANNALS, isSoundAnnals, unpackChronicle } from "@/core/annals";
import { DEFAULT_DIFFICULTY, beginAt, isSoundDifficulty } from "@/core/difficulty";
import { NO_STORY, isSoundStory } from "@/core/story/state";
import type { Campaign } from "@/core/types";

/*
 * Vers la version 13. Une partie d'avant les niveaux se jouait avec les règles de Prince : elle y reste. Les récits,
 * l'historien et le Conseil partent de rien, et la chronique déjà écrite n'est pas touchée.
 */
export const foreseeStory = (saved: Campaign): Campaign => ({ ...saved, dynasty: unpackChronicle(saved.dynasty), difficulty: saved.difficulty ?? beginAt(DEFAULT_DIFFICULTY), story: saved.story ?? NO_STORY, annals: saved.annals ?? NO_ANNALS, counsel: saved.counsel ?? NO_COUNSEL });

/** Une section abîmée repart de zéro ; le reste de la partie n'a pas à en souffrir. */
export function mendStory(campaign: Campaign): { campaign: Campaign; isMended: boolean } {
  if (!campaign.realm) return { campaign, isMended: false };
  const patch: Partial<Campaign> = {};
  if (!isSoundDifficulty(campaign.difficulty)) patch.difficulty = beginAt(DEFAULT_DIFFICULTY);
  if (!isSoundStory(campaign.story, campaign)) patch.story = NO_STORY;
  if (!isSoundAnnals(campaign.annals)) patch.annals = NO_ANNALS;
  if (!isSoundCounsel(campaign.counsel)) patch.counsel = NO_COUNSEL;
  return Object.keys(patch).length === 0 ? { campaign, isMended: false } : { campaign: { ...campaign, ...patch }, isMended: true };
}
