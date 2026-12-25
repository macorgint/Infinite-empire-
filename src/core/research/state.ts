import type { Research } from "@/core/types";
import { isTechId } from "./technologies";

export const UNTAUGHT: Research = { done: [], current: null, queue: [], progress: {}, team: [], funding: "steady", insight: 0 };

const FUNDINGS: readonly string[] = ["lean", "steady", "generous"];

/** Vérifie une recherche relue : techniques connues, sans doublon, et des nombres sains. */
export function isSoundResearch(research: Research | undefined, characters: Readonly<Record<string, unknown>>): boolean {
  if (!research) return false;
  const { done, current, queue, progress, team, funding, insight } = research;
  const ids = done.map(({ id }) => id);
  return (
    [...ids, ...queue, ...Object.keys(progress), ...(current ? [current] : [])].every(isTechId) && new Set(ids).size === ids.length && !ids.includes(current!) &&
    Object.values(progress).every((points) => Number.isFinite(points) && points >= 0) && team.every((id) => id in characters) && FUNDINGS.includes(funding) && Number.isFinite(insight) && insight >= 0
  );
}
