import type { Campaign, LessonId } from "@/core/types";

/** Leçons d'avant la version 16. Qui les a toutes suivies sait déjà lire la carte et loger ses habitants. */
const FORMER: readonly LessonId[] = ["capital", "economy", "infrastructure", "population", "research", "industry", "trade", "expansion", "dynasty", "politics"];

/*
 * Vers la version 16. Les logements, les métiers et la vie des royaumes se calculent à partir de ce que la partie
 * contient déjà : rien ne s'y ajoute et rien ne s'y perd. Seules les leçons, devenues douze, demandent un mot.
 */
export function revive(campaign: Campaign): Campaign {
  const { mentor } = campaign;
  if (!FORMER.every((id) => mentor.done.includes(id))) return campaign;
  return { ...campaign, mentor: { ...mentor, done: [...new Set<LessonId>([...mentor.done, "map", "housing"])] } };
}
