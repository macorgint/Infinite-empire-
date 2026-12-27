import { NO_WORKFORCE, isSoundWorkforce, settleWorkforce } from "@/core/cities/labour";
import { refreshCandidates } from "@/core/intelligence/agents";
import { NO_INTELLIGENCE, isSoundIntelligence } from "@/core/intelligence/state";
import { SEASONED_MENTOR, isSoundMentor } from "@/core/mentor/state";
import { NO_STATECRAFT, isSoundStatecraft } from "@/core/statecraft/state";
import type { Campaign } from "@/core/types";

/*
 * Vers la version 12. Rien ne s'efface : la main-d'œuvre se déduit de la ville telle qu'elle est, la grande
 * diplomatie et le renseignement naissent vides, et le guide sait que cette partie a déjà commencé.
 */

export const foreseeStatecraft = (saved: Campaign): Campaign => ({
  ...saved, workforce: saved.workforce ?? NO_WORKFORCE, statecraft: saved.statecraft ?? NO_STATECRAFT, intelligence: saved.intelligence ?? NO_INTELLIGENCE, mentor: saved.mentor ?? SEASONED_MENTOR,
});
/** Une section abîmée repart de zéro ; le reste de la partie n'a pas à en souffrir. */
export function mendStatecraft(campaign: Campaign): { campaign: Campaign; isMended: boolean } {
  if (!campaign.realm) return { campaign, isMended: false };
  const patch: Partial<Campaign> = {};
  if (!isSoundWorkforce(campaign.workforce)) patch.workforce = NO_WORKFORCE;
  if (!isSoundStatecraft(campaign.statecraft, campaign)) patch.statecraft = NO_STATECRAFT;
  if (!isSoundIntelligence(campaign.intelligence, campaign)) patch.intelligence = NO_INTELLIGENCE;
  if (!isSoundMentor(campaign.mentor)) patch.mentor = SEASONED_MENTOR;
  return Object.keys(patch).length === 0 ? { campaign, isMended: false } : { campaign: { ...campaign, ...patch }, isMended: true };
}
/** Installe les métiers de Memphis et les premières recrues. */
export const modernise = (campaign: Campaign): Campaign => refreshCandidates(settleWorkforce(campaign));
