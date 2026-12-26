import { weekOf } from "@/core/calendar";
import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { foreignKingdoms, kingdomOf, treatyBetween } from "@/core/realm/query";
import { remember, scoreBetween } from "@/core/realm/relations";
import { levelsOf, ownWorks } from "@/core/cities/state";
import type { Campaign, GoodId, GovernmentId, KingdomId, Realm, SummatLaw } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { editIndustry, isSummGood } from "./state";

/*
 * Le Summat est légal chez les Nephar et presque nulle part ailleurs. Chaque royaume a sa propre loi :
 * elle se lit avant tout départ, et change avec les scandales, les traités et l'habitude.
 */

export const LAWS: readonly SummatLaw[] = ["legal", "restricted", "controlled", "illegal", "prohibited"];
const RANK = Object.fromEntries(LAWS.map((id, rank) => [id, rank])) as Record<SummatLaw, number>;
export const isForbidden = (law: SummatLaw): boolean => RANK[law] >= RANK.illegal;

/** Tirages possibles selon le gouvernement ; la plupart des cours l'interdisent. */
const HABIT: Readonly<Record<GovernmentId, readonly SummatLaw[]>> = {
  theocracy: ["prohibited"],
  merchantRepublic: ["legal", "restricted", "restricted", "controlled"],
  absoluteMonarchy: ["illegal", "illegal", "prohibited", "controlled"],
  nobleMonarchy: ["illegal", "controlled", "illegal", "restricted"],
  militaryKingdom: ["prohibited", "illegal", "illegal", "controlled"],
  tribalConfederation: ["illegal", "restricted", "illegal", "controlled"],
};
const habitOf = (worldSeed: string, realm: Realm, id: KingdomId): SummatLaw => randomFor(worldSeed, `summat-law-${id}`).pick(HABIT[kingdomOf(realm, id).government]);

/** Lois du premier jour. Il reste toujours au moins un royaume où vendre, et la majorité interdit. */
export function firstLaws({ worldSeed, realm, day }: Pick<Campaign, "worldSeed" | "realm" | "day">): Campaign["industry"]["laws"] {
  const ids = foreignKingdoms(realm).map(({ id }) => id).toSorted();
  const laws = new Map(ids.map((id) => [id, habitOf(worldSeed, realm, id)]));
  const open = () => ids.filter((id) => RANK[laws.get(id)!] <= RANK.restricted);
  if (ids.length > 0 && open().length === 0) laws.set(ids.find((id) => kingdomOf(realm, id).government === "merchantRepublic") ?? ids.find((id) => kingdomOf(realm, id).government !== "theocracy") ?? ids[0]!, "restricted");
  const need = Math.floor(ids.length / 2) + 1;
  for (const id of ids.toSorted((a, b) => RANK[laws.get(b)!] - RANK[laws.get(a)!] || a.localeCompare(b))) {
    if (ids.filter((other) => isForbidden(laws.get(other)!)).length >= need || (open().length <= 1 && open().includes(id))) break;
    if (!isForbidden(laws.get(id)!)) laws.set(id, "illegal");
  }
  return Object.fromEntries(ids.map((id) => [id, { status: laws.get(id)!, since: day }]));
}

/** Loi en vigueur : légale dans l'empire et dans les villes libres, celle du royaume ailleurs. */
export function lawOf({ industry, realm, worldSeed }: Pick<Campaign, "industry" | "realm" | "worldSeed">, kingdomId: KingdomId | null): SummatLaw {
  if (kingdomId === null || kingdomId === realm.playerId) return "legal";
  return industry.laws[kingdomId]?.status ?? habitOf(worldSeed, realm, kingdomId);
}
/** Une Autorité d'État du Summat répond de la qualité et de la destination de chaque lot. */
export const hasAuthority = (campaign: Pick<Campaign, "cities" | "realm">): boolean => levelsOf(ownWorks(campaign), "summatAuthority") > 0;

