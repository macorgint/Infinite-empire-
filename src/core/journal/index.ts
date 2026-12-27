import { DAYS_PER_WEEK } from "@/core/calendar";
import type { Campaign, ChronicleEntry, Journal, JournalEntry, JournalKind, JournalLink, JournalTopic, NewsItem } from "@/core/types";

/*
 * Registre central des nouvelles. Chaque système y inscrit ce qui lui arrive, avec un poids ;
 * l'interface décide ensuite de l'annoncer, de le réunir à d'autres ou de le laisser dans l'histoire.
 */

export const EMPTY_JOURNAL: Journal = { nextId: 1, entries: [], readId: 0 };
export const JOURNAL_KEPT = 240;

export const TOPIC_OF: Readonly<Record<Exclude<JournalKind, "chronicle" | "news">, JournalTopic>> = {
  expeditionLeft: "exploration", expeditionFound: "exploration", expeditionBack: "exploration", expeditionTrouble: "exploration", expeditionLost: "exploration", landsCharted: "exploration",
  mysteryLocated: "exploration", mysteryStage: "exploration", mysterySolved: "exploration",
  lifeStage: "family", traitGained: "family", educationDone: "family", bondChanged: "family", familyWish: "family", familyWishMet: "family", familyWishLost: "family", marriageProposed: "family",
  marriageMade: "family", marriageRefused: "family", familyHead: "family", plotBegun: "family", plotFound: "family", plotDone: "family", plotEnded: "family", lawChanged: "family",
  techDone: "technology", researchIdle: "technology", insight: "technology", branchDone: "technology",
  caravanIn: "trade", routeOpened: "trade", routeStopped: "trade", routeBuilding: "trade", routeEvent: "trade", routeProposal: "trade", caravanRobbed: "trade", contractSigned: "trade", contractEnded: "trade", contractBroken: "trade", marketMoved: "trade", contractOffer: "trade", postOpened: "trade", merchantRenowned: "trade", leverageUsed: "trade",
  smuggled: "covert", smugglersCaught: "covert", denounced: "covert", sanctioned: "covert", embargoed: "covert", embargoLifted: "covert", affairClosed: "covert", tolerated: "covert",
  cityFounded: "city", citySettled: "city", cityChartered: "city", cityGrown: "city", cityTroubled: "city", workDone: "city", roadDamaged: "trade", caravanLost: "trade",
  summatLaw: "industry", summatPolicy: "industry", summatDelegation: "industry", summatAffair: "industry",
  blocFormed: "realm", blocJoined: "realm", blocLeft: "realm", blocDissolved: "realm", blocInvite: "realm", accordSigned: "industry", accordEnded: "industry", exportBan: "industry", exportBanLifted: "industry", concession: "industry", realmFractured: "realm", foreignEmbargo: "trade",
  agentRecruited: "covert", spyReport: "covert", spyCrisis: "covert", crisisClosed: "covert", foreignPlot: "covert", foreignPlotDone: "covert", agentFreed: "covert", agentLost: "covert",
  goalMet: "dynasty", taleFaded: "realm", courtTale: "realm", ageReady: "dynasty", lineage: "family",
};

export interface NoteOutline {
  weight?: JournalEntry["weight"];
  tone?: JournalEntry["tone"];
  params?: JournalEntry["params"];
  link?: JournalLink | null;
  /** Une nouvelle de même clé n'est pas redite avant `quiet` jours. */
  key?: string;
  quiet?: number;
}

const append = (journal: Journal, entry: Omit<JournalEntry, "id">): Journal => ({
  ...journal, nextId: journal.nextId + 1, entries: [...journal.entries, { id: `note-${journal.nextId}`, ...entry }].slice(-JOURNAL_KEPT),
});

/** Inscrit une nouvelle, sauf si la même vient d'être dite. */
export function note(campaign: Campaign, kind: Exclude<JournalKind, "chronicle" | "news">, { weight = 1, tone = "plain", params = {}, link = null, key, quiet = 9 * DAYS_PER_WEEK }: NoteOutline = {}): Campaign {
  const { journal, day } = campaign;
  if (key !== undefined && journal.entries.some((entry) => entry.key === key && day - entry.day < quiet)) return campaign;
  return { ...campaign, journal: append(journal, { day, topic: TOPIC_OF[kind], kind, weight, tone, params, link, ref: null, key: key ?? null }) };
}

const SAD: ReadonlySet<ChronicleEntry["kind"]> = new Set(["death", "crisis", "ailing", "shortage", "defeat", "landLost", "warSuffered", "factionCrisis", "revolt", "sacked", "generalDefected", "treatyBroken"]);

/** Recopie les grandes nouvelles de la maison et du royaume : le registre les cite, la chronique garde leur texte. */
export function gather(campaign: Campaign, chronicle: readonly ChronicleEntry[], news: readonly NewsItem[]): Campaign {
  let { journal } = campaign;
  const known = new Set(journal.entries.map(({ ref }) => ref));
  for (const { id, weight, kind } of chronicle) {
    if (weight < 2 || known.has(id)) continue;
    journal = append(journal, { day: campaign.day, topic: "dynasty", kind: "chronicle", weight, tone: SAD.has(kind) ? "bad" : "good", params: {}, link: { to: "view", view: "dynasty" }, ref: id, key: null });
  }
  for (const { id, weight, tone, landId, kingdoms } of news) {
    if (weight < 2 || known.has(id)) continue;
    journal = append(journal, { day: campaign.day, topic: "realm", kind: "news", weight, tone, params: {}, link: landId ? { to: "land", id: landId } : kingdoms[0] && kingdoms[0] !== campaign.realm.playerId ? { to: "kingdom", id: kingdoms[0] } : null, ref: id, key: null });
  }
  return journal === campaign.journal ? campaign : { ...campaign, journal };
}

const numberOf = (id: string) => Number(id.slice(5));
/** Nouvelles inscrites depuis un état précédent. */
export const notesSince = (before: Journal, after: Journal): readonly JournalEntry[] => (after.nextId === before.nextId ? [] : after.entries.filter(({ id }) => numberOf(id) >= before.nextId));
export const unreadCount = ({ entries, readId }: Journal): number => entries.filter(({ id, weight }) => weight >= 2 && numberOf(id) > readId).length;
export const markRead = (journal: Journal): Journal => (journal.readId === journal.nextId - 1 ? journal : { ...journal, readId: journal.nextId - 1 });

export function isSoundJournal(journal: Journal | undefined): boolean {
  return journal !== undefined && Number.isInteger(journal.nextId) && Number.isInteger(journal.readId) && Array.isArray(journal.entries) && journal.entries.every(({ id, day }) => typeof id === "string" && Number.isFinite(day));
}
