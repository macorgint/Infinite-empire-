import { editHouse, greatHouses, houseOfPerson } from "@/core/families/houses";
import { loyaltyOf } from "@/core/dynasty/relationships";
import { availablePeople } from "@/core/empire/duties";
import { clamp } from "@/core/realm/query";
import type { Campaign, Character, CharacterId, House, KingdomId, MerchantRecord, TraitId } from "@/core/types";

const NO_RECORD: MerchantRecord = { trips: 0, profit: 0, losses: 0, incidents: 0, ties: {} };
export const recordOf = ({ trade }: Pick<Campaign, "trade">, id: CharacterId): MerchantRecord => trade.merchants[id] ?? NO_RECORD;

/** Ce que chaque caractère vaut derrière un étal. */
const FLAIR: Readonly<Partial<Record<TraitId, number>>> = { charismatic: 1, diplomatic: 1, pragmatic: 1, ambitious: 1, extravagant: -1, impulsive: -1, paranoid: -1, generous: -0.5, patient: 0.5, innovative: 0.5 };

/** Sens du commerce, de 1 à 10 : ses attributs, son caractère, sa maison et ses voyages passés. */
export function commerceSkill(campaign: Campaign, person: Character): number {
  const { administration, diplomacy, charisma } = person.attributes;
  const house = houseOfPerson(campaign, person.id);
  const flair = person.traits.reduce((sum, trait) => sum + (FLAIR[trait] ?? 0), 0);
  return clamp(Math.round(administration * 0.4 + diplomacy * 0.3 + charisma * 0.15 + flair + (house?.kind === "merchant" ? 1 : 0) + Math.min(2, recordOf(campaign, person.id).trips * 0.15)), 1, 10);
}

export type MerchantAim = "fortune" | "standing" | "horizons" | "service";
export interface MerchantCard {
  person: Character;
  skill: number;
  house: House | null;
  wealth: number;
  loyalty: number;
  /** De 0 à 100 : voyages réussis contre pertes et scandales. */
  reputation: number;
  /** Royaumes où cette personne est connue, des plus proches aux moins proches. */
  ties: readonly { kingdomId: KingdomId; trips: number }[];
  aim: MerchantAim;
}
/** Voyages chez un royaume à partir desquels un marchand y a des amis, puis une vraie influence. */
export const FRIENDS_AFTER = 4;
export const INFLUENCE_AFTER = 10;

export function merchantCard(campaign: Campaign, person: Character): MerchantCard {
  const record = recordOf(campaign, person.id);
  const house = houseOfPerson(campaign, person.id);
  const has = (...traits: TraitId[]) => person.traits.some((trait) => traits.includes(trait));
  return {
    person, skill: commerceSkill(campaign, person), house, wealth: Math.round((house?.wealth ?? 0) + record.profit * 0.4), loyalty: loyaltyOf(campaign.dynasty, person),
    reputation: clamp(Math.round(50 + record.trips * 3 - record.losses * 6 - record.incidents * 15), 0, 100),
    ties: Object.entries(record.ties).map(([kingdomId, trips]) => ({ kingdomId, trips })).toSorted((a, b) => b.trips - a.trips),
    aim: has("ambitious", "extravagant", "ruthless") ? "fortune" : has("charismatic", "authoritarian") ? "standing" : has("innovative", "impulsive", "wise") ? "horizons" : "service",
  };
}

/** Marchands libres, du plus doué au moins doué. */
export const availableMerchants = (campaign: Campaign): readonly MerchantCard[] =>
  availablePeople(campaign).filter(({ health }) => health >= 30).map((person) => merchantCard(campaign, person)).toSorted((a, b) => b.skill - a.skill || a.person.id.localeCompare(b.person.id));
/** Tous ceux qui ont déjà mené une caravane ou en mènent une. */
export const knownMerchants = (campaign: Campaign): readonly MerchantCard[] =>
  [...new Set([...campaign.trade.routes.flatMap(({ merchantId }) => merchantId ?? []), ...campaign.covert.operations.flatMap(({ agentId }) => agentId ?? []), ...Object.keys(campaign.trade.merchants)])]
    .flatMap((id) => campaign.dynasty.characters[id] ?? []).filter(({ deathWeek }) => deathWeek === null).map((person) => merchantCard(campaign, person)).toSorted((a, b) => b.reputation - a.reputation);

/** Part des ventes qui revient à celui qui conduit la caravane, en pour cent. Un courtier inconnu coûte plus cher. */
export const feeOf = (merchantId: CharacterId | null): number => (merchantId ? 6 : 12);
export const BROKER_SKILL = 3;
export const skillOf = (campaign: Campaign, merchantId: CharacterId | null): number => {
  const person = merchantId ? campaign.dynasty.characters[merchantId] : undefined;
  return person ? commerceSkill(campaign, person) : BROKER_SKILL;
};

/** Inscrit ce qu'un voyage a changé pour le marchand, et enrichit sa maison. */
export function creditMerchant(campaign: Campaign, id: CharacterId | null, { fee = 0, kingdomId = null, trip = false, loss = false, incident = false }: { fee?: number; kingdomId?: KingdomId | null; trip?: boolean; loss?: boolean; incident?: boolean }): Campaign {
  if (!id || !campaign.dynasty.characters[id]) return campaign;
  const before = recordOf(campaign, id);
  const ties = trip && kingdomId && kingdomId !== campaign.realm.playerId ? { ...before.ties, [kingdomId]: (before.ties[kingdomId] ?? 0) + 1 } : before.ties;
  const record: MerchantRecord = { trips: before.trips + Number(trip), profit: Math.round(before.profit + fee), losses: before.losses + Number(loss), incidents: before.incidents + Number(incident), ties };
  let next: Campaign = { ...campaign, trade: { ...campaign.trade, merchants: { ...campaign.trade.merchants, [id]: record } } };
  const house = houseOfPerson(next, id);
  if (house && house.kind !== "royal" && fee > 0) {
    const wealth = Math.min(MOST_WEALTH, Math.round(house.wealth + fee));
    // Chaque palier de fortune élargit l'influence d'une maison à la cour.
    const steps = Math.floor(wealth / WEALTH_STEP) - Math.floor(house.wealth / WEALTH_STEP);
    next = { ...next, families: editHouse(next.families, house.id, { wealth, influence: Math.min(100, house.influence + Math.max(0, steps) * 2), stance: Math.min(100, house.stance + (steps > 0 ? 2 : 0)) }) };
  }
  return next;
}
const WEALTH_STEP = 250;
const MOST_WEALTH = 9000;

/** Une maison trop riche pour son rang inquiète les autres : elle pèse plus que toutes ses rivales réunies. */
export const richestHouse = ({ families }: Pick<Campaign, "families">): House | null => greatHouses(families).toSorted((a, b) => b.wealth - a.wealth)[0] ?? null;
/** Marchand le plus écouté dans un royaume étranger. */
export function envoyAt(campaign: Campaign, kingdomId: KingdomId): { person: Character; trips: number } | null {
  let best: { person: Character; trips: number } | null = null;
  for (const [id, { ties }] of Object.entries(campaign.trade.merchants)) {
    const person = campaign.dynasty.characters[id];
    const trips = ties[kingdomId] ?? 0;
    if (person && person.deathWeek === null && trips > (best?.trips ?? 0)) best = { person, trips };
  }
  return best;
}
