import { addMark, fadeMarks } from "@/core/realm/edit";
import { clamp } from "@/core/realm/query";
import type { Campaign, CommercialCause, KingdomId, Sanction, SanctionKind } from "@/core/types";

const FIRST_IMPRESSION = 50;
/** Réputation commerciale, de 0 à 100. Elle ne se confond ni avec le prestige, ni avec la légitimité, ni avec la réputation du souverain. */
export const commercialReputation = ({ trade }: Pick<Campaign, "trade">): number => clamp(Math.round(FIRST_IMPRESSION + trade.marks.reduce((sum, { amount }) => sum + amount, 0)), 0, 100);
export type Standing = "renowned" | "trusted" | "ordinary" | "doubtful" | "shunned";
export const standingFor = (value: number): Standing => (value >= 80 ? "renowned" : value >= 62 ? "trusted" : value >= 40 ? "ordinary" : value >= 22 ? "doubtful" : "shunned");

export const markTrade = (campaign: Campaign, cause: CommercialCause, amount: number): Campaign => ({ ...campaign, trade: { ...campaign.trade, marks: addMark(campaign.trade.marks, cause, amount, 34) } });
/** Les fautes s'oublient, la bonne foi aussi : une réputation s'entretient. */
export const fadeReputation = (campaign: Campaign): Campaign => ({ ...campaign, trade: { ...campaign.trade, marks: [...fadeMarks(campaign.trade.marks.filter(({ amount }) => amount > 0), 0.15), ...fadeMarks(campaign.trade.marks.filter(({ amount }) => amount < 0), 0.25)] } });

/** Prend une sanction, ou prolonge celle qui court déjà. */
export function sanction(campaign: Campaign, kingdomId: KingdomId, kind: SanctionKind, days: number, after: KingdomId | null = null): Campaign {
  const { trade, day } = campaign;
  const running = trade.sanctions.find((other) => other.kingdomId === kingdomId && other.kind === kind && other.until > day);
  if (running) return { ...campaign, trade: { ...trade, sanctions: trade.sanctions.map((other) => (other === running ? { ...running, until: Math.max(running.until, day + days) } : other)) } };
  const added: Sanction = { id: `sanction-${trade.nextId}`, kingdomId, kind, since: day, until: day + days, after };
  return { ...campaign, trade: { ...trade, nextId: trade.nextId + 1, sanctions: [...trade.sanctions, added] } };
}
