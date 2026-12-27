import { weekOf } from "@/core/calendar";
import { record, withDynasty } from "@/core/dynasty/edit";
import { isAlive, roleOf } from "@/core/dynasty/query";
import { changeOpinion } from "@/core/dynasty/relationships";
import { changeStanding } from "@/core/dynasty/standing";
import { missingFor } from "@/core/economy/inventory";
import { changeStance, editHouse, livingMembers } from "@/core/families/houses";
import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { kingdomOf, treatyBetween } from "@/core/realm/query";
import { openContact } from "@/core/realm/diplomacy";
import { remember, shiftTrust } from "@/core/realm/relations";
import { sign } from "@/core/realm/treaties";
import type { Campaign, CharacterId, HouseId, KingdomId, ResourceAmounts, TermId, TreatyKind, Vow } from "@/core/types";
import { editLife, lifeOf } from "./life";
import { takeLineageId, withLineage } from "./state";

/*
 * Ce que l'on met sur la table d'une négociation, au-delà de la dot. Chaque terme pèse sur la réponse, et chacun se
 * paie : tout de suite, ou par une parole que le trône devra tenir.
 */

export interface TermRule {
  /** Points ajoutés au jugement de l'autre famille. */
  points: number;
  for: "house" | "foreign" | "both";
  cost?: ResourceAmounts;
  /** Semaines pour tenir parole. */
  weeks?: number;
}
export const TERMS: Readonly<Record<TermId, TermRule>> = {
  courtPost: { points: 14, for: "house", weeks: 27 }, landGrant: { points: 20, for: "house", weeks: 36 }, privileges: { points: 11, for: "house", cost: { gold: 160 } }, support: { points: 8, for: "house", cost: { influence: 12 } },
  pension: { points: 8, for: "both", cost: { gold: 200 } }, tradeAccess: { points: 9, for: "foreign" }, sharedKnowledge: { points: 10, for: "foreign" }, defenceVow: { points: 16, for: "foreign" },
  renounceClaims: { points: 14, for: "foreign" }, childrenRights: { points: -14, for: "foreign", cost: { influence: 15 } },
};
export const TERM_IDS = Object.keys(TERMS) as TermId[];
export const MAX_TERMS = 3;
export const termsFor = (isForeign: boolean): readonly TermId[] => TERM_IDS.filter((id) => TERMS[id].for === "both" || (TERMS[id].for === "foreign") === isForeign);
/** Deux termes qui se contredisent ne se signent pas ensemble. */
export const areSoundTerms = (terms: readonly TermId[], isForeign: boolean): boolean =>
  terms.length <= MAX_TERMS && new Set(terms).size === terms.length && terms.every((id) => termsFor(isForeign).includes(id)) && !(terms.includes("renounceClaims") && terms.includes("childrenRights"));
export const costOfTerms = (terms: readonly TermId[]): ResourceAmounts =>
  terms.reduce<Record<string, number>>((total, id) => { for (const [resource, amount] of Object.entries(TERMS[id].cost ?? {})) total[resource] = (total[resource] ?? 0) + amount; return total; }, {});
export const addCosts = (a: ResourceAmounts, b: ResourceAmounts): ResourceAmounts => { const total: Record<string, number> = { ...a }; for (const [id, amount] of Object.entries(b)) total[id] = (total[id] ?? 0) + amount; return total; };
export const canPayTerms = (campaign: Campaign, terms: readonly TermId[]): boolean => missingFor(campaign.stocks, costOfTerms(terms)) === null;

const TREATY_OF: Readonly<Partial<Record<TermId, TreatyKind>>> = { tradeAccess: "trade", sharedKnowledge: "science", defenceVow: "defensivePact" };

