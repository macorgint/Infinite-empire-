import { empireEffect, reportCity } from "@/core/cities/report";
import { cityById, effectSum, ownWorks, workById, worksOf } from "@/core/cities/state";
import { isField, isPlant } from "@/core/cities/works";
import { boonOf } from "@/core/empire/boons";
import { heldOf, moveGood } from "@/core/trade/goods";
import { lineNeeds } from "@/core/trade/workshops";
import type { Campaign, PlantScale, ResourceId, Work, WorkId } from "@/core/types";
import { hasAuthority } from "./laws";
import { countSummat } from "./state";
import { soilFor, type SummSoil } from "./terrain";

/*
 * SUMM + CRISTAL, dans une usine, donnent du SUMMAT. Il n'existe aucun autre chemin : ni champ, ni
 * atelier, ni marché ne peut en faire apparaître.
 */
export const SUMMAT_RECIPE = { summ: 5, crystals: 1, summat: 2 } as const;
export const SCALES: Readonly<Record<PlantScale, { pace: number; cost: number; leak: number }>> = {
  small: { pace: 0.5, cost: 5, leak: 0.8 }, commercial: { pace: 1, cost: 6, leak: 1.1 }, industrial: { pace: 1.8, cost: 8, leak: 1.3 }, state: { pace: 1.4, cost: 9, leak: 0.4 },
};
export const SCALE_IDS = Object.keys(SCALES) as PlantScale[];
export type ScaleRefusal = "refinery" | "authority";
/** L'échelle industrielle demande une raffinerie ; la production d'État, une Autorité du Summat. */
export const checkScale = (campaign: Pick<Campaign, "cities" | "realm">, type: WorkId, scale: PlantScale): ScaleRefusal | null => (scale === "industrial" && type !== "summatRefinery" ? "refinery" : scale === "state" && !hasAuthority(campaign) ? "authority" : null);

const tenth = (value: number) => Math.round(value * 10) / 10;

/* ---------- Le Summ, dans les champs ---------- */

const FIELD_SIZE: Readonly<Partial<Record<WorkId, number>>> = { summField: 1, summEstate: 2.1, protectedSummEstate: 1.8 };
const SUMM_PER_FIELD = 4.4;
export interface FieldView { work: Work; ground: SummSoil; harvest: number; best: number; staffing: number; water: number; bonus: number }
/** Récolte hebdomadaire d'un champ : la terre, les bras, l'eau, le sol et le savoir y comptent. */
export function viewField(campaign: Campaign, work: Work): FieldView {
  const ground = soilFor(campaign, work.tile!);
  const output = reportCity(campaign, work.cityId).outputs.find((other) => other.work.id === work.id);
  const bonus = effectSum(worksOf(campaign, work.cityId), "summYield") + boonOf(campaign, "summYield");
  const best = SUMM_PER_FIELD * (FIELD_SIZE[work.type] ?? 1) * Math.max(1, work.level) * (ground.score / 70) * (1 + bonus / 100);
  return { work, ground, harvest: tenth(best * (output?.rate ?? 0)), best: tenth(best), staffing: output?.staffing ?? 0, water: output?.water ?? 1, bonus };
}
export const summFields = (campaign: Pick<Campaign, "cities" | "realm">): readonly Work[] => ownWorks(campaign).filter(({ type, tile }) => isField(type) && tile !== null);
export const summHarvest = (campaign: Campaign): number => tenth(summFields(campaign).filter(({ level }) => level > 0).reduce((sum, work) => sum + viewField(campaign, work).harvest, 0));

/* ---------- Réserves ---------- */

const ROOM = 40;
export const summRoom = (campaign: Campaign): number => Math.round(ROOM + empireEffect(campaign, "summStorage") + boonOf(campaign, "summStorage"));
export const summatRoom = (campaign: Campaign): number => Math.round(ROOM + empireEffect(campaign, "summatStorage") + boonOf(campaign, "summStorage") / 2);

/** Cristaux que les usines peuvent prendre : les réserves gardées et les ateliers passent d'abord. */
export const crystalsForSummat = (campaign: Campaign): number => Math.max(0, tenth(campaign.stocks.crystals - campaign.industry.reserves.research - campaign.industry.reserves.industry - lineNeeds(campaign, "crystals")));

/* ---------- Le Summat, dans les usines ---------- */

export type PlantStatus = "building" | "paused" | "working" | "slowed" | "noSumm" | "noCrystals" | "full" | "noWorkers" | "authority" | "unrest";
export interface PlantView {
  work: Work;
  scale: PlantScale;
  status: PlantStatus;
  /** Lots par semaine : au mieux, puis en vrai. */
  capacity: number;
  batches: number;
  needs: { summ: number; crystals: number };
  uses: { summ: number; crystals: number; gold: number };
  output: number;
  /** Bonus de rendement, en pour cent, et jours que prend un lot. */
  bonus: number;
  days: number;
  staffing: number;
}
export const summatPlants = (campaign: Pick<Campaign, "cities" | "realm">): readonly Work[] => ownWorks(campaign).filter(({ type }) => isPlant(type));

