import { advanceDay, advanceUntilDecision, advanceWeek, claimProgress, isAlarming, type WeekOutcome } from "@/core/campaign";
import { orderConstruction, orderExpansion, orderUpgrade, type OrderResult, type Refusal } from "@/core/capital";
import { answerEvent, orderDecree, setTax, trade, type DecreeRefusal, type Trade, type TradeRefusal } from "@/core/economy";
import type {
  BuildingType, Campaign, ChronicleEntry, Clock, CompletionEvent, DecreeId, DynastyGuideStep, EconomicEventId, GuideStep, JournalEntry, NewsItem, ObjectiveId, ProvinceId, RealmGuideStep, ResourceAmounts, TaxPolicy, WeekReport,
} from "@/core/types";
import { markRead, notesSince } from "@/core/journal";
import type { DiplomaticOutcome } from "@/core/realm";
import { execute as executeRoyal, type RoyalAct, type RoyalRefusal } from "./royalActs";
import { executeLiving, type LivingAct, type LivingRefusal } from "./livingActs";
import { executeState, type StateAct, type StateRefusal } from "./stateActs";

export type Order =
  | { kind: "construct"; provinceId: ProvinceId; type: BuildingType }
  | { kind: "upgrade"; buildingId: string; type: BuildingType }
  | { kind: "expand" };

/** Ce que l'interface doit annoncer au joueur. */
export type NoticeContent =
  | { kind: "ordered"; order: Order; campaign: Campaign }
  | { kind: "refused"; order: Order; refusal: Refusal }
  | { kind: "week"; reports: readonly WeekReport[] }
  | { kind: "completed"; event: CompletionEvent }
  | { kind: "objective"; id: ObjectiveId }
  | { kind: "traded"; trade: Trade; total: number }
  | { kind: "tradeRefused"; trade: Trade; refusal: TradeRefusal }
  | { kind: "decreed"; id: DecreeId }
  | { kind: "decreeRefused"; id: DecreeId; refusal: DecreeRefusal }
  | { kind: "answered"; event: EconomicEventId; choice: string }
  | { kind: "answerRefused"; event: EconomicEventId; missing: ResourceAmounts }
  | { kind: "migrated"; seed: string }
  /** Monde découpé en cases ; `isSaved` dit si l'ancienne sauvegarde a été copiée puis remplacée. */
  | { kind: "converted"; seed: string; isSaved: boolean }
  /** Moment de la vie de la maison, tel que la chronique l'a retenu. */
  | { kind: "news"; campaign: Campaign; entry: ChronicleEntry }
  | { kind: "royal"; act: RoyalAct; before: Campaign; luck: "win" | "lose" | null }
  | { kind: "royalRefused"; before: Campaign; refusal: RoyalRefusal }
  /** Nouvelle du reste du monde. */
  | { kind: "realmNews"; campaign: Campaign; item: NewsItem }
  | { kind: "state"; act: StateAct; before: Campaign; outcome: DiplomaticOutcome | null }
  | { kind: "stateRefused"; campaign: Campaign; refusal: StateRefusal }
  | { kind: "livingRefused"; refusal: LivingRefusal }
  /** Nouvelle d'un des systèmes vivants : exploration, familles, recherche, commerce. */
  | { kind: "note"; campaign: Campaign; entry: JournalEntry; /** Suite immédiate d'un ordre du joueur. */ isAnswer?: true }
  /** Le temps s'est arrêté seul devant une nouvelle grave. */
  | { kind: "halted" }
  /** Partie d'avant la grande stratégie : armées, Concile et routes sur la carte. */
  | { kind: "enlarged" }
  /** Partie d'avant la version 12 : villes unifiées, blocs et renseignement. */
  | { kind: "modernised" }
  /** Partie d'avant la version 13 : Conseil, récits, Chronique impériale et niveaux. */
  | { kind: "enlivened" }
  | { kind: "deepened" }
  | { kind: "revived" }
  /** Partie d'avant le temps continu. */
  | { kind: "awakened" }
  /** Le temps n'a pas passé pendant l'absence du joueur. */
  | { kind: "stood" }
  | { kind: "renewed" }
  | { kind: "notSaved" };

export interface Notice {
  id: number;
  content: NoticeContent;
}

