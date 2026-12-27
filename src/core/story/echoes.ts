import { weekOf } from "@/core/calendar";
import type { Campaign, LegacyId, TaleCast } from "@/core/types";
import { NO_CAST, lastingWeeks, leave } from "./legacies";

/** Affaires d'État et décisions royales dont la réponse laisse, elle aussi, une trace durable. */
const ECHOES: Readonly<Record<string, { id: LegacyId; weeks: number }>> = {
  "landReturn:return": { id: "honouredRival", weeks: 50 }, "landReturn:refuse": { id: "namedRival", weeks: 40 },
  "neighbourCrisis:support": { id: "honouredRival", weeks: 50 }, "neighbourCrisis:press": { id: "namedRival", weeks: 40 },
  "borderShadows:ignore": { id: "foreignShadow", weeks: 30 },
  "autonomyPlea:grant": { id: "frontierOath", weeks: 40 }, "autonomyPlea:refuse": { id: "frontierWound", weeks: 40 },
  "refugees:refuse": { id: "closedGates", weeks: 30 },
  "siblingAmbition:watch": { id: "dividedHouse", weeks: 27 }, "rivalClaim:reconcile": { id: "settledLine", weeks: 50 }, "rivalClaim:exile": { id: "dividedHouse", weeks: 36 },
  "oldArchive:publish": { id: "openedArchives", weeks: 36 }, "conspiracy:purge": { id: "ironWill", weeks: 36 },
};
export const echoOf = (event: string, choice: string): { id: LegacyId; weeks: number } | null => ECHOES[`${event}:${choice}`] ?? null;

export function echo(campaign: Campaign, event: string, choice: string, about: Partial<Pick<TaleCast, "kingdomId" | "landId">> = {}): Campaign {
  const trace = echoOf(event, choice);
  if (!trace) return campaign;
  const { kingdomId = null, landId = null } = about;
  const names = { ...(kingdomId && { kingdom: campaign.realm.kingdoms[kingdomId]!.name }), ...(landId && { land: campaign.realm.lands[landId]!.name }) };
  return leave(campaign, trace.id, lastingWeeks(campaign, trace.id, trace.weeks), weekOf(campaign.day), { ...NO_CAST, kingdomId, landId, names }, event);
}
