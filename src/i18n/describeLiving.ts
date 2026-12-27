import { describeLineageRefusal } from "./describeLineage";
import { ageTexts } from "./ageTexts";
import { dateOf } from "@/core/calendar";
import type { Upcoming } from "@/core/simulation";
import type { BuildingType, Campaign, GoodId, JournalEntry, TechId } from "@/core/types";
import { t } from ".";
import { describeCivic } from "./describeCivic";
import { describeStrategy } from "./describeStrategy";
import { describeEntry } from "./describeAnnals";
import type { LivingRefusal } from "@/state/livingActs";
import { describeAmounts, list } from "./capitalTexts";
import { describeNews, landName } from "./describeRealm";
import { goodName } from "./goodNames";
import { NOTE_TEXTS } from "./noteTexts";

export { siteName, siteNameOf } from "./siteNames";

const text = t.living;
const techNames = (ids: readonly TechId[]) => list.format(ids.map((id) => text.technology.technologies[id].name));

/** Pourquoi un ordre des systèmes vivants est refusé. */
export const describeLivingRefusal = (refusal: LivingRefusal): string => {
  switch (refusal.reason) {
    case "resources": return t.refusals.missing(describeAmounts(refusal.missing));
    case "techs": return text.technology.refusals.techs(techNames(refusal.missing));
    case "civic": return describeCivic(refusal, describeLivingRefusal);
    case "lineage": return describeLineageRefusal(refusal);
    case "strategy": return describeStrategy(refusal, describeLivingRefusal);
    case "mystery": return text.technology.refusals.mystery(text.exploration.mysteries[refusal.mystery].name);
    case "age": return text.technology.refusals.age(ageTexts.ages[refusal.age].name);
    default: return text.refusals[refusal.reason];
  }
};

/** Une nouvelle du registre, en toutes lettres. Nul si la chronique dont elle parlait n'existe plus. */
export function describeNote(campaign: Campaign, entry: JournalEntry): string | null {
  if (entry.kind === "chronicle") {
    const told = campaign.dynasty.chronicle.find(({ id }) => id === entry.ref);
    if (!told) return null;
    const { title, text: story } = describeEntry(campaign, told);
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
    case "caravan": return text.trade.upcoming[params.stage === "outbound" ? "outbound" : "inbound"](String(params.town));
    case "contract": return text.trade.upcoming.contract(goodName(params.good as GoodId), String(params.kingdom));
    case "smuggling": return params.stage === "answer" ? text.trade.upcoming.answer(String(params.kingdom)) : text.trade.upcoming[params.stage === "outbound" ? "covertOut" : "covertIn"](String(params.town));
    case "route": return time.route(String(params.town));
    case "council": return time.council(String(params.kingdom));
    case "tech": return text.technology.technologies[params.tech as TechId].name;
  }
}
