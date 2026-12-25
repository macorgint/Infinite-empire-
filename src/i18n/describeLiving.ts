import { dateOf } from "@/core/calendar";
import type { Upcoming } from "@/core/simulation";
import type { BuildingType, Campaign, JournalEntry } from "@/core/types";
import { t } from ".";
import { describeEntry } from "./describeDynasty";
import { describeNews, landName } from "./describeRealm";

const text = t.living;

/** Une nouvelle du registre, en toutes lettres. Nul si la chronique dont elle parlait n'existe plus. */
export function describeNote(campaign: Campaign, entry: JournalEntry): string | null {
  if (entry.kind === "chronicle") {
    const told = campaign.dynasty.chronicle.find(({ id }) => id === entry.ref);
    if (!told) return null;
    const { title, text: story } = describeEntry(campaign.dynasty, told);
    return `${title}. ${story}`;
  }
  if (entry.kind === "news") {
    const item = campaign.realm.news.find(({ id }) => id === entry.ref);
    return item ? describeNews(campaign, item) : null;
  }
  return null;
}

export function describeUpcoming(campaign: Campaign, { kind, day, params }: Upcoming): string {
  const { time } = text;
  switch (kind) {
    case "building": return time.building(t.buildings[params.type as BuildingType].name, Number(params.level));
    case "expansion": return time.expansion(Number(params.level));
    case "army": return time.army(landName(campaign.realm, String(params.landId)));
    case "majority": return time.majority(String(params.name));
    case "season": return time.season(t.seasons[dateOf(day).season]);
    default: return time.kinds[kind];
  }
}
