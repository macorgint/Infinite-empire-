import { weekOf } from "@/core/calendar";
import { taleRule } from "@/core/story/tales";
import type { AnnalCategory, Campaign, ChronicleEntry, ChronicleKind, JournalTopic, JournalKind, NewsItem, Reign, StoryCategory, TaleId } from "@/core/types";
import { measureNow } from "./keep";

export const ANNAL_CATEGORIES: readonly AnnalCategory[] = ["dynastic", "military", "diplomacy", "economy", "construction", "technology", "political", "ages", "marriages", "succession", "characters"];

const BY_KIND: Readonly<Record<Exclude<ChronicleKind, "tale" | "noted" | "worldNews" | "milestone">, AnnalCategory>> = {
  accession: "succession", regency: "succession", majority: "succession", abdication: "succession", crisis: "succession", heirNamed: "succession", marriage: "marriages",
  birth: "dynastic", adoption: "dynastic", death: "dynastic", dynastyGoal: "dynastic", reignLegacy: "dynastic", epithet: "characters", ambition: "characters", level: "characters", ailing: "characters", ageing: "characters",
  appointed: "political", dismissed: "political", decision: "political", governor: "political", factionCrisis: "political", factionCalm: "political", revolt: "political", reform: "political", realmEvent: "political", landJoined: "political",
  built: "construction", cityGrew: "construction", economicGoal: "economy", shortage: "economy",
  warDeclared: "military", warSuffered: "military", victory: "military", defeat: "military", conquest: "military", landLost: "military", sacked: "military", commander: "military", generalDefected: "military",
  peace: "diplomacy", alliance: "diplomacy", treaty: "diplomacy", treatyBroken: "diplomacy", vassal: "diplomacy", submission: "diplomacy",
  age: "ages", lineage: "dynastic",
};
const BY_TOPIC: Readonly<Record<JournalTopic, AnnalCategory>> = { exploration: "technology", family: "dynastic", technology: "technology", trade: "economy", covert: "diplomacy", dynasty: "dynastic", realm: "diplomacy", city: "construction", industry: "economy" };
const BY_NEWS: Readonly<Record<NewsItem["topic"], AnnalCategory>> = { economy: "economy", politics: "political", diplomacy: "diplomacy", military: "military", events: "political" };
const BY_STORY: Readonly<Record<StoryCategory, AnnalCategory>> = { economic: "economy", population: "political", political: "political", dynastic: "dynastic", diplomatic: "diplomacy", military: "military", scientific: "technology", summat: "economy" };

/** Un moment des lignées se range selon ce qu'il raconte ; le reste appartient à la maison. */
const BY_LINEAGE: Readonly<Record<string, AnnalCategory>> = {
  royalWedding: "marriages", vowBroken: "marriages", tradition: "dynastic", legitimised: "succession", inheritance: "succession", throneOpen: "succession", backedHeir: "succession", claimRejected: "succession",
  union: "diplomacy", unionEnd: "diplomacy", integration: "diplomacy", title: "characters", affairKnown: "characters", childKnown: "characters", childDenied: "characters", acknowledged: "characters",
};

export function categoryOf({ kind, detail, note, news }: Pick<ChronicleEntry, "kind" | "detail" | "note" | "news">): AnnalCategory {
  if (kind === "tale") return BY_STORY[taleRule(detail!.split("|")[0] as TaleId).category];
  if (kind === "noted") return BY_TOPIC[note!.topic];
  if (kind === "worldNews") return news!.kind === "newAge" ? "ages" : news!.kind === "throneContested" || news!.kind === "successionCrisis" || news!.kind === "newRuler" || news!.kind === "royalUnionAbroad" ? "succession" : BY_NEWS[news!.topic];
  if (kind === "lineage") return BY_LINEAGE[detail!.split("|")[0]!] ?? "dynastic";
  if (kind === "milestone") return detail!.startsWith("summat") ? "economy" : detail!.startsWith("lands") ? "political" : "construction";
  return BY_KIND[kind];
}

/* ---------- Bilan d'un règne ---------- */

export type ReignFact =
  | "warsDeclared" | "warsSuffered" | "victories" | "defeats" | "conquests" | "landsJoined" | "landsLost" | "peaces" | "alliances" | "treaties" | "broken" | "reforms" | "decisions" | "tales" | "births" | "marriages" | "buildings"
  | "cities" | "techs" | "crises" | "revolts" | "shortages" | "scandals";
export type ReignTheme = "conqueror" | "builder" | "diplomat" | "scholar" | "reformer" | "troubled" | "brief" | "quiet";

