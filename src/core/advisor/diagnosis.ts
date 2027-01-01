import {
  WORKS, cityById, cityVitals, isPeople, lodgingOf, memsesId, presenceOf, reportCity, schoolsFor, staffPlan, type StaffedPost,
} from "@/core/cities";
import { isExpense } from "@/core/economy/plan";
import { weeksLeft } from "@/core/economy/alerts";
import type { BuildingType, Campaign, CityId, GrowthFactorId, HomeClass, LineSource, PeopleId, TechId, WeekPlan, WorkId } from "@/core/types";
import { TECHNOLOGIES } from "@/core/research/technologies";
import { knows } from "@/core/research/effects";
import type { CounselPath } from "./sources";

/*
 * Un diagnostic répond toujours aux quatre mêmes questions : que se passe-t-il, pourquoi, qu'arrivera-t-il si
 * rien ne change, et que faire. Les causes sortent des calculs de la semaine, jamais d'une phrase toute faite,
 * et chaque remède ouvre l'écran où il se prend.
 */
export type ProblemId = "falling" | "stalled" | "full" | "loss" | "foodLow" | "waterLow" | "understaffed" | "idle";
export type Cause =
  | { kind: "factor"; id: GrowthFactorId; points: number }
  | { kind: "expense"; source: LineSource; amount: number }
  | { kind: "group"; group: PeopleId; count: number }
  | { kind: "limit"; id: "homesFull" | "paused" | "water" | "soil" | "unrest" | "age" | "schools" | "nobility"; value?: number };
export type CureId =
  | "buildHomes" | "buildNoble" | "grow" | "buildWater" | "calmTaxes" | "buildTemple" | "openJobs" | "learnMedicine" | "betterHomes" | "buyFood" | "buyWater" | "lowerExpenses" | "raiseTaxes" | "sellGoods" | "tradeRoute"
  | "train" | "setPriority" | "resume" | "restoreSoil" | "seeCity" | "calmProvince";
export interface Cure { id: CureId; path: CounselPath; work?: WorkId | BuildingType; tech?: TechId; group?: PeopleId }
export interface Diagnosis {
  id: ProblemId;
  tone: "bad" | "warning";
  cityId: CityId | null;
  /** Bâtiment en cause, pour `idle`. */
  work?: { id: string; type: WorkId | BuildingType; rate: number };
  /** Chiffre principal : habitants, monnaie, semaines ou postes. */
  amount: number;
  weeks: number | null;
  causes: readonly Cause[];
  cures: readonly Cure[];
}

const build = (id: CureId, cityId: CityId, type: WorkId | BuildingType, extra: Partial<Cure> = {}): Cure => ({ id, path: { to: "city", cityId, tab: "build", building: type }, work: type, ...extra });
const unique = (cures: readonly Cure[], most = 4): readonly Cure[] => [...new Map(cures.map((cure) => [`${cure.id}-${cure.work ?? ""}`, cure])).values()].slice(0, most);

/** Logement à bâtir d'abord : celui de la classe où l'on se serre le plus. */
export function homeToBuild(campaign: Campaign, cityId: CityId): WorkId {
  const { cramped } = lodgingOf(campaign, cityId);
  const { stage } = reportCity(campaign, cityId);
  const [group] = (Object.entries(cramped) as [PeopleId, number][]).filter(([id]) => id !== "nobles").sort((a, b) => b[1] - a[1])[0] ?? [null];
  const wanted: HomeClass = group === "scholars" || group === "administrators" ? "scholarly" : group ? (stage >= 2 ? "advanced" : "artisan") : "basic";
  return wanted === "scholarly" ? "scholarsQuarter" : wanted === "advanced" ? "residentialComplex" : wanted === "artisan" ? "artisanQuarter" : stage >= 2 && lodgingOf(campaign, cityId).standard < 48 ? "residentialComplex" : "workerHousing";
}
const nextMedicine = (campaign: Campaign): TechId | null => TECHNOLOGIES.find(({ id, branch, requires, boons }) => branch === "medicine" && (boons.health ?? 0) > 0 && !knows(campaign.research, id) && requires.every((need) => knows(campaign.research, need)))?.id ?? null;

