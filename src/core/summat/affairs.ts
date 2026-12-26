import { weekOf } from "@/core/calendar";
import { levelsOf, ownWorks } from "@/core/cities/state";
import { missingFor, receive, spend } from "@/core/economy/inventory";
import { changeStanding } from "@/core/dynasty/standing";
import { note } from "@/core/journal";
import { withRealm } from "@/core/realm/edit";
import { foreignKingdoms, kingdomOf } from "@/core/realm/query";
import { remember } from "@/core/realm/relations";
import { gainInsight } from "@/core/research/insight";

import type { Campaign, KingdomId, ResourceAmounts, SummatAffair, SummatAffairId } from "@/core/types";
import { workDefinition } from "@/core/cities/works";
import { randomFor } from "@/core/world/seed";
import { isForbidden, lawOf, nextLaw, setLaw } from "./laws";
import { enactPolicy, setStance, swayHouses } from "./policy";
import { crystalLedger, summFields, summatPlants } from "./production";
import { editIndustry, isSummGood } from "./state";

/*
 * Les affaires du Summat naissent de l'état du monde, jamais d'un simple tirage. Elles n'arrêtent pas
 * le temps : sans réponse, la dernière option s'applique d'elle-même.
 */

const ANSWER_DAYS = 40;
const REST_DAYS = 240;
const OPEN_KEPT = 2;

export interface AffairChoice {
  id: string;
  cost: ResourceAmounts;
  apply: (campaign: Campaign, affair: SummatAffair) => Campaign;
}
const nothing = (campaign: Campaign): Campaign => campaign;
const bond = (campaign: Campaign, id: KingdomId | null, amount: number): Campaign => (id ? withRealm(campaign, remember(campaign.realm, campaign.realm.playerId, id, "smuggling", amount)) : campaign);
const honour = (campaign: Campaign, change: Parameters<typeof changeStanding>[1]): Campaign => ({ ...campaign, dynasty: changeStanding(campaign.dynasty, change) });
const trust = (campaign: Campaign, id: KingdomId | null, points: number): Campaign => (id ? { ...campaign, covert: { ...campaign.covert, suspicion: { ...campaign.covert.suspicion, [id]: Math.max(0, Math.min(100, (campaign.covert.suspicion[id] ?? 0) + points)) } } } : campaign);
const lastDelegation = (campaign: Campaign, { kingdomId }: SummatAffair) => campaign.industry.delegations.findLast((other) => other.kingdomId === kingdomId);

const slowPlants = (campaign: Campaign): Campaign => ({ ...campaign, cities: { ...campaign.cities, works: campaign.cities.works.map((work) => (summatPlants(campaign).includes(work) && work.scale !== null ? { ...work, scale: "small" as const } : work)) } });
const mendFields = (campaign: Campaign): Campaign => { const own = new Set(summFields(campaign).map(({ id }) => id)); return { ...campaign, cities: { ...campaign.cities, works: campaign.cities.works.map((work) => (own.has(work.id) ? { ...work, soil: Math.min(100, work.soil + 18) } : work)) } }; };
/** Une usine gagne un niveau sans chantier : la découverte vaut une rénovation. */
const refitPlant = (campaign: Campaign): Campaign => {
  const plant = summatPlants(campaign).find(({ level, project, type }) => level > 0 && !project && level < workDefinition(type).max);
  return plant ? { ...campaign, cities: { ...campaign.cities, works: campaign.cities.works.map((work) => (work.id === plant.id ? { ...work, level: work.level + 1 } : work)) } } : gainInsight(campaign, 40);
};