const isNote = (...kinds: readonly JournalKind[]) => ({ note }: ChronicleEntry) => note !== undefined && kinds.includes(note.kind);
const isKind = (...kinds: readonly ChronicleKind[]) => ({ kind }: ChronicleEntry) => kinds.includes(kind);
const FACTS: Readonly<Record<ReignFact, (entry: ChronicleEntry) => boolean>> = {
  warsDeclared: isKind("warDeclared"), warsSuffered: isKind("warSuffered"), victories: isKind("victory"), defeats: isKind("defeat"), conquests: isKind("conquest"), landsJoined: isKind("landJoined"), landsLost: isKind("landLost"),
  peaces: isKind("peace"), alliances: isKind("alliance", "vassal"), treaties: isKind("treaty"), broken: isKind("treatyBroken"), reforms: isKind("reform"), decisions: isKind("decision", "realmEvent"),
  // Un récit compte quand il s'achève : ses étapes n'en font qu'un.
  tales: ({ kind, weight }) => kind === "tale" && weight === 2, births: isKind("birth", "adoption"), marriages: isKind("marriage"), buildings: (entry) => entry.kind === "built" || isNote("workDone")(entry), cities: isNote("cityFounded", "cityChartered"),
  techs: isNote("techDone"), crises: isKind("factionCrisis", "crisis"), revolts: isKind("revolt"), shortages: isKind("shortage"), scandals: isNote("denounced", "sanctioned", "spyCrisis", "plotDone"),
};

const PROUD = ["conquest", "victory", "landJoined", "alliance", "vassal", "ambition", "cityGrew", "dynastyGoal", "peace", "milestone"] as const satisfies readonly ChronicleKind[];
const BITTER = ["defeat", "landLost", "sacked", "revolt", "factionCrisis", "shortage", "crisis", "treatyBroken", "submission", "generalDefected"] as const satisfies readonly ChronicleKind[];
const PROUD_NOTES: readonly JournalKind[] = ["cityFounded", "mysterySolved", "branchDone", "blocFormed", "accordSigned"];
const BITTER_NOTES: readonly JournalKind[] = ["denounced", "embargoed", "foreignEmbargo", "sanctioned", "plotDone", "foreignPlotDone", "agentLost"];
const SHOWN = 5;

export interface ReignSummary {
  weeks: number;
  isOver: boolean;
  facts: Readonly<Record<ReignFact, number>>;
  theme: ReignTheme;
  achievements: readonly ChronicleEntry[];
  failures: readonly ChronicleEntry[];
  /** Décisions et récits qui ont compté. */
  choices: readonly ChronicleEntry[];
  opening: Campaign["annals"]["marks"][string]["opening"];
  closing: Campaign["annals"]["marks"][string]["closing"];
}

/** Les pages les plus lourdes, sans que cinq fois la même chose cache le reste du règne. */
function heaviest(entries: readonly ChronicleEntry[]): readonly ChronicleEntry[] {
  const sorted = entries.toSorted((a, b) => b.weight - a.weight || b.week - a.week);
  const sameBefore = (entry: ChronicleEntry, index: number) => sorted.slice(0, index).filter(({ kind, note }) => kind === entry.kind && note?.kind === entry.note?.kind).length;
  const varied = sorted.filter((entry, index) => entry.kind === "decision" || entry.kind === "tale" || sameBefore(entry, index) < 2);
  return [...varied, ...sorted.filter((entry) => !varied.includes(entry))].slice(0, SHOWN).toSorted((a, b) => a.week - b.week);
}

function themeOf(facts: ReignSummary["facts"], weeks: number): ReignTheme {
  if (weeks < 27) return "brief";
  const loss = facts.defeats * 2 + facts.landsLost * 3 + facts.revolts * 2 + facts.shortages + facts.crises * 2;
  // Les faits courants comptent peu : dix bâtiments ne valent pas dix conquêtes.
  const marks: readonly (readonly [ReignTheme, number])[] = [
    ["conqueror", facts.conquests * 3 + facts.victories * 1.5 + facts.warsDeclared], ["diplomat", facts.alliances * 3 + facts.peaces * 1.5 + facts.treaties * 0.15 + facts.landsJoined * 0.4],
    ["builder", facts.cities * 3 + facts.buildings * 0.5], ["scholar", facts.techs * 0.35], ["reformer", facts.reforms + facts.tales * 0.8],
  ];
  const [theme, best] = marks.reduce((top, one) => (one[1] > top[1] ? one : top));
  return loss > best && loss >= 6 ? "troubled" : best >= 2 ? theme : "quiet";
}

/** Ce qu'un règne laisse, compté dans la chronique. Rien n'y est écrit qui n'y soit arrivé. */
export function summarizeReign(campaign: Campaign, reign: Reign): ReignSummary {
  const entries = campaign.dynasty.chronicle.filter(({ reignId }) => reignId === reign.id);
  const facts = Object.fromEntries((Object.keys(FACTS) as ReignFact[]).map((id) => [id, entries.filter(FACTS[id]).length])) as Record<ReignFact, number>;
  const weeks = (reign.endWeek ?? weekOf(campaign.day)) - reign.startWeek;
  const isProud = (entry: ChronicleEntry) => isKind(...PROUD)(entry) || isNote(...PROUD_NOTES)(entry);
  const isBitter = (entry: ChronicleEntry) => isKind(...BITTER)(entry) || isNote(...BITTER_NOTES)(entry);
  const mark = campaign.annals.marks[reign.id];
  return {
    weeks, isOver: reign.endWeek !== null, facts, theme: themeOf(facts, weeks), achievements: heaviest(entries.filter(isProud)), failures: heaviest(entries.filter(isBitter)),
    choices: heaviest(entries.filter(({ kind, weight }) => weight >= 2 && (kind === "decision" || kind === "tale" || kind === "reform"))),
    opening: mark?.opening ?? null, closing: mark ? (mark.closing ?? (reign.endWeek === null ? measureNow(campaign) : null)) : null,
  };
}
