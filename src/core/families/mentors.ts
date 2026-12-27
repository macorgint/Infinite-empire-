import { isTravelling, retinueOf } from "@/core/empire/duties";
import type { Campaign, Character, CharacterId } from "@/core/types";

/** Maîtres possibles d'un enfant : adultes de la maison et de la cour présents à Memphis, deux élèves au plus chacun. */
export function availableMentors(campaign: Campaign, childId: CharacterId): readonly Character[] {
  const { education } = campaign.families;
  const pupils = (id: CharacterId) => Object.entries(education).filter(([child, { mentorId, grade }]) => child !== childId && mentorId === id && grade === null && campaign.dynasty.characters[child]?.deathWeek === null).length;
  return retinueOf(campaign).filter(({ id }) => id !== childId && !isTravelling(campaign, id) && pupils(id) < 2);
}
