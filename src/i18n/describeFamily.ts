import type { Match } from "@/core/families";
import type { Campaign, CharacterId, HouseRecord, MatterOutcome, OfferId } from "@/core/types";
import { dowryOf } from "@/core/families";
import { formatSigned, t } from ".";
import { describeAmounts } from "./capitalTexts";
import { kingdomName } from "./describeRealm";

const text = t.living.family;

export const describeRecord = ({ kind, who, detail }: HouseRecord): string => text.records[kind](who ?? "", detail ?? "");
export const describeDowry = (offer: OfferId, isForeign: boolean): string => describeAmounts(dowryOf(offer, isForeign));

/** Famille d'un parti : sa maison à Memphis, ou sa cour. */
export const matchHouse = ({ families, realm }: Campaign, { houseId, kingdomId }: Pick<Match, "houseId" | "kingdomId">): string =>
  houseId ? text.house(families.houses[houseId]!.name) : kingdomId ? kingdomName(realm, kingdomId) : "";

/** Suites connues d'une réponse, écrites à partir des règles. */
export function describeOutcome(campaign: Campaign, outcome: MatterOutcome, cast: Readonly<Record<string, CharacterId>>, houses: readonly string[]): readonly string[] {
  const { decision } = t.dynasty;
  const nameOf = (role: string) => campaign.dynasty.characters[cast[role] ?? ""]?.name ?? "";
  return [
    ...(outcome.gain ? [`${text.matter.gain} ${describeAmounts(outcome.gain)}`] : []),
    ...(outcome.bond ? [`${text.matter.bond} ${formatSigned(outcome.bond.points)}`] : []),
    ...Object.entries(outcome.opinions ?? {}).map(([role, points]) => `${nameOf(role)} ${formatSigned(points)}`),
    ...(outcome.stances ?? []).flatMap((points, index) => (houses[index] ? [`${text.house(campaign.families.houses[houses[index]]!.name)} ${formatSigned(points)}`] : [])),
    ...(outcome.peace ? [`${text.matter.peace} ${formatSigned(outcome.peace)}`] : []),
    ...(outcome.legitimacy ? [decision.legitimacy(formatSigned(outcome.legitimacy))] : []),
    ...(outcome.prestige ? [decision.prestige(formatSigned(outcome.prestige))] : []),
    ...(outcome.reputation ? [decision.reputation(formatSigned(outcome.reputation))] : []),
    ...(outcome.relation ? [`${text.matter.relation} ${formatSigned(outcome.relation)}`] : []),
  ];
}
