import type { BlocKind, Boons, Campaign, KingdomId, Statecraft } from "@/core/types";

export const NO_STATECRAFT: Statecraft = { nextId: 1, blocs: [], invitations: [], dissolved: [], accords: [], bans: [], supplied: {} };
export const editStatecraft = (campaign: Campaign, patch: Partial<Statecraft>): Campaign => ({ ...campaign, statecraft: { ...campaign.statecraft, ...patch } });

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const KINDS = ["military", "economic", "defensive", "scientific", "regional"];
export function isSoundStatecraft(value: Statecraft | undefined, { realm }: Pick<Campaign, "realm">): boolean {
  if (!value || !isNumber(value.nextId) || ![value.blocs, value.invitations, value.dissolved, value.accords, value.bans].every(Array.isArray) || typeof value.supplied !== "object" || value.supplied === null) return false;
  const known = (id: KingdomId) => id in realm.kingdoms;
  return (
    value.blocs.every(({ kind, name, members, formed, cohesion, against }) => KINDS.includes(kind) && typeof name === "string" && Array.isArray(members) && members.every(known) && isNumber(formed) && isNumber(cohesion) && (against === null || known(against))) &&
    value.invitations.every(({ blocId, from, until }) => value.blocs.some(({ id }) => id === blocId) && known(from) && isNumber(until)) &&
    value.accords.every(({ kingdomId, quantity, price, until, signed }) => known(kingdomId) && [quantity, price, until, signed].every(isNumber)) &&
    value.bans.every(({ target, until }) => (target === "all" || known(target)) && isNumber(until)) && Object.entries(value.supplied).every(([id, amount]) => known(id) && isNumber(amount))
  );
}

/* ---------- Suspensions d'exportation ---------- */

/** Une suspension frappe un royaume, ou tous. */
export const exportBanOn = ({ statecraft, day }: Pick<Campaign, "statecraft" | "day">, kingdomId: KingdomId) => statecraft.bans.find(({ target, until }) => until > day && (target === "all" || target === kingdomId));

/* ---------- Blocs ---------- */

export const blocsOf = ({ statecraft }: Pick<Campaign, "statecraft">, id: KingdomId) => statecraft.blocs.filter(({ members }) => members.includes(id));
export const sharedBlocs = (campaign: Pick<Campaign, "statecraft">, a: KingdomId, b: KingdomId) => blocsOf(campaign, a).filter(({ members }) => members.includes(b));
/** Blocs dont l'un surveille l'autre. */
export const opposes = (campaign: Pick<Campaign, "statecraft">, a: KingdomId, b: KingdomId): boolean => campaign.statecraft.blocs.some(({ members, against }) => (against === b && members.includes(a)) || (against === a && members.includes(b)));
/** Royaumes qu'un bloc engage à défendre. */
export const blocDefenders = (campaign: Pick<Campaign, "statecraft">, id: KingdomId): readonly KingdomId[] => [...new Set(blocsOf(campaign, id).filter(({ kind }) => kind === "defensive" || kind === "military").flatMap(({ members }) => members))].filter((other) => other !== id);
/** Ce que les blocs du joueur lui apportent, en pour cent ou en points. */
export function blocBenefits(campaign: Pick<Campaign, "statecraft" | "realm">): Boons {
  const own = blocsOf(campaign, campaign.realm.playerId);
  const partners = (kind: BlocKind) => Math.min(4, (own.find((bloc) => bloc.kind === kind)?.members.length ?? 1) - 1);
  const all = { tradeIncome: partners("economic") * 3, research: partners("scientific") * 4, diplomacy: partners("regional") * 3, armyUpkeep: partners("military") * 2 };
  return Object.fromEntries(Object.entries(all).filter(([, amount]) => amount > 0));
}