export interface CampaignState {
  campaign: Campaign;
  notices: readonly Notice[];
  nextNotice: number;
}

export type CampaignAction =
  /** `week` est la semaine que le joueur voyait en appuyant : un double appui n'en clôt pas deux. */
  | { type: "endWeek"; week: number }
  | { type: "skip"; week: number }
  /** `day` est le jour que l'horloge achève : le même battement reçu deux fois n'en passe qu'un. */
  | { type: "day"; day: number }
  | { type: "clock"; change: Partial<Clock> }
  | { type: "readJournal" }
  | { type: "order"; order: Order }
  | { type: "trade"; trade: Trade }
  | { type: "decree"; id: DecreeId }
  | { type: "tax"; tax: TaxPolicy }
  | { type: "answer"; event: EconomicEventId; choice: string }
  | { type: "guide"; seen: GuideStep }
  | { type: "stopGuide" }
  | { type: "royal"; act: RoyalAct }
  | { type: "dynastyGuide"; seen: DynastyGuideStep }
  | { type: "stopDynastyGuide" }
  | { type: "state"; act: StateAct }
  | { type: "living"; act: LivingAct }
  | { type: "realmGuide"; seen: RealmGuideStep }
  | { type: "stopRealmGuide" }
  | { type: "restartGuides" }
  | { type: "notify"; content: NoticeContent }
  | { type: "dismiss"; id: number };

/** Messages qui restent affichés jusqu'à ce que le joueur les ait lus. */
export const LASTING_NOTICES: ReadonlySet<NoticeContent["kind"]> = new Set(["migrated", "converted", "enlarged", "modernised", "enlivened", "deepened", "revived", "awakened", "renewed", "notSaved"]);

/** Au-delà, les messages les plus anciens laissent la place. */
const MAX_NOTICES = 4;
const MAX_MINOR = 12;

/** Nouvelle que le joueur peut lire plus tard : elle attend dans un rapport groupé, et reste dans la chronique. */
export const isMinor = (content: NoticeContent): boolean => (content.kind === "note" && content.entry.weight < 3 && !content.isAnswer) || (content.kind === "realmNews" && content.item.weight < 3) || content.kind === "week";

function announce(state: CampaignState, contents: readonly NoticeContent[]): CampaignState {
  if (contents.length === 0) return state;
  // Une nouvelle semaine efface les nouvelles de la précédente.
  const isNewWeek = contents.some(({ kind }) => kind === "week");
  const kept = isNewWeek ? state.notices.filter(({ content }) => LASTING_NOTICES.has(content.kind)) : state.notices;
  const added = contents.map((content, index) => ({ id: state.nextNotice + index, content }));
  const all = [...kept, ...added];
  // Les nouvelles mineures se lisent réunies : elles ne chassent jamais une annonce importante.
  const [minor, major] = [all.filter(({ content }) => isMinor(content)).slice(-MAX_MINOR), all.filter(({ content }) => !isMinor(content)).slice(-MAX_NOTICES)];
  return { ...state, notices: [...major, ...minor].sort((a, b) => a.id - b.id), nextNotice: state.nextNotice + added.length };
}

/** Moments que le joueur doit apprendre tout de suite ; les autres attendent dans la chronique. */
const NEWS: ReadonlySet<ChronicleEntry["kind"]> = new Set(["birth", "death", "marriage", "majority", "adoption", "ambition", "dynastyGoal", "level", "ailing", "tale", "milestone", "reignLegacy"]);
const MAX_NEWS = 2;

/** Les nouvelles les plus marquantes, deux au plus : une semaine chargée ne noie pas le joueur. */
const newsOf = (campaign: Campaign, chronicle: readonly ChronicleEntry[]): readonly NoticeContent[] =>
  chronicle.filter(({ kind }) => NEWS.has(kind)).sort((a, b) => b.weight - a.weight).slice(0, MAX_NEWS).map((entry) => ({ kind: "news", campaign, entry }));

const MAX_REALM_NEWS = 3;
/** Ce qui touche le joueur de près ; les guerres des autres attendent dans le rapport impérial. */
const realmNewsOf = (campaign: Campaign, news: readonly NewsItem[]): readonly NoticeContent[] =>
  news.filter(({ weight }) => weight >= 2).toSorted((a, b) => b.weight - a.weight).slice(0, MAX_REALM_NEWS).map((item) => ({ kind: "realmNews", campaign, item }));

