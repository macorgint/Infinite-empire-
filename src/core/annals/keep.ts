import { weekOf } from "@/core/calendar";
import { citiesOf } from "@/core/cities/state";
import { withDynasty } from "@/core/dynasty/edit";
import { reignOf } from "@/core/dynasty/query";
import { landsOf } from "@/core/realm/query";
import { legaciesOf } from "@/core/story/legacies";
import type { Annals, Campaign, ChronicleEntry, Dynasty, JournalEntry, JournalKind, MilestoneKind, NewsItem, NewsKind, ReignMeasure } from "@/core/types";

/*
 * L'historien. La chronique de la maison existait déjà ; il y ajoute, chaque semaine, ce que le registre et le monde
 * ont vu d'important, les seuils franchis pour la première fois et le bilan de chaque règne fini. Il ne fait que
 * recopier des faits enregistrés ailleurs.
 */

export const NO_ANNALS: Annals = { lastNote: 0, since: null, summat: 0, milestones: [], marks: {} };

/** Nouvelles du registre qui font date. Les autres restent dans le registre, où elles finissent par s'effacer. */
const KEPT_NOTES: ReadonlySet<JournalKind> = new Set<JournalKind>([
  "techDone", "branchDone", "mysterySolved", "cityFounded", "cityChartered", "cityGrown", "workDone", "summatLaw", "summatPolicy", "summatAffair", "plotFound", "plotDone", "lawChanged",
  "blocFormed", "blocJoined", "blocLeft", "blocDissolved", "accordSigned", "accordEnded", "exportBan", "embargoed", "embargoLifted", "foreignEmbargo", "sanctioned", "denounced", "affairClosed", "realmFractured",
  "spyCrisis", "crisisClosed", "foreignPlotDone", "agentLost", "merchantRenowned", "postOpened", "courtTale",
]);
/** Nouvelles du monde. Celles du joueur, ses batailles comprises, ont déjà leur propre ligne, sauf quelques-unes. */
const KEPT_ABROAD: ReadonlySet<NewsKind> = new Set<NewsKind>(["warDeclared", "peace", "newRuler", "successionCrisis", "kingdomFell", "vassalFreed", "landSeceded", "summit", "councilVerdict", "cityFoundedAbroad", "siegeEnded", "commanderFamed", "newAge", "throneContested", "famineAbroad", "royalUnionAbroad"]);
const KEPT_HERE: ReadonlySet<NewsKind> = new Set<NewsKind>(["siegeEnded", "commanderFamed", "councilVerdict", "summit", "kingdomFell", "vassalFreed", "landSeceded"]);

export const MILESTONES: Readonly<Record<MilestoneKind, readonly number[]>> = {
  summat: [1, 100, 500, 2_000, 10_000], lands: [5, 10, 20, 35, 50], people: [10_000, 25_000, 50_000, 100_000, 200_000], cities: [1, 3, 6, 10],
};

export const measureNow = (campaign: Campaign): ReignMeasure => ({
  lands: landsOf(campaign.realm, campaign.realm.playerId).length, cities: citiesOf(campaign, campaign.realm.playerId).length, techs: campaign.research.done.length,
  summat: campaign.annals.summat, legacies: legaciesOf(campaign).map(({ kind }) => kind),
});

type Line = Pick<ChronicleEntry, "kind" | "weight" | "who" | "detail" | "about" | "note" | "news">;
const line = (outline: Partial<Line> & Pick<Line, "kind" | "weight">): Line => ({ who: [], detail: null, ...outline });

function write(campaign: Campaign, lines: readonly Line[], reignId = reignOf(campaign.dynasty).id): Campaign {
  if (lines.length === 0) return campaign;
  const { dynasty } = campaign;
  const week = weekOf(campaign.day);
  const added = lines.map((entry, index): ChronicleEntry => ({ id: `entry-${dynasty.nextId + index}`, week, reignId, ...entry }));
  return withDynasty(campaign, { ...dynasty, nextId: dynasty.nextId + added.length, chronicle: [...dynasty.chronicle, ...added] });
}

const numberOf = ({ id }: JournalEntry) => Number(id.slice(5));
const fromNote = ({ kind, topic, tone, params, link, weight }: JournalEntry): Line => line({
  kind: "noted", weight, note: { kind, topic, tone, params },
  ...(link?.to === "kingdom" ? { about: { kingdomIds: [link.id] } } : link?.to === "land" ? { about: { landId: link.id } } : {}),
});
const fromNews = ({ kind, topic, tone, kingdoms, landId, detail, weight }: NewsItem): Line => line({ kind: "worldNews", weight, news: { kind, topic, tone, kingdoms, landId, detail } });