/** Les termes prennent effet le jour des noces. */
export function honourTerms(campaign: Campaign, terms: readonly TermId[], { personId, partnerId, houseId, kingdomId }: { personId: CharacterId; partnerId: CharacterId; houseId: HouseId | null; kingdomId: KingdomId | null }): Campaign {
  const week = weekOf(campaign.day);
  let next = campaign;
  for (const term of terms) {
    const { weeks } = TERMS[term];
    if (weeks) {
      const [id, counted] = takeLineageId(next, "vow");
      const vow: Vow = { id, term, houseId, kingdomId, characterId: partnerId, until: week + weeks };
      next = withLineage(counted, { vows: [...counted.lineage.vows, vow] });
      continue;
    }
    const treaty = TREATY_OF[term];
    if (treaty && kingdomId && !treatyBetween(next.realm, next.realm.playerId, kingdomId, treaty)) {
      next = withRealm(next, openContact(next.realm, next.realm.playerId, kingdomId, week));
      next = sign(next, treaty, [next.realm.playerId, kingdomId]);
    } else if (term === "privileges" && houseId) {
      next = { ...next, families: editHouse(changeStance(next.families, houseId, 6), houseId, { wealth: next.families.houses[houseId]!.wealth + 160 }) };
      next = withDynasty(next, changeStanding(next.dynasty, { legitimacy: -1 }));
    } else if (term === "support" && houseId) {
      const house = next.families.houses[houseId]!;
      next = { ...next, families: editHouse(changeStance(next.families, houseId, 5), houseId, { influence: Math.min(100, house.influence + 6), prestige: house.prestige + 3 }) };
    } else if (term === "pension") next = withDynasty(next, changeOpinion(next.dynasty, partnerId, 8));
    else if ((term === "renounceClaims" || term === "childrenRights") && kingdomId) {
      const partner = next.dynasty.characters[partnerId]!;
      const { blood } = lifeOf(next, partner);
      if (blood) next = editLife(next, partnerId, { blood: { ...blood, renounced: term === "renounceClaims" } });
    }
  }
  return editLife(next, personId, {});
}

/** Vrai dès que la partie elle-même montre que la parole est tenue. */
export function isVowKept(campaign: Campaign, { term, houseId, characterId }: Vow): boolean {
  const house = houseId ? campaign.families.houses[houseId] : undefined;
  if (term === "courtPost") return roleOf(campaign.dynasty, characterId) !== null || (house !== undefined && livingMembers(campaign, house).some(({ id }) => roleOf(campaign.dynasty, id) !== null));
  if (term === "landGrant") return (house?.holdings?.length ?? 0) > 0;
  return true;
}

/** Les paroles tenues rapprochent, les paroles oubliées se paient. */
export function weighVows(campaign: Campaign, week: number): Campaign {
  let next = campaign;
  for (const vow of campaign.lineage.vows) {
    const { id, houseId, kingdomId, characterId, term, until } = vow;
    const drop = () => (next = withLineage(next, { vows: next.lineage.vows.filter((other) => other.id !== id) }));
    const person = next.dynasty.characters[characterId];
    const house = houseId ? next.families.houses[houseId] : undefined;
    if (!person || !isAlive(person) || (houseId && (!house || house.ended))) drop();
    else if (isVowKept(next, vow)) {
      drop();
      if (houseId) next = { ...next, families: changeStance(next.families, houseId, 8) };
      next = note(next, "lineage", { weight: 1, tone: "good", params: { event: "vowKept", term, name: person.name, house: house?.name ?? "" }, link: { to: "view", view: "families" } });
    } else if (week >= until) {
      drop();
      if (houseId) next = { ...next, families: changeStance(next.families, houseId, -22) };
      if (kingdomId) next = withRealm(next, shiftTrust(remember(next.realm, next.realm.playerId, kingdomId, "refusal", -10), next.realm.playerId, kingdomId, -8));
      let dynasty = changeStanding(changeOpinion(next.dynasty, characterId, -20), { reputation: -4, legitimacy: -1 });
      dynasty = record(dynasty, week, "lineage", 2, [characterId], `vowBroken|${term}|${house?.name ?? (kingdomId ? kingdomOf(next.realm, kingdomId).name : "")}`);
      next = note(withDynasty(next, dynasty), "lineage", { weight: 2, tone: "bad", params: { event: "vowBroken", term, name: person.name, house: house?.name ?? "" }, link: { to: "view", view: "families" } });
    }
  }
  return next;
}
