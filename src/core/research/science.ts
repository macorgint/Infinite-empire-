import { rulesOf } from "@/core/difficulty";
import { totalEffects } from "@/core/capital/effects";
import { reignOf } from "@/core/dynasty/query";
import { devotionOf } from "@/core/dynasty/effects";
import { loyaltyOf } from "@/core/dynasty/relationships";
import type { Campaign, Funding, Research, ResourceAmounts, TechBranch, TechId } from "@/core/types";
import { costOfTech, leastDays, technology } from "./technologies";

/** Budget hebdomadaire et ce qu'il change au rythme des travaux, en pour cent. */
export const FUNDING: Readonly<Record<Funding, { percent: number; cost: ResourceAmounts }>> = {
  lean: { percent: -40, cost: {} },
  steady: { percent: 0, cost: { gold: 18 } },
  generous: { percent: 35, cost: { gold: 60, crystals: 0.6 } },
};

/** Chaque niveau de la Maison des étoiles accueille un savant de plus. */
export const teamSlots = ({ capital }: Pick<Campaign, "capital">): number =>
  1 + capital.buildings.reduce((sum, { type, level }) => sum + (type === "observatory" ? level : 0), 0);

export type ScienceFactorId = "base" | "team" | "ruler" | "scholar" | "infrastructure" | "funding" | "specialization" | "insight" | "arrears";
export interface ScienceRate {
  /** Points par jour, une fois tout compté. */
  daily: number;
  /** Ce qui vient des personnes, en points. */
  points: readonly { id: ScienceFactorId; amount: number }[];
  /** Ce qui accélère ou freine, en pour cent. */
  percents: readonly { id: ScienceFactorId; amount: number }[];
}

/** Plus une branche est avancée, plus la suite y vient vite. */
export const specialization = ({ done }: Research, branch: TechBranch): number => Math.min(24, done.filter(({ id }) => technology(id).branch === branch).length * 6);

const tenth = (value: number) => Math.round(value * 10) / 10;

/** Rythme de la recherche pour une technique donnée, avec chaque raison. */
export function scienceRate(campaign: Campaign, id: TechId | null): ScienceRate {
  const { dynasty, research, capital, economy } = campaign;
  const ruler = dynasty.characters[reignOf(dynasty).rulerId]!;
  const scholar = dynasty.court.scholar ? dynasty.characters[dynasty.court.scholar] : null;
  const team = research.team.slice(0, teamSlots(campaign)).flatMap((member) => dynasty.characters[member] ?? []);
  const points = [
    { id: "base" as const, amount: 1.6 },
    { id: "team" as const, amount: tenth(team.reduce((sum, person) => sum + (0.2 + person.attributes.scholarship * 0.11) * devotionOf(loyaltyOf(dynasty, person)), 0)) },
    { id: "ruler" as const, amount: tenth((ruler.attributes.scholarship - 4) * 0.08) },
    { id: "scholar" as const, amount: scholar ? tenth(scholar.attributes.scholarship * 0.08 * devotionOf(loyaltyOf(dynasty, scholar))) : 0 },
  ].filter(({ amount }) => amount !== 0);
  const percents = [
    { id: "infrastructure" as const, amount: totalEffects(capital).research },
    { id: "funding" as const, amount: FUNDING[research.funding].percent },
    { id: "specialization" as const, amount: id ? specialization(research, technology(id).branch) : 0 },
    // Le savoir rapporté du terrain nourrit les travaux tant qu'il en reste.
    { id: "insight" as const, amount: research.insight > 0 ? 25 : 0 },
    { id: "arrears" as const, amount: economy.streaks.gold > 0 ? -30 : 0 },
  ].filter(({ amount }) => amount !== 0);
  const raw = points.reduce((sum, { amount }) => sum + amount, 0) * Math.max(0.2, 1 + percents.reduce((sum, { amount }) => sum + amount, 0) / 100) * rulesOf(campaign).research.pace;
  const most = id ? costOfTech(id) / leastDays(id) : Infinity;
  return { daily: Math.round(Math.min(raw, most) * 100) / 100, points, percents };
}

/** Jours qu'il reste au rythme d'aujourd'hui. */
export function daysToLearn(campaign: Campaign, id: TechId): number {
  const { daily } = scienceRate(campaign, id);
  return Math.max(1, Math.ceil((costOfTech(id) - (campaign.research.progress[id] ?? 0)) / Math.max(0.1, daily) - 0.001));
}