const reached = (campaign: Campaign, summat: number): readonly string[] => {
  const { lands, cities } = measureNow(campaign);
  const now: Record<MilestoneKind, number> = { summat, lands, cities, people: campaign.capital.population };
  return (Object.keys(MILESTONES) as MilestoneKind[]).flatMap((kind) => MILESTONES[kind].filter((step) => now[kind] >= step).map((step) => `${kind}|${step}`));
};

/** Ferme le bilan des règnes finis et ouvre celui du règne en cours. À passer avant que le registre ne recopie la chronique. */
export function closeReigns(campaign: Campaign): Campaign {
  const { annals, dynasty } = campaign;
  if (annals.since === null) return campaign;
  let marks = annals.marks;
  let next = campaign;
  const measure = measureNow(campaign);
  for (const { id, endWeek, rulerId } of dynasty.reigns) {
    if (endWeek !== null && marks[id] && marks[id].closing === null) {
      marks = { ...marks, [id]: { ...marks[id], closing: measure } };
      next = write(next, [line({ kind: "reignLegacy", weight: 3, who: [rulerId], detail: id })], id);
    }
  }
  const current = reignOf(dynasty).id;
  if (!marks[current]) marks = { ...marks, [current]: { opening: measure, closing: null } };
  return marks === annals.marks ? next : { ...next, annals: { ...next.annals, marks } };
}

/** Une semaine de l'historien : une seule lecture des nouvelles fraîches, jamais de l'histoire entière. */
export function keepAnnals(campaign: Campaign): Campaign {
  const { annals, journal, realm, dynasty } = campaign;
  const week = weekOf(campaign.day);
  if (annals.since === null) {
    // Une partie déjà longue garde sa chronique ; l'historien commence aujourd'hui et n'invente rien d'hier.
    const isNew = week <= 1 && dynasty.reigns.length === 1;
    const opening = isNew ? measureNow(campaign) : null;
    return { ...campaign, annals: { ...annals, since: week, lastNote: isNew ? 0 : journal.nextId - 1, milestones: reached(campaign, 0), marks: { [reignOf(dynasty).id]: { opening, closing: null } } } };
  }
  const summat = annals.summat + campaign.industry.week.summat;
  const notes = journal.entries.filter((entry) => numberOf(entry) > annals.lastNote && KEPT_NOTES.has(entry.kind) && !(entry.kind === "plotFound" && entry.params.plot === "none")).map(fromNote);
  const news = realm.news.filter((item) => item.week === week && (item.kingdoms.includes(realm.playerId) ? KEPT_HERE : KEPT_ABROAD).has(item.kind)).map(fromNews);
  const milestones = reached(campaign, summat).filter((step) => !annals.milestones.includes(step));
  const told = write(campaign, [...notes, ...news, ...milestones.map((detail) => line({ kind: "milestone", weight: 2, detail }))]);
  return { ...told, annals: { ...annals, summat, lastNote: journal.nextId - 1, milestones: milestones.length > 0 ? [...annals.milestones, ...milestones] : annals.milestones } };
}

/** Une longue histoire s'écrit sans ses vides : la relire les rend. */
export const packChronicle = (dynasty: Dynasty): Dynasty => ({
  ...dynasty, chronicle: dynasty.chronicle.map(({ who, detail, ...entry }) => ({ ...entry, ...(who.length > 0 && { who }), ...(detail !== null && { detail }) }) as ChronicleEntry),
});
export const unpackChronicle = (dynasty: Dynasty): Dynasty =>
  dynasty && Array.isArray(dynasty.chronicle) ? { ...dynasty, chronicle: dynasty.chronicle.map((entry) => (entry.who && entry.detail !== undefined ? entry : { ...entry, who: entry.who ?? [], detail: entry.detail ?? null })) } : dynasty;

const isCount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0;
export const isSoundAnnals = (annals: Annals | undefined): boolean =>
  !!annals && isCount(annals.lastNote) && isCount(annals.summat) && (annals.since === null || isCount(annals.since)) && Array.isArray(annals.milestones) && typeof annals.marks === "object" && annals.marks !== null &&
  Object.values(annals.marks).every((mark) => !!mark && [mark.opening, mark.closing].every((measure) => measure === null || (isCount(measure?.lands) && isCount(measure?.techs) && Array.isArray(measure?.legacies))));