const cache = new WeakMap<Campaign, readonly PlantView[]>();
/** Partage la récolte et les cristaux entre les usines, la plus ancienne d'abord. Ce que l'écran montre est ce que la semaine fera. */
export function planPlants(campaign: Campaign): readonly PlantView[] {
  const known = cache.get(campaign);
  if (known) return known;
  let summ = heldOf(campaign, "summ");
  let crystals = crystalsForSummat(campaign);
  let room = summatRoom(campaign) - heldOf(campaign, "summat");
  const views = summatPlants(campaign).map((work): PlantView => {
    const wanted = work.scale ?? "small";
    const blocked = checkScale(campaign, work.type, wanted);
    const scale = wanted;
    const { pace, cost } = SCALES[scale];
    const report = reportCity(campaign, work.cityId).outputs.find((other) => other.work.id === work.id);
    const bonus = boonOf(campaign, "summatOutput") + effectSum(worksOf(campaign, work.cityId), "summatOutput");
    const yields = SUMMAT_RECIPE.summat * (1 + bonus / 100);
    const capacity = tenth(pace * Math.max(1, work.level) * (work.type === "summatRefinery" ? 2.5 : 1));
    const staffing = report?.staffing ?? 0;
    const able = work.level === 0 || work.paused || blocked ? 0 : capacity * Math.min(1.5, report?.rate ?? 0);
    const batches = Math.max(0, Math.floor(Math.min(able, summ / SUMMAT_RECIPE.summ, crystals / SUMMAT_RECIPE.crystals, room / yields) * 100) / 100);
    const status: PlantStatus = work.level === 0 ? "building" : work.paused ? "paused" : blocked ? "authority" : room <= 0.05 ? "full" : able < 0.05 ? (staffing < 0.1 ? "noWorkers" : "unrest") : summ < 0.5 ? "noSumm" : crystals < 0.1 ? "noCrystals" : batches < able * 0.97 ? "slowed" : "working";
    const uses = { summ: tenth(batches * SUMMAT_RECIPE.summ), crystals: tenth(batches * SUMMAT_RECIPE.crystals), gold: Math.round(batches * cost) };
    const output = tenth(batches * yields);
    summ -= uses.summ;
    crystals -= uses.crystals;
    room -= output;
    return { work, scale, status, capacity, batches, needs: { summ: tenth(capacity * SUMMAT_RECIPE.summ), crystals: tenth(capacity * SUMMAT_RECIPE.crystals) }, uses, output, bonus, days: Math.max(1, Math.round(10 / Math.max(0.1, capacity))), staffing };
  });
  cache.set(campaign, views);
  return views;
}
/** Ce que les usines prennent aux réserves chaque semaine : cristaux et monnaie. */
export const plantNeeds = (campaign: Campaign, resource: ResourceId): number => (resource === "crystals" || resource === "gold") && campaign.cities.works.length > 0 ? tenth(planPlants(campaign).reduce((sum, { uses }) => sum + uses[resource], 0)) : 0;

/** Range la récolte et le Summat de la semaine. `before` est la partie d'avant le bilan, qui a déjà payé les cristaux. */
export function storeSummat(campaign: Campaign, before: Campaign): Campaign {
  if (before.cities.works.length === 0) return campaign;
  const plants = planPlants(before);
  const used = plants.reduce((sum, { uses }) => sum + uses.summ, 0);
  const crystals = plants.reduce((sum, { uses }) => sum + uses.crystals, 0);
  const made = tenth(plants.reduce((sum, { output }) => sum + output, 0));
  const harvest = Math.max(0, tenth(Math.min(summHarvest(before), summRoom(before) - heldOf(campaign, "summ") + used)));
  if (used === 0 && made === 0 && harvest === 0) return campaign;
  return countSummat(moveGood(moveGood(campaign, "summ", harvest - used), "summat", made), { summ: harvest, summat: made, crystals });
}

/* ---------- Le compte des cristaux ---------- */

export interface CrystalLedger { held: number; research: number; industry: number; workshops: number; summat: number; trade: number; free: number; wanted: number; /** Semaines avant la pénurie ; nul si la réserve tient. */ weeksLeft: number | null; isShort: boolean }
/** Où vont les cristaux, et combien de temps ils tiendront. `income` est ce qui entre chaque semaine, avant les usines et les ateliers. */
export function crystalLedger(campaign: Campaign, income: number): CrystalLedger {
  const { reserves } = campaign.industry;
  const workshops = tenth(lineNeeds(campaign, "crystals"));
  const plants = planPlants(campaign);
  const summat = tenth(plants.reduce((sum, { uses }) => sum + uses.crystals, 0));
  const wanted = tenth(plants.filter(({ status }) => !["building", "paused", "authority", "unrest", "noWorkers"].includes(status)).reduce((sum, { needs, staffing }) => sum + needs.crystals * Math.min(1, staffing), 0));
  const held = campaign.stocks.crystals;
  const trade = tenth(campaign.trade.routes.reduce((sum, { exports, days, stage }) => sum + (exports?.good === "crystals" && stage !== "paused" ? (exports.quantity * 10) / Math.max(10, days * 2) : 0), 0));
  const free = Math.max(0, tenth(held - reserves.research - reserves.industry));
  const drain = wanted + workshops + trade - income;
  return { held, research: reserves.research, industry: reserves.industry, workshops, summat, trade, free, wanted, weeksLeft: drain > 0.05 ? Math.floor(free / drain) : null, isShort: wanted > 0.05 && free < wanted };
}
export const plantTown = (campaign: Campaign, id: string): string => { const work = workById(campaign, id)!; return cityById(campaign, work.cityId)?.name ?? campaign.atlas.sites[work.cityId]!.name; };