/** Enregistre une décision du joueur et remet les récompenses qu'elle vient de gagner. */
function settle(state: CampaignState, campaign: Campaign, content: readonly NoticeContent[]): CampaignState {
  const { campaign: next, reached } = claimProgress(campaign);
  const gained = next.dynasty.chronicle.slice(campaign.dynasty.chronicle.length);
  return announce({ ...state, campaign: next }, [...content, ...reached.map((id) => ({ kind: "objective", id }) as const), ...newsOf(next, gained)]);
}

function closeWeeks(state: CampaignState, { campaign, reports, completed, objectives, chronicle, news, notes }: WeekOutcome): CampaignState {
  if (reports.length === 0) return state;
  return announce({ ...state, campaign }, [
    { kind: "week", reports },
    ...completed.map((event) => ({ kind: "completed", event }) as const),
    ...objectives.map((id) => ({ kind: "objective", id }) as const),
    ...newsOf(campaign, chronicle),
    ...realmNewsOf(campaign, news),
    ...notesOf(campaign, notes),
  ]);
}

const MAX_NOTES = 2;
/** Ce que les systèmes vivants ont de marquant ; la chronique et le royaume ont déjà leurs propres messages. */
const notesOf = (campaign: Campaign, notes: readonly JournalEntry[]): readonly NoticeContent[] =>
  notes.filter(({ kind, weight }) => weight >= 2 && kind !== "chronicle" && kind !== "news").toSorted((a, b) => b.weight - a.weight).slice(0, MAX_NOTES).map((entry) => ({ kind: "note", campaign, entry }));

/** Un jour passe tout seul : seules les nouvelles qui comptent s'affichent, sans bilan de semaine. */
function passDay(state: CampaignState, day: number): CampaignState {
  if (state.campaign.clock.paused) return state;
  const outcome = advanceDay(state.campaign, day);
  if (outcome.campaign === state.campaign) return state;
  const { completed, objectives, chronicle, news, notes } = outcome;
  const halts = outcome.campaign.clock.pauseOnAlarm && isAlarming(outcome);
  const campaign = halts ? { ...outcome.campaign, clock: { ...outcome.campaign.clock, paused: true } } : outcome.campaign;
  return announce({ ...state, campaign }, [
    ...completed.map((event) => ({ kind: "completed", event }) as const),
    ...objectives.map((id) => ({ kind: "objective", id }) as const),
    ...newsOf(campaign, chronicle),
    ...realmNewsOf(campaign, news),
    ...notesOf(campaign, notes),
    ...(halts ? [{ kind: "halted" } as const] : []),
  ]);
}

function execute(campaign: Campaign, order: Order): OrderResult {
  switch (order.kind) {
    case "construct":
      return orderConstruction(campaign, order.provinceId, order.type);
    case "upgrade":
      return orderUpgrade(campaign, order.buildingId);
    case "expand":
      return orderExpansion(campaign);
  }
}

const withGuide = (state: CampaignState, guide: Partial<Campaign["economy"]["guide"]>): CampaignState => {
  const { campaign } = state;
  const { economy } = campaign;
  return { ...state, campaign: { ...campaign, economy: { ...economy, guide: { ...economy.guide, ...guide } } } };
};

const withDynastyGuide = (state: CampaignState, guide: Partial<Campaign["dynasty"]["guide"]>): CampaignState => {
  const { campaign } = state;
  const { dynasty } = campaign;
  return { ...state, campaign: { ...campaign, dynasty: { ...dynasty, guide: { ...dynasty.guide, ...guide } } } };
};

const withRealmGuide = (state: CampaignState, guide: Partial<Campaign["realm"]["guide"]>): CampaignState => {
  const { campaign } = state;
  const { realm } = campaign;
  return { ...state, campaign: { ...campaign, realm: { ...realm, guide: { ...realm.guide, ...guide } } } };
};

