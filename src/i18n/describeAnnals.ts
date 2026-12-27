import { summarizeReign as summarize, type ReignFact, type ReignSummary } from "@/core/annals";
import { characterOf } from "@/core/dynasty";
import type { Campaign, ChronicleEntry, DispatchCategory, LegacyId, MilestoneKind, Reign, TaleId } from "@/core/types";
import { annalTexts as text } from "./annalTexts";
import { list } from "./capitalTexts";
import { describeHouseEntry, fill, isHouseEntry, nameOf } from "./describeDynasty";
import { describeNews, kingdomName, landName } from "./describeRealm";
import { tellTale } from "./describeStory";
import { formatNumber } from "./index";
import { NOTE_TEXTS } from "./noteTexts";
import { storyTexts } from "./storyTexts";

export interface EntryText { title: string; text: string; category: DispatchCategory }

/** Raconte un moment de la Chronique impériale. Tout vient des faits enregistrés, jamais d'une supposition. */
export function describeEntry(campaign: Campaign, entry: ChronicleEntry): EntryText {
  const { dynasty, realm } = campaign;
  if (isHouseEntry(entry)) return describeHouseEntry(dynasty, entry);
  const { kind, detail, about, note, news } = entry;
  switch (kind) {
    case "tale": {
      const [tale, stage, choice, luck] = detail!.split("|") as [TaleId, string, string, string];
      return { category: "court", ...tellTale(campaign, tale, stage, choice, luck, about?.names ?? {}) };
    }
    case "noted":
      return { category: note!.topic === "trade" || note!.topic === "industry" ? "trade" : note!.topic === "city" ? "works" : note!.tone === "bad" ? "omen" : "court", title: text.noted[note!.kind]!, text: NOTE_TEXTS[note!.kind]?.(note!.params, campaign) ?? "" };
    case "worldNews": {
      const [first, second] = news!.kingdoms;
      const names = { k: first ? kingdomName(realm, first) : "", o: second ? kingdomName(realm, second) : "", l: news!.landId ? landName(realm, news!.landId) : "" };
      const title = fill(text.worldNews[news!.kind]!, names);
      const told = describeNews(campaign, { ...news!, id: entry.id, week: entry.week, weight: entry.weight });
      return { category: news!.topic === "military" ? "war" : "court", title, text: told };
    }
    case "milestone": {
      const [measure, count] = detail!.split("|") as [MilestoneKind, string];
      const told = text.milestones[measure];
      const values = { count: formatNumber(Number(count)) };
      return { category: measure === "summat" ? "trade" : "works", title: fill(told.title, values), text: fill(told.text, values) };
    }
    case "reignLegacy": {
      const reign = dynasty.reigns.find(({ id }) => id === detail)!;
      return { category: "court", title: fill(text.legacy.title, { name: nameOf(dynasty, characterOf(dynasty, reign.rulerId)) }), text: describeLegacy(campaign, reign) };
    }
  }
  throw new Error(`Entrée inconnue : ${kind}`);
}

/** Le récit, sauf quand il ne dit rien de plus que son titre. */
export const addsTo = ({ title, text: story }: EntryText): string | null => (story === "" || story === `${title}.` ? null : story);

/** Royaumes et provinces cités, pour ceux qui existent encore. */
export function placesOf({ realm }: Campaign, { about, news }: ChronicleEntry): { kingdoms: readonly { id: string; name: string }[]; land: { id: string; name: string } | null } {
  const landId = about?.landId ?? news?.landId;
  const land = landId ? realm.lands[landId] : undefined;
  return {
    kingdoms: [...new Set(about?.kingdomIds ?? news?.kingdoms ?? [])].filter((id) => id !== realm.playerId && realm.kingdoms[id] && realm.kingdoms[id].fallenWeek === null).map((id) => ({ id, name: kingdomName(realm, id) })),
    land: land ? { id: land.id, name: land.name } : null,
  };
}

/* ---------- Règnes ---------- */

const say = (facts: ReignSummary["facts"], ids: readonly ReignFact[]) => ids.filter((id) => facts[id] > 0).map((id) => text.facts[id](facts[id]));

const HEADLINE: readonly ReignFact[] = ["conquests", "victories", "landsJoined", "cities", "alliances", "peaces", "reforms", "tales", "techs", "buildings", "landsLost", "defeats", "revolts"];

/** Phrase d'ensemble d'un règne : seuls les faits comptés y entrent. */
export function describeReignLine(campaign: Campaign, reign: Reign, summary: ReignSummary): string {
  const name = nameOf(campaign.dynasty, characterOf(campaign.dynasty, reign.rulerId));
  return fill(text.themes[summary.theme].text, { name });
}
export function describeReignGrowth({ opening, closing }: ReignSummary): string | null {
  return opening && closing && opening.lands !== closing.lands ? text.legacy.grown(text.legacy.lands(opening.lands), text.legacy.lands(closing.lands)) : null;
}
export const describeFacts = (facts: ReignSummary["facts"]): string => {
  const told = say(facts, HEADLINE).slice(0, 5);
  return told.length > 0 ? text.legacy.facts(list.format(told)) : text.legacy.nothing;
};
const markNames = (marks: readonly LegacyId[]) => list.format(marks.map((id) => storyTexts.legacies[id].name.toLowerCase()));
export const describeMarks = (marks: readonly LegacyId[]): string | null => (marks.length > 0 ? text.legacy.marks(markNames(marks)) : null);

/** Bilan écrit à la fin d'un règne : son esprit, ce qui fut accompli, et ce qui en reste. */
function describeLegacy(campaign: Campaign, reign: Reign): string {
  const summary = summarize(campaign, reign);
  return [describeReignLine(campaign, reign, summary), describeReignGrowth(summary), describeFacts(summary.facts), describeMarks(summary.closing?.legacies ?? [])].filter(Boolean).join(" ");
}

/** Groupes de faits montrés dans le bilan d'un règne. */
export const REIGN_GROUPS = {
  wars: ["warsDeclared", "warsSuffered", "victories", "defeats", "conquests", "landsLost"], alliances: ["alliances", "treaties", "peaces", "broken", "landsJoined"], reforms: ["reforms", "decisions", "tales", "crises", "revolts"],
  family: ["births", "marriages"], works: ["buildings", "cities", "techs"],
} as const satisfies Readonly<Record<string, readonly ReignFact[]>>;
export const describeGroup = (facts: ReignSummary["facts"], ids: readonly ReignFact[]): string => { const told = say(facts, ids); return told.length > 0 ? `${capital(list.format(told))}.` : text.reign.quiet; };
const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