/** Pourquoi une population stagne ou recule. Rien à dire tant qu'elle grandit. */
export function diagnosePopulation(campaign: Campaign, plan: WeekPlan, cityId: CityId): Diagnosis | null {
  const city = cityById(campaign, cityId);
  if (city && city.ready > campaign.day) return null;
  const isCapital = cityId === memsesId(campaign);
  const lodging = lodgingOf(campaign, cityId);
  const vitals = city ? cityVitals(campaign, city) : null;
  const people = city ? reportCity(campaign, cityId).population : Math.round(campaign.capital.population);
  const change = vitals ? vitals.births - vitals.deaths + vitals.arrivals - vitals.departures : plan.population.after - plan.population.before;
  const factors = vitals?.causes ?? plan.population.growth;
  const isFull = lodging.open - people <= Math.max(20, people * 0.01);
  if (change > people * 0.0006 && !isFull) return null;
  // Des décès ordinaires ne sont pas un problème : on ne cite que ce qui sort de l'ordinaire.
  const heavy = factors.filter(({ id, points }) => points <= -0.02 && id !== "deaths" && id !== "limit" && id !== "migration").toSorted((a, b) => a.points - b.points).slice(0, 4);
  const causes: Cause[] = [...(isFull ? [{ kind: "limit" as const, id: "homesFull" as const, value: Math.max(0, lodging.open - people) }] : []), ...heavy.map(({ id, points }) => ({ kind: "factor" as const, id, points }))];
  const has = (id: GrowthFactorId) => heavy.some((factor) => factor.id === id);
  const medicine = nextMedicine(campaign);
  const cures: Cure[] = [
    ...(isFull || has("crowding") ? [build("buildHomes", cityId, homeToBuild(campaign, cityId))] : []),
    ...(has("foodShortage") ? [build("grow", cityId, isCapital ? "estate" : "agriculturalEstate"), { id: "buyFood" as const, path: { to: "market" as const } }] : []),
    ...(has("waterShortage") ? [build("buildWater", cityId, isCapital ? "wells" : "undergroundExtraction")] : []),
    ...(has("satisfaction") ? [{ id: "calmTaxes" as const, path: { to: "council" as const } }, build("buildTemple", cityId, isCapital ? "temple" : "templeOfNephar")] : []),
    ...(has("stability") ? [build("buildTemple", cityId, isCapital ? "temple" : "templeOfNephar")] : []),
    ...(has("employment") ? [build("openJobs", cityId, isCapital ? "workshop" : "resourceWorkshop")] : []),
    ...(has("standards") ? [build("betterHomes", cityId, "residentialComplex")] : []),
    ...(medicine ? [{ id: "learnMedicine" as const, path: { to: "tech" as const, tech: medicine }, tech: medicine }] : []),
  ];
  return { id: change < 0 ? "falling" : isFull ? "full" : "stalled", tone: change < 0 ? "bad" : "warning", cityId, amount: Math.abs(change), weeks: null, causes, cures: unique(cures) };
}

/** Pourquoi le trésor se vide : les plus grosses dépenses, dans l'ordre. */
export function diagnoseTreasury(campaign: Campaign, plan: WeekPlan): Diagnosis | null {
  const { gold } = plan.flows;
  if (gold.net >= 0) return null;
  const causes = plan.lines.filter((line) => line.resource === "gold" && isExpense(line)).toSorted((a, b) => a.amount - b.amount).slice(0, 4).map(({ source, amount }): Cause => ({ kind: "expense", source, amount: -amount }));
  const cures: Cure[] = [
    ...(causes.some((cause) => cause.kind === "expense" && cause.source === "armyPay") ? [{ id: "lowerExpenses" as const, path: { to: "armies" as const } }] : []),
    ...(campaign.economy.tax !== "high" ? [{ id: "raiseTaxes" as const, path: { to: "council" as const } }] : []),
    { id: "tradeRoute", path: { to: "route" } }, { id: "sellGoods", path: { to: "market" } }, build("openJobs", memsesId(campaign), "market"),
  ];
  return { id: "loss", tone: gold.unmet > 0 || (weeksLeft(gold) ?? 99) < 8 ? "bad" : "warning", cityId: null, amount: Math.round(-gold.net), weeks: weeksLeft(gold), causes, cures: unique(cures) };
}

/** Une réserve qui baisse, avec ce qui la vide. */
export function diagnoseReserve(campaign: Campaign, plan: WeekPlan, resource: "food" | "water"): Diagnosis | null {
  const flow = plan.flows[resource];
  if (flow.net >= 0) return null;
  const capital = memsesId(campaign);
  const causes = plan.lines.filter((line) => line.resource === resource && line.amount < 0).toSorted((a, b) => a.amount - b.amount).slice(0, 4).map(({ source, amount }): Cause => ({ kind: "expense", source, amount: -amount }));
  const cures: Cure[] = resource === "food" ? [build("grow", capital, "estate"), { id: "buyFood", path: { to: "market" } }, { id: "tradeRoute", path: { to: "route" } }] : [build("buildWater", capital, "wells"), build("buildWater", capital, "irrigation"), { id: "buyWater", path: { to: "market" } }];
  return { id: resource === "food" ? "foodLow" : "waterLow", tone: flow.unmet > 0 || (weeksLeft(flow) ?? 99) < 8 ? "bad" : "warning", cityId: null, amount: Math.round(-flow.net), weeks: weeksLeft(flow), causes, cures: unique(cures) };
}