/** Réponses possibles ; la dernière est celle du silence. */
export const AFFAIRS: Readonly<Record<SummatAffairId, readonly AffairChoice[]>> = {
  agriculturalDiscovery: [
    { id: "cultivate", cost: { gold: 120, water: 100 }, apply: (campaign) => gainInsight(mendFields(campaign), 15) },
    { id: "sell", cost: {}, apply: (campaign) => receive(campaign, { gold: 170 }, "sales") },
    { id: "record", cost: {}, apply: (campaign) => gainInsight(campaign, 18) },
  ],
  crystalShortage: [
    { id: "import", cost: { gold: 460 }, apply: (campaign) => receive(campaign, { crystals: 9 }, "purchases") },
    { id: "ration", cost: {}, apply: slowPlants },
    { id: "wait", cost: {}, apply: nothing },
  ],
  merchantDelegation: [
    { id: "feast", cost: { gold: 90 }, apply: (campaign, affair) => { const guest = lastDelegation(campaign, affair); return bond(guest ? editIndustry(campaign, { delegations: campaign.industry.delegations.map((other) => (other === guest ? { ...guest, price: Math.round(guest.price * 112) / 100, until: guest.until + 20 } : other)) }) : campaign, affair.kingdomId, 1); } },
    { id: "dismiss", cost: {}, apply: (campaign, affair) => { const guest = lastDelegation(campaign, affair); return bond(guest ? editIndustry(campaign, { delegations: campaign.industry.delegations.filter((other) => other !== guest) }) : campaign, affair.kingdomId, affair.kingdomId && isForbidden(lawOf(campaign, affair.kingdomId)) ? 3 : -2); } },
    { id: "hear", cost: {}, apply: nothing },
  ],
  prohibitionCrisis: [
    { id: "comply", cost: {}, apply: (campaign, { kingdomId }) => trust(bond({ ...campaign, covert: { ...campaign.covert, offers: campaign.covert.offers.filter((offer) => offer.kingdomId !== kingdomId || !isSummGood(offer.good)) } }, kingdomId, 6), kingdomId, -15) },
    { id: "protest", cost: { influence: 8 }, apply: (campaign, affair) => (affair.kingdomId && randomFor(campaign.worldSeed, `protest-${affair.id}`).chance(0.4) ? setLaw(campaign, affair.kingdomId, nextLaw(lawOf(campaign, affair.kingdomId), -1)) : bond(campaign, affair.kingdomId, -4)) },
    { id: "ignore", cost: {}, apply: nothing },
  ],
  smugglingScandal: [
    { id: "inquiry", cost: { influence: 8, gold: 80 }, apply: (campaign) => honour(setStance(campaign, "crackdown"), { reputation: 4 }) },
    { id: "scapegoat", cost: {}, apply: (campaign) => swayHouses(honour(campaign, { reputation: 1 }), { merchant: -10 }) },
    { id: "silence", cost: {}, apply: (campaign) => honour(campaign, { reputation: -3, prestige: -2 }) },
  ],
  diplomaticAccusation: [
    { id: "openBooks", cost: { influence: 5 }, apply: (campaign, { kingdomId }) => (campaign.industry.networks === "tolerate" ? bond(trust(campaign, kingdomId, 8), kingdomId, -4) : bond(trust(campaign, kingdomId, -30), kingdomId, 4)) },
    { id: "reject", cost: {}, apply: (campaign, { kingdomId }) => honour(bond(campaign, kingdomId, -5), { prestige: 2 }) },
    { id: "silence", cost: {}, apply: (campaign, { kingdomId }) => bond(campaign, kingdomId, -3) },
  ],
  industrialBreakthrough: [
    { id: "adopt", cost: { gold: 260, stone: 80 }, apply: refitPlant },
    { id: "publish", cost: {}, apply: (campaign) => honour(gainInsight(campaign, 20), { prestige: 3 }) },
    { id: "file", cost: {}, apply: (campaign) => gainInsight(campaign, 12) },
  ],
  merchantLobbying: [
    { id: "concede", cost: {}, apply: (campaign) => swayHouses(enactPolicy(campaign, "licensed"), { merchant: 4 }) },
    { id: "bargain", cost: {}, apply: (campaign) => swayHouses(setStance(receive(campaign, { gold: 180 }, "sales"), campaign.industry.networks === "crackdown" ? "watch" : campaign.industry.networks), { merchant: 2, religious: -3 }) },
    { id: "refuse", cost: {}, apply: (campaign) => swayHouses(campaign, { merchant: -6 }) },
  ],
  stateRegulation: [
    { id: "adopt", cost: {}, apply: (campaign) => swayHouses(enactPolicy(campaign, "quotas"), { political: 3 }) },
    { id: "audit", cost: { gold: 110 }, apply: (campaign) => Object.keys(campaign.covert.suspicion).reduce((next, id) => trust(next, id, -10), campaign) },
    { id: "decline", cost: {}, apply: (campaign) => swayHouses(campaign, { political: -4 }) },
  ],
};
export const AFFAIR_IDS = Object.keys(AFFAIRS) as SummatAffairId[];

export const openAffairs = ({ industry, day }: Pick<Campaign, "industry" | "day">): readonly SummatAffair[] => industry.affairs.filter(({ until }) => until > day);

/* ---------- Ce qui les fait naître ---------- */

