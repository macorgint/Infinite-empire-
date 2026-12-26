import { heldOf } from "@/core/trade/goods";
import type { Campaign, SummatWeek } from "@/core/types";
import { domesticDemand, domesticPrice, summatMarkets, type SummatMarket } from "./buyers";
import { exposureOf, leakOf } from "./networks";
import { controlOf } from "./policy";
import { quotaLeft } from "./quota";
import { crystalLedger, planPlants, summHarvest, summRoom, summatRoom, type CrystalLedger, type PlantView } from "./production";

export interface IndustryOverview {
  harvest: number;
  production: number;
  capacity: number;
  summ: { held: number; room: number };
  summat: { held: number; room: number };
  crystals: CrystalLedger;
  plants: readonly PlantView[];
  domestic: { demand: number; price: number };
  /** Six dernières semaines réunies. */
  recent: SummatWeek;
  leak: { units: number; exposure: number };
  control: number;
  quota: number | null;
  markets: readonly SummatMarket[];
}
const RECENT = 6;
/** Toute l'industrie du Summat sur une page. */
export function industryOverview(campaign: Campaign, crystalIncome: number): IndustryOverview {
  const { industry } = campaign;
  const plants = planPlants(campaign);
  const weeks = [...industry.history.slice(-(RECENT - 1)), industry.week];
  const total = (id: keyof SummatWeek) => Math.round(weeks.reduce((sum, week) => sum + week[id], 0) * 10) / 10;
  const { units } = leakOf(campaign);
  return {
    harvest: summHarvest(campaign), production: Math.round(plants.reduce((sum, { output }) => sum + output, 0) * 10) / 10, capacity: Math.round(plants.filter(({ work }) => work.level > 0).reduce((sum, { capacity, bonus }) => sum + capacity * 2 * (1 + bonus / 100), 0) * 10) / 10,
    summ: { held: heldOf(campaign, "summ"), room: summRoom(campaign) }, summat: { held: heldOf(campaign, "summat"), room: summatRoom(campaign) },
    crystals: crystalLedger(campaign, crystalIncome), plants, domestic: { demand: domesticDemand(campaign), price: domesticPrice(campaign) },
    recent: { summ: total("summ"), summat: total("summat"), crystals: total("crystals"), domestic: total("domestic"), exports: total("exports"), exported: total("exported"), leaked: total("leaked") },
    leak: { units, exposure: exposureOf(campaign, units) }, control: controlOf(campaign), quota: quotaLeft(campaign), markets: summatMarkets(campaign),
  };
}