export function reduceCampaign(state: CampaignState, action: CampaignAction): CampaignState {
  const { campaign } = state;
  switch (action.type) {
    case "endWeek":
      return closeWeeks(state, advanceWeek(campaign, action.week));
    case "skip":
      return closeWeeks(state, advanceUntilDecision(campaign, action.week));
    case "day":
      return passDay(state, action.day);
    case "clock":
      return { ...state, campaign: { ...campaign, clock: { ...campaign.clock, ...action.change } } };
    case "readJournal": {
      const journal = markRead(campaign.journal);
      return journal === campaign.journal ? state : { ...state, campaign: { ...campaign, journal } };
    }
    case "order": {
      const { order } = action;
      const result = execute(campaign, order);
      if (!result.ok) return announce(state, [{ kind: "refused", order, refusal: result.refusal }]);
      return settle(state, result.campaign, [{ kind: "ordered", order, campaign: result.campaign }]);
    }
    case "trade": {
      const result = trade(campaign, action.trade);
      if (!result.ok) return announce(state, [{ kind: "tradeRefused", trade: action.trade, refusal: result.refusal }]);
      return settle(state, result.campaign, [{ kind: "traded", trade: action.trade, total: result.total }]);
    }
    case "decree": {
      const result = orderDecree(campaign, action.id);
      if (!result.ok) return announce(state, [{ kind: "decreeRefused", id: action.id, refusal: result.refusal }]);
      return settle(state, result.campaign, [{ kind: "decreed", id: action.id }]);
    }
    case "tax":
      return settle(state, setTax(campaign, action.tax), []);
    case "answer": {
      // Un second appui sur la même réponse n'a plus d'événement à régler.
      if (campaign.economy.event !== action.event) return state;
      const result = answerEvent(campaign, action.event, action.choice);
      if (!result.ok) return announce(state, [{ kind: "answerRefused", event: action.event, missing: result.missing }]);
      return settle(state, result.campaign, [{ kind: "answered", event: action.event, choice: action.choice }]);
    }
    case "guide": {
      const { seen } = campaign.economy.guide;
      return seen.includes(action.seen) ? state : withGuide(state, { seen: [...seen, action.seen] });
    }
    case "stopGuide":
      return withGuide(state, { hidden: true });
    case "royal": {
      const { act } = action;
      const result = executeRoyal(campaign, act);
      if (!result.ok) return announce(state, [{ kind: "royalRefused", before: campaign, refusal: result.refusal }]);
      // Un second appui sur la même réponse ne trouve plus rien à changer.
      if (result.campaign === campaign) return state;
      return settle(state, result.campaign, act.kind === "study" ? [] : [{ kind: "royal", act, before: campaign, luck: result.luck ?? null }]);
    }
    case "dynastyGuide": {
      const { seen } = campaign.dynasty.guide;
      return seen.includes(action.seen) ? state : withDynastyGuide(state, { seen: [...seen, action.seen] });
    }
    case "stopDynastyGuide":
      return withDynastyGuide(state, { hidden: true });
    case "state": {
      const { act } = action;
      const result = executeState(campaign, act);
      if (!result.ok) return announce(state, [{ kind: "stateRefused", campaign, refusal: result.refusal }]);
      if (result.campaign === campaign) return state;
      return settle(state, result.campaign, [{ kind: "state", act, before: campaign, outcome: result.outcome ?? null }]);
    }
    case "living": {
      const result = executeLiving(campaign, action.act);
      if (!result.ok) return announce(state, [{ kind: "livingRefused", refusal: result.refusal }]);
      if (result.campaign === campaign) return state;
      // Ce que l'ordre a inscrit au registre s'annonce tout de suite, quel que soit son poids.
      const said = notesSince(campaign.journal, result.campaign.journal).filter(({ kind }) => kind !== "chronicle" && kind !== "news").slice(-MAX_NOTES);
      return settle(state, result.campaign, said.map((entry) => ({ kind: "note", campaign: result.campaign, entry, isAnswer: true }) as const));
    }
    case "realmGuide": {
      const { seen } = campaign.realm.guide;
      return seen.includes(action.seen) ? state : withRealmGuide(state, { seen: [...seen, action.seen] });
    }
    case "stopRealmGuide":
      return withRealmGuide(state, { hidden: true });
    case "restartGuides": {
      const fresh = { seen: [], hidden: false };
      return withRealmGuide(withDynastyGuide(withGuide(state, fresh), fresh), fresh);
    }
    case "notify":
      return announce(state, [action.content]);
    case "dismiss":
      return { ...state, notices: state.notices.filter(({ id }) => id !== action.id) };
  }
}
