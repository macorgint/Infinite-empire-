import type { Campaign, HintId, LessonId, Mentor } from "@/core/types";

export const LESSON_IDS: readonly LessonId[] = ["map", "capital", "economy", "infrastructure", "housing", "population", "research", "industry", "trade", "expansion", "dynasty", "politics"];
export const HINT_IDS: readonly HintId[] = ["techTree", "workers", "tradeRoute", "diplomacy", "cityModel", "espionage", "blocs", "summat"];
export const NEW_MENTOR: Mentor = { welcomed: false, active: false, done: [], hints: [] };
/** Une partie déjà commencée connaît les bases : le guide reste à portée, sans s'imposer. */
export const SEASONED_MENTOR: Mentor = { welcomed: true, active: false, done: [], hints: [] };

const edit = (campaign: Campaign, patch: Partial<Mentor>): Campaign => ({ ...campaign, mentor: { ...campaign.mentor, ...patch } });
export const welcome = (campaign: Campaign, withLessons: boolean): Campaign => edit(campaign, { welcomed: true, active: withLessons });
export const setLessons = (campaign: Campaign, active: boolean): Campaign => edit(campaign, { active });
export const restartLessons = (campaign: Campaign): Campaign => edit(campaign, { active: true, done: [], hints: [] });
export const finishLesson = (campaign: Campaign, id: LessonId): Campaign => {
  if (campaign.mentor.done.includes(id)) return campaign;
  const done = [...campaign.mentor.done, id];
  return edit(campaign, { done, active: campaign.mentor.active && done.length < LESSON_IDS.length });
};
export const seeHint = (campaign: Campaign, id: HintId): Campaign => (campaign.mentor.hints.includes(id) ? campaign : edit(campaign, { hints: [...campaign.mentor.hints, id] }));
export const nextLesson = ({ mentor }: Pick<Campaign, "mentor">): LessonId | null => LESSON_IDS.find((id) => !mentor.done.includes(id)) ?? null;

export const isSoundMentor = (mentor: Mentor | undefined): boolean =>
  !!mentor && typeof mentor.welcomed === "boolean" && typeof mentor.active === "boolean" && Array.isArray(mentor.done) && mentor.done.every((id) => LESSON_IDS.includes(id)) && Array.isArray(mentor.hints) && mentor.hints.every((id) => HINT_IDS.includes(id));