const cureFor = (campaign: Campaign, cityId: CityId, group: PeopleId): Cure => {
  if (group === "nobles") return build("buildNoble", cityId, "nobleResidence", { group });
  const school = schoolsFor(group, WORKS).find((id) => presenceOf(campaign, cityId, id) === 0) ?? schoolsFor(group, WORKS)[0];
  return school ? build("train", cityId, school, { group }) : build("buildHomes", cityId, homeToBuild(campaign, cityId), { group });
};

/** Pourquoi des postes restent vides dans une ville. */
export function diagnoseStaff(campaign: Campaign, cityId: CityId): Diagnosis | null {
  const { short, totals } = staffPlan(campaign, cityId);
  const groups = (Object.entries(short) as [PeopleId, number][]).filter(([, count]) => count >= 5).toSorted((a, b) => b[1] - a[1]);
  if (groups.length === 0) return null;
  const nobility = groups.some(([group]) => group === "nobles");
  const causes: Cause[] = [...groups.slice(0, 4).map(([group, count]): Cause => ({ kind: "group", group, count })), ...(nobility ? [{ kind: "limit" as const, id: "nobility" as const }] : []), ...(groups.some(([group]) => group !== "nobles") ? [{ kind: "limit" as const, id: "schools" as const }] : [])];
  return { id: "understaffed", tone: "warning", cityId, amount: totals.openings, weeks: null, causes, cures: unique([...groups.slice(0, 3).map(([group]) => cureFor(campaign, cityId, group)), { id: "setPriority", path: { to: "city", cityId, tab: "work" } }]) };
}

/** Sous cette part de sa production, un bâtiment mérite une explication. */
export const WEAK_RATE = 0.6;
/** Pourquoi un bâtiment tourne au ralenti. */
export function diagnoseWork(campaign: Campaign, cityId: CityId, workId: string): Diagnosis | null {
  const report = reportCity(campaign, cityId);
  const output = report.outputs.find(({ work }) => work.id === workId);
  const post: StaffedPost | undefined = report.staff.posts.find(({ id }) => id === workId);
  if (!output && !post) return null;
  const type = output?.work.type ?? post!.type;
  const rate = output ? output.rate : post!.rate;
  if (rate >= WEAK_RATE) return null;
  const land = campaign.realm.lands[cityById(campaign, cityId)?.landId ?? campaign.capital.provinceId]!;
  const causes: Cause[] = [];
  const cures: Cure[] = [];
  if (output?.work.paused) { causes.push({ kind: "limit", id: "paused" }); cures.push({ id: "resume", path: { to: "city", cityId, tab: "build", building: type } }); }
  if (post && post.rate < 0.95) {
    for (const [group, wanted] of Object.entries(post.wanted)) if (isPeople(group) && wanted - (post.staff[group] ?? 0) >= 1) { causes.push({ kind: "group", group, count: Math.round(wanted - (post.staff[group] ?? 0)) }); cures.push(cureFor(campaign, cityId, group)); }
    cures.push({ id: "setPriority", path: { to: "city", cityId, tab: "work" } });
  }
  if (output && output.water < 0.95) { causes.push({ kind: "limit", id: "water", value: Math.round(output.water * 100) }); cures.push(build("buildWater", cityId, "undergroundExtraction")); }
  if (output && output.soil < 0.85) { causes.push({ kind: "limit", id: "soil", value: Math.round(output.work.soil) }); cures.push(build("restoreSoil", cityId, "restorationStation")); }
  if (land.revoltSince !== null || land.occupierId !== null) { causes.push({ kind: "limit", id: "unrest" }); cures.push({ id: "calmProvince", path: { to: "province", id: land.id } }); }
  if (causes.length === 0) causes.push({ kind: "limit", id: "age" });
  return { id: "idle", tone: "warning", cityId, work: { id: workId, type, rate }, amount: Math.round(rate * 100), weeks: null, causes, cures: unique(cures) };
}

/** Problèmes d'une ville, du plus pressant au moins pressant. */
export function diagnoseCity(campaign: Campaign, plan: WeekPlan, cityId: CityId): readonly Diagnosis[] {
  const found = [diagnosePopulation(campaign, plan, cityId), ...(cityId === memsesId(campaign) ? [diagnoseReserve(campaign, plan, "food"), diagnoseReserve(campaign, plan, "water"), diagnoseTreasury(campaign, plan)] : []), diagnoseStaff(campaign, cityId)];
  return found.filter((one): one is Diagnosis => one !== null).toSorted((a, b) => Number(b.tone === "bad") - Number(a.tone === "bad"));
}
