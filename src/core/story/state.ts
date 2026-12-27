import type { Campaign, Story } from "@/core/types";
import { LEGACIES } from "./legacies";
import { TALES, taleRule } from "./tales";

export const NO_STORY: Story = { nextId: 1, tales: [], event: null, legacies: [], log: [], lastWeek: 0, courts: {} };

const isWeek = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function isSoundStory(story: Story | undefined, { realm }: Pick<Campaign, "realm">): boolean {
  if (!story || !isWeek(story.nextId) || !isWeek(story.lastWeek) || !Array.isArray(story.tales) || !Array.isArray(story.legacies) || !Array.isArray(story.log) || typeof story.courts !== "object" || story.courts === null) return false;
  const known = ({ cast }: { cast: Story["tales"][number]["cast"] | undefined }) => cast !== undefined && typeof cast.names === "object" && (cast.kingdomId === null || cast.kingdomId in realm.kingdoms) && (cast.landId === null || cast.landId in realm.lands);
  return (
    story.tales.every((tale) => TALES.some(({ id }) => id === tale.kind) && tale.stage in taleRule(tale.kind).stages && isWeek(tale.due) && Array.isArray(tale.path) && known(tale)) &&
    story.legacies.every((legacy) => legacy.kind in LEGACIES && legacy.holder in realm.kingdoms && (legacy.until === null || isWeek(legacy.until)) && known(legacy)) &&
    (story.event === null || story.tales.some(({ id }) => id === story.event))
  );
}