export interface AffairContext { hardened: KingdomId | null; arrived: KingdomId | null; crystalIncome: number }
/** Affaires que l'état du monde justifie aujourd'hui, avec leur chance d'éclater cette semaine. */
export function dueAffairs(campaign: Campaign, { hardened, arrived, crystalIncome }: AffairContext): readonly { kind: SummatAffairId; kingdomId: KingdomId | null; chance: number }[] {
  const { industry, covert, day, families } = campaign;
  const works = ownWorks(campaign);
  const fields = summFields(campaign).filter(({ level }) => level > 0);
  const plants = summatPlants(campaign).filter(({ level }) => level > 0);
  const recent = covert.incidents.filter(({ good, day: since }) => isSummGood(good) && day - since < 200);
  const made = industry.history.reduce((sum, { summat }) => sum + summat, 0);
  const wary = foreignKingdoms(campaign.realm).filter(({ id }) => (covert.suspicion[id] ?? 0) >= 45 && isForbidden(lawOf(campaign, id))).toSorted((a, b) => (covert.suspicion[b.id] ?? 0) - (covert.suspicion[a.id] ?? 0))[0];
  const hasMerchants = Object.values(families.houses).some(({ kind }) => kind === "merchant");
  const isTight = industry.policy === "monopoly" || industry.policy === "strict" || industry.policy === "quotas";
  const ledger = plants.length > 0 ? crystalLedger(campaign, crystalIncome) : null;
  const due: { kind: SummatAffairId; kingdomId: KingdomId | null; chance: number }[] = [];
  const add = (isDue: boolean, kind: SummatAffairId, chance: number, kingdomId: KingdomId | null = null) => { if (isDue) due.push({ kind, kingdomId, chance }); };
  add(hardened !== null, "prohibitionCrisis", 1, hardened);
  add(recent.length >= 2, "smugglingScandal", 0.5, recent.at(-1)?.kingdomId ?? null);
  add(ledger !== null && (ledger.isShort || (ledger.weeksLeft !== null && ledger.weeksLeft <= 3)), "crystalShortage", 0.8);
  add(arrived !== null, "merchantDelegation", 0.45, arrived);
  add(wary !== undefined, "diplomaticAccusation", 0.3, wary?.id ?? null);
  add(plants.length > 0 && made >= 30, "industrialBreakthrough", 0.05 + 0.05 * levelsOf(works, "summatLaboratory"));
  add(fields.length > 0, "agriculturalDiscovery", 0.03 + 0.05 * levelsOf(works, "summResearch"));
  add(plants.length > 0 && isTight && hasMerchants && made >= 8, "merchantLobbying", 0.12);
  add(plants.length > 0 && !isTight && industry.history.slice(-12).reduce((sum, { leaked }) => sum + leaked, 0) >= 3, "stateRegulation", 0.1);
  return due;
}

export function drawAffair(campaign: Campaign, context: AffairContext): Campaign {
  const { industry, day, worldSeed, realm } = campaign;
  if (openAffairs(campaign).length >= OPEN_KEPT) return campaign;
  const week = weekOf(day);
  for (const { kind, kingdomId, chance } of dueAffairs(campaign, context)) {
    const seen = industry.seen[kind];
    if (seen !== undefined && day - seen < REST_DAYS) continue;
    if (!randomFor(worldSeed, `summat-affair-${kind}-${week}`).chance(chance)) continue;
    const affair: SummatAffair = { id: `affair-${industry.nextId}`, kind, kingdomId, day, until: day + ANSWER_DAYS };
    const next = editIndustry(campaign, { nextId: industry.nextId + 1, affairs: [...industry.affairs, affair], seen: { ...industry.seen, [kind]: day } });
    return note(next, "summatAffair", { weight: 2, params: { affair: kind, kingdom: kingdomId ? kingdomOf(realm, kingdomId).name : "" }, link: { to: "view", view: "trade" } });
  }
  return campaign;
}

export type AffairRefusal = { reason: "affairClosed" } | { reason: "resources"; missing: ResourceAmounts };
export function answerAffair(campaign: Campaign, id: string, choiceId: string): { ok: true; campaign: Campaign } | { ok: false; refusal: AffairRefusal } {
  const affair = campaign.industry.affairs.find((other) => other.id === id);
  const choice = affair && AFFAIRS[affair.kind].find((other) => other.id === choiceId);
  if (!affair || !choice) return { ok: false, refusal: { reason: "affairClosed" } };
  const missing = missingFor(campaign.stocks, choice.cost);
  if (missing) return { ok: false, refusal: { reason: "resources", missing } };
  const closed = editIndustry(campaign, { affairs: campaign.industry.affairs.filter((other) => other !== affair) });
  return { ok: true, campaign: choice.apply(spend(closed, choice.cost, "realm"), affair) };
}
/** Sans réponse, la dernière option s'applique d'elle-même. */
export function closeAffairs(campaign: Campaign): Campaign {
  let next = campaign;
  for (const { id, kind, until } of campaign.industry.affairs) if (until <= campaign.day) { const result = answerAffair(next, id, AFFAIRS[kind].at(-1)!.id); if (result.ok) next = result.campaign; }
  return next;
}
