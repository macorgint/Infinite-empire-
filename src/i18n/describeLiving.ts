import { dateOf } from "@/core/calendar";
import type { Upcoming } from "@/core/simulation";
import type { BuildingType, Campaign, JournalEntry, TechId } from "@/core/types";
import { t } from ".";
import { describeEntry } from "./describeDynasty";
import type { LivingRefusal } from "@/state/livingActs";
import { describeAmounts, list } from "./capitalTexts";
import { describeNews, landName } from "./describeRealm";
import { NOTE_TEXTS } from "./noteTexts";

export { siteName, siteNameOf } from "./siteNames";

const text = t.living;
const techNames = (ids: readonly TechId[]) => list.format(ids.map((id) => text.technology.technologies[id].name));

/** Pourquoi un ordre des systèmes vivants est refusé. */
export const describeLivingRefusal = (refusal: LivingRefusal): string => {
  switch (refusal.reason) {
    case "resources": return t.refusals.missing(describeAmounts(refusal.missing));
    case "techs": return text.technology.refusals.techs(techNames(refusal.missing));
    case "mystery": return text.technology.refusals.mystery(text.exploration.mysteries[refusal.mystery].name);
    default: return text.refusals[refusal.reason];
  }
};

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
  return NOTE_TEXTS[entry.kind]?.(entry.params, campaign) ?? null;
}

export function describeUpcoming(campaign: Campaign, { kind, day, params }: Upcoming): string {
  const { time } = text;
  switch (kind) {
    case "building": return time.building(t.buildings[params.type as BuildingType].name, Number(params.level));
    case "expansion": return time.expansion(Number(params.level));
    case "army": return time.army(landName(campaign.realm, String(params.landId)));
    case "majority": return time.majority(String(params.name));
    case "season": return time.season(t.seasons[dateOf(day).season]);
    case "expedition": return time.expedition(String(params.name));
    case "wedding": return time.wedding(String(params.name), String(params.partner));
    case "tech": return text.technology.technologies[params.tech as TechId].name;
    default: return time.kinds[kind];
  }
}