export type SummatAccess = "open" | "treaty" | "authority" | "forbidden";
/** Ce qu'il faudrait pour livrer officiellement du Summat à ce royaume. */
export function summatAccess(campaign: Campaign, kingdomId: KingdomId | null): SummatAccess {
  const law = lawOf(campaign, kingdomId);
  if (law === "legal" || kingdomId === null) return "open";
  if (isForbidden(law)) return "forbidden";
  const { realm } = campaign;
  const accord = campaign.statecraft.accords.find((other) => other.kingdomId === kingdomId && other.until > campaign.day);
  if (!accord && treatyBetween(realm, realm.playerId, kingdomId, "trade", "alliance", "vassalage") === undefined) return "treaty";
  // Un partenariat d'État vaut garantie : la marchandise y voyage sous le sceau des deux couronnes.
  return law === "controlled" && accord?.kind !== "partnership" && !hasAuthority(campaign) ? "authority" : "open";
}
export function summatBan(campaign: Campaign, kingdomId: KingdomId, good: GoodId): "law" | "licence" | null {
  if (!isSummGood(good)) return null;
  const access = summatAccess(campaign, kingdomId);
  if (access === "forbidden") return "law";
  // La plante brute voyage librement partout où sa transformation n'est pas interdite.
  return good === "summat" && access !== "open" ? "licence" : null;
}

/* ---------- Les lois changent ---------- */

const REVIEW = 6;
const HOLD = 24;
export function setLaw(campaign: Campaign, kingdomId: KingdomId, status: SummatLaw): Campaign {
  const before = lawOf(campaign, kingdomId);
  if (before === status) return campaign;
  const next = editIndustry(campaign, { laws: { ...campaign.industry.laws, [kingdomId]: { status, since: campaign.day } } });
  return note(next, "summatLaw", { weight: 2, tone: RANK[status] > RANK[before] ? "bad" : "good", params: { kingdom: kingdomOf(campaign.realm, kingdomId).name, law: status, before }, link: { to: "kingdom", id: kingdomId } });
}
export const nextLaw = (law: SummatLaw, step: 1 | -1): SummatLaw => LAWS[Math.max(0, Math.min(LAWS.length - 1, RANK[law] + step))]!;

/** Toutes les six semaines, une cour revoit sa loi : les saisies la durcissent, un commerce honnête l'adoucit. */
export function reviewLaws(campaign: Campaign): { campaign: Campaign; hardened: KingdomId | null } {
  const { realm, worldSeed, day, covert, industry } = campaign;
  const week = weekOf(day);
  const courts = foreignKingdoms(realm);
  if (week === 0 || week % REVIEW !== 0 || courts.length === 0) return { campaign, hardened: null };
  const court = courts[(week / REVIEW) % courts.length]!;
  const law = lawOf(campaign, court.id);
  if (weekOf(day - (industry.laws[court.id]?.since ?? 0)) < HOLD) return { campaign, hardened: null };
  const seized = covert.incidents.filter(({ kingdomId, good, day: since }) => kingdomId === court.id && isSummGood(good) && day - since < 400).length;
  const relation = scoreBetween(campaign, realm.playerId, court.id);
  const isTrading = treatyBetween(realm, realm.playerId, court.id, "trade", "alliance") !== undefined;
  const harden = seized * 0.28 + (relation < -20 ? 0.12 : 0) + (industry.policy === "expansion" ? 0.06 : 0);
  const soften = seized > 0 ? 0 : (isTrading ? 0.2 : 0) + (campaign.statecraft.accords.some(({ kingdomId }) => kingdomId === court.id) ? 0.12 : 0) + (relation > 35 ? 0.14 : 0) + (industry.policy === "strict" ? 0.08 : 0);
  const random = randomFor(worldSeed, `summat-review-${week}`);
  if (law !== "prohibited" && random.chance(Math.min(0.75, harden))) {
    const next = setLaw(campaign, court.id, nextLaw(law, 1));
    return { campaign: withRealm(next, remember(next.realm, realm.playerId, court.id, "smuggling", -2)), hardened: court.id };
  }
  // Une théocratie ne revient pas sur un interdit sacré.
  if (law !== "legal" && court.government !== "theocracy" && random.chance(Math.min(0.5, soften))) return { campaign: setLaw(campaign, court.id, nextLaw(law, -1)), hardened: null };
  return { campaign, hardened: null };
}
