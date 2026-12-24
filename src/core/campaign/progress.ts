import { weekOf } from "@/core/calendar";
import { EXPERIENCE, addDeeds, claimDynastyObjectives, gainExperience, gainPrestige, record, withDynasty } from "@/core/dynasty";
import { claimObjectives } from "@/core/economy";
import type { Campaign, ObjectiveId } from "@/core/types";

/** Objectifs qui marquent la prospérité plus que les travaux. */
const WEALTHY: ReadonlySet<ObjectiveId> = new Set(["steadyBooks", "richTreasury", "weeklyIncome", "prosperity"]);

/** Remet toutes les récompenses gagnées, de l'économie puis de la dynastie, une seule fois chacune. */
export function claimProgress(campaign: Campaign): { campaign: Campaign; reached: readonly ObjectiveId[] } {
  const { campaign: paid, reached } = claimObjectives(campaign);
  const week = weekOf(campaign.day);
  let { dynasty } = paid;
  for (const id of reached) {
    dynasty = addDeeds(gainPrestige(gainExperience(dynasty, EXPERIENCE.economicGoal, week), 4), WEALTHY.has(id) ? { wealth: 2 } : {});
    dynasty = record(dynasty, week, "economicGoal", 1, [], id);
  }
  return { campaign: claimDynastyObjectives(withDynasty(paid, dynasty)), reached };
}
