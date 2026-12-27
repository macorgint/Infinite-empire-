import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import type { Campaign, Character, ChronicleEntry, CourtRole } from "@/core/types";
import { healthStateOf, yearsLeft } from "./health";
import { COURT_ROLES, childrenOf, courtiersOf, isAlive, reignOf, rulerOf } from "./query";
import { loyaltyOf } from "./relationships";
import { heirOf } from "./succession";
import { ADULT_AGE, ageAt, isAdult } from "./time";

export type DynastyTab = "ruler" | "family" | "registry" | "household" | "houses" | "unions" | "succession" | "court" | "chronicle" | "goals";

/** Sujet qui mérite l'attention du joueur, et l'écran où il peut agir. */
export type DynastyMatter = { tab: DynastyTab; urgent: boolean; key: string } & (
  | { kind: "succession" | "decision" | "improvement" | "suitors" | "single" }
  | { kind: "failing"; who: Character; years: number | null }
  | { kind: "noHeir" | "heirUntrained"; who: Character }
  | { kind: "youngHeir"; who: Character; years: number }
  | { kind: "disloyal"; who: Character }
  | { kind: "vacant"; role: CourtRole; count: number }
  | { kind: "weakClaim"; value: number }
);

/** Ce qui compte pour la dynastie aujourd'hui, du plus pressant au plus léger. */
export function listMatters(campaign: Campaign): readonly DynastyMatter[] {
  const { dynasty } = campaign;
  const week = weekOf(campaign.day);
  const season = Math.floor(week / WEEKS_PER_SEASON);
  const ruler = rulerOf(dynasty);
  const reign = reignOf(dynasty);
  if (dynasty.succession) return [{ kind: "succession", tab: "succession", urgent: true, key: `succession-${reign.id}` }];

  const matters: DynastyMatter[] = [];
  if (dynasty.decision) matters.push({ kind: "decision", tab: "ruler", urgent: true, key: `decision-${dynasty.decision.week}` });
  const age = ageAt(ruler, week);
  const state = healthStateOf(ruler.health);
  if (state === "frail" || state === "failing") {
    matters.push({ kind: "failing", tab: "succession", urgent: true, who: ruler, years: yearsLeft(ruler.health, age), key: `failing-${state}-${reign.id}` });
  }
  const heir = heirOf(dynasty);
  if (!heir && (age >= 42 || week - reign.startWeek > 60)) matters.push({ kind: "noHeir", tab: "succession", urgent: age >= 54, who: ruler, key: `noHeir-${season}` });
  else if (heir && !isAdult(heir, week) && age >= 52) {
    matters.push({ kind: "youngHeir", tab: "succession", urgent: age >= 60, who: heir, years: ADULT_AGE - ageAt(heir, week), key: `youngHeir-${season}` });
  }
  if (reign.points > 0) matters.push({ kind: "improvement", tab: "ruler", urgent: false, key: `improvement-${reign.id}-${reign.level}` });
  if (dynasty.suitors.length > 0) matters.push({ kind: "suitors", tab: "family", urgent: false, key: `suitors-${dynasty.suitors.join()}` });
  else if (!ruler.spouse && week >= 6 && age >= 18 && age < 50 && childrenOf(dynasty, ruler.id).length === 0) matters.push({ kind: "single", tab: "family", urgent: false, key: `single-${season}` });
  if (reign.legitimacy < 40) matters.push({ kind: "weakClaim", tab: "ruler", urgent: reign.legitimacy < 28, value: Math.round(reign.legitimacy), key: `weakClaim-${season}` });
  const doubtful = courtiersOf(dynasty).find((person) => loyaltyOf(dynasty, person) < 35);
  if (doubtful) matters.push({ kind: "disloyal", tab: "court", urgent: false, who: doubtful, key: `disloyal-${doubtful.id}-${season}` });
  const pupil = childrenOf(dynasty, ruler.id).find((child) => isAlive(child) && ageAt(child, week) >= 6 && !isAdult(child, week) && !child.study);
  if (pupil) matters.push({ kind: "heirUntrained", tab: "family", urgent: false, who: pupil, key: `untrained-${pupil.id}` });
  const vacant = COURT_ROLES.filter((role) => !dynasty.court[role]);
  if (vacant.length > 0) matters.push({ kind: "vacant", tab: "court", urgent: false, role: vacant[0]!, count: vacant.length, key: `vacant-${vacant.length}-${season}` });
  return matters.sort((a, b) => Number(b.urgent) - Number(a.urgent));
}

export const BRIEFING_MATTERS = 3;
export const BRIEFING_NEWS = 4;
/** Saisons couvertes par les nouvelles du rapport. */
const RECENT_WEEKS = 18;

export interface Briefing {
  matters: readonly DynastyMatter[];
  /** Les nouvelles les plus marquantes, dans l'ordre où elles sont arrivées. */
  news: readonly ChronicleEntry[];
}

/** Rapport court pour un joueur qui revient : trois sujets et quatre nouvelles, jamais plus. */
export function createBriefing(campaign: Campaign): Briefing {
  const { chronicle } = campaign.dynasty;
  const week = weekOf(campaign.day);
  const recent = chronicle.filter((entry) => week - entry.week <= RECENT_WEEKS);
  const kept = new Set([...recent].sort((a, b) => b.weight - a.weight || b.week - a.week).slice(0, BRIEFING_NEWS));
  return { matters: listMatters(campaign).slice(0, BRIEFING_MATTERS), news: recent.filter((entry) => kept.has(entry)) };
}

