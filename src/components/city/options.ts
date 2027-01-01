import {
  CREWS as CROWN_CREWS, BUILDING_TYPES, buildingDefinition, busyCrews, checkConstruction, checkUpgrade as checkCrownUpgrade, daysOfLevel, freeSlots, isMet, maxLevelOf, priceOfLevel, requirementsOfLevel, stageOf,
} from "@/core/capital";
import {
  CREWS, CROWN_CATEGORY, CROWN_ROLE, WORKS, WORK_CATEGORIES, checkUpgrade, checkWorkOrder, crewFor, crewShortage, isShore, jobsOfCrown, jobsOfWork, memsesId, cityById, presenceOf, reportCity, staffPlan, tilesFor, workCost, workDays, workDefinition, worksOf, type Posts,
} from "@/core/cities";
import { missingFor } from "@/core/economy";
import { knows } from "@/core/research/effects";
import { techForWork } from "@/core/research/technologies";
import type { BuildingType, Campaign, CityId, PeopleId, ProvinceId, Requirement, ResourceAmounts, StaffShortage, TechId, WorkCategory, WorkId } from "@/core/types";
import { t } from "@/i18n";
import { describeEffects, describeRefusal, describeRequirement } from "@/i18n/capitalTexts";
import { cityTexts } from "@/i18n/cityTexts";
import { cityViewTexts } from "@/i18n/cityViewTexts";
import { describeWork } from "@/i18n/describeCivic";
import { workforceTexts } from "@/i18n/workforceTexts";
import { list } from "@/i18n/capitalTexts";
import { formatNumber } from "@/i18n";
import { describeWorkGains } from "@/components/civic/workParts";

/*
 * Un bâtiment de la couronne et un ouvrage se présentent de la même façon : même fiche, mêmes conditions,
 * mêmes mots. Seule la couche des règles sait encore d'où chacun vient.
 */

export type OptionType = BuildingType | WorkId;
export interface BuildOption { source: "building" | "work"; type: OptionType; category: WorkCategory }
export type NeedHelp = { to: "technology"; id: TechId } | { to: "workforce" } | { to: "option"; type: OptionType } | { to: "resources" } | { to: "plot" } | { to: "people" } | { to: "works" } | { to: "expand" } | { to: "province"; id: ProvinceId } | { to: "ground" };
export interface Need { id: string; label: string; met: boolean; help: NeedHelp | null;
  /** Pourquoi cela manque, ou quand cela changera, si le nom de la condition ne le dit pas. */
  hint?: string | undefined }
export interface OptionView {
  option: BuildOption;
  name: string;
  text: string;
  /** Exemplaires de la ville, chantiers compris. */
  built: readonly { id: string; level: number; rising: { level: number; days: number; done: number; total: number } | null; paused: boolean }[];
  isUnique: boolean;
  max: number;
  gains: readonly string[];
  running: { upkeep: number; water: number };
  jobs: Posts;
  trains: Posts;
  crew: Posts;
  place: "crown" | "city" | "tile";
}
export interface OrderView { level: number; cost: ResourceAmounts; days: number; needs: readonly Need[]; shortage: StaffShortage | null; refusal: string | null; isReady: boolean }

const { needs: words, hints } = cityViewTexts.build;
export const optionName = (type: OptionType): string => (type in cityTexts.works ? cityTexts.works[type as WorkId].name : t.buildings[type as BuildingType].name);

/** Le même catalogue partout. À Memses, un rôle déjà tenu par la couronne ne s'y trouve qu'une fois. */
export function optionsOf(campaign: Campaign, cityId: CityId): readonly BuildOption[] {
  const isCapital = cityId === memsesId(campaign);
  const works = WORKS.filter(({ id }) => !isCapital || !CROWN_ROLE[id] || worksOf(campaign, cityId).some(({ type }) => type === id)).map(({ id, category }): BuildOption => ({ source: "work", type: id, category }));
  const crown = isCapital ? BUILDING_TYPES.map((type): BuildOption => ({ source: "building", type, category: CROWN_CATEGORY[type] })) : [];
  return [...crown, ...works].sort((a, b) => WORK_CATEGORIES.indexOf(a.category) - WORK_CATEGORIES.indexOf(b.category));
}

export function viewOption(campaign: Campaign, cityId: CityId, option: BuildOption): OptionView {
  const rising = (project: { targetLevel: number; startDay: number; endDay: number } | null) => project && { level: project.targetLevel, days: Math.max(0, project.endDay - campaign.day), done: campaign.day - project.startDay, total: project.endDay - project.startDay };
  if (option.source === "building") {
    const type = option.type as BuildingType;
    const { effects, unique, upkeep, waterUse } = buildingDefinition(type);
    return {
      option, name: t.buildings[type].name, text: t.buildings[type].description, isUnique: unique, max: maxLevelOf(campaign, type), gains: describeEffects(effects), running: { upkeep, water: waterUse }, jobs: jobsOfCrown(type), trains: {}, crew: crewFor(jobsOfCrown(type)), place: "crown",
      built: campaign.capital.buildings.filter((building) => building.type === type).map(({ id, level, project }) => ({ id, level, rising: rising(project), paused: false })),
    };
  }
  const type = option.type as WorkId;
  const { unique, max, upkeep, water, trains, place } = workDefinition(type);
  return {
    option, name: cityTexts.works[type].name, text: cityTexts.works[type].text, isUnique: unique, max, gains: describeWorkGains(type), running: { upkeep, water }, jobs: jobsOfWork(type), trains, crew: crewFor(jobsOfWork(type)), place,
    built: worksOf(campaign, cityId).filter((work) => work.type === type).map(({ id, level, project, paused }) => ({ id, level, rising: rising(project), paused })),
  };
}

/** Une équipe se libère d'elle-même : on dit quand, et on montre les chantiers. */
function crewNeed(campaign: Campaign, projects: readonly ({ endDay: number } | null)[], crews: number): Need {
  const busy = projects.flatMap((project) => (project ? [Math.max(1, project.endDay - campaign.day)] : []));
  const met = busy.length < crews;
  return { id: "crew", label: words.crew, met, help: { to: "works" }, hint: met ? undefined : hints.crew(Math.min(...busy)) };
}

const crewText = (crew: Posts): string => list.format((Object.entries(crew) as [PeopleId, number][]).map(([id, count]) => workforceTexts.crew(formatNumber(count), workforceTexts.groups[id].many)));
export const postsText = (posts: Posts): string => crewText(posts);

function commonNeeds(campaign: Campaign, cityId: CityId, crew: Posts, jobs: Posts, cost: ResourceAmounts): { needs: Need[]; shortage: StaffShortage | null } {
  const shortage = crewShortage(campaign, cityId, jobs);
  return {
    shortage,
    needs: [
      ...(Object.keys(crew).length > 0 ? [{ id: "workforce", label: words.workforce(crewText(crew)), met: shortage === null, help: { to: "workforce" } as const }] : []),
      { id: "resources", label: words.resources, met: missingFor(campaign.stocks, cost) === null, help: { to: "resources" } },
    ],
  };
}

/** Tout ce qu'un nouveau bâtiment demande, rempli ou non : le joueur voit d'un coup ce qui manque. */
export function viewOrder(campaign: Campaign, cityId: CityId, option: BuildOption): OrderView {
  if (option.source === "building") {
    const type = option.type as BuildingType;
    const cost = priceOfLevel(campaign, type, 1);
    const { needs, shortage } = commonNeeds(campaign, cityId, crewFor(jobsOfCrown(type)), jobsOfCrown(type), cost);
    const refusal = checkConstruction(campaign, campaign.capital.provinceId, type);
    return {
      level: 1, cost, days: daysOfLevel(type, 1), shortage, isReady: refusal === null, refusal: refusal && describeRefusal(refusal),
      needs: [
        ...(buildingDefinition(type).unique ? [{ id: "single", label: words.single, met: !campaign.capital.buildings.some((building) => building.type === type), help: null }] : []),
        ...requirementsOfLevel(type, 1).map((requirement) => crownNeed(campaign, requirement)),
        { id: "plot", label: words.plot, met: freeSlots(campaign.capital).length > 0, help: { to: "plot" } },
        crewNeed(campaign, campaign.capital.buildings.map(({ project }) => project), CROWN_CREWS), ...needs,
      ],
    };
  }
  const type = option.type as WorkId;
  const definition = workDefinition(type);
  const { playerId } = campaign.realm;
  const works = worksOf(campaign, cityId);
  const report = reportCity(campaign, cityId);
  const cost = workCost(campaign, playerId, playerId, type, 1);
  const tech = techForWork(type);
  const tiles = definition.place === "tile" ? tilesFor(campaign, cityId, type) : [];
  const refusal = checkWorkOrder(campaign, cityId, type, tiles[0] ?? null);
  const { needs, shortage } = commonNeeds(campaign, cityId, crewFor(jobsOfWork(type)), jobsOfWork(type), cost);
  const land = campaign.realm.lands[cityById(campaign, cityId)?.landId ?? campaign.capital.provinceId]!;
  const tile = cityById(campaign, cityId)?.tile ?? campaign.atlas.sites[cityId]!.tile;
  return {
    level: 1, cost, days: workDays(type, 1), shortage, isReady: refusal === null, refusal: refusal && describeWork(refusal),
    needs: [
      ...(definition.unique ? [{ id: "single", label: words.single, met: !works.some((work) => work.type === type), help: null }] : []),
      ...(tech ? [{ id: "technology", label: words.technology(t.living.technology.technologies[tech].name), met: knows(campaign.research, tech), help: { to: "technology", id: tech } as const }] : []),
      ...(definition.after ? [{ id: "after", label: words.after(cityTexts.works[definition.after].name), met: presenceOf(campaign, cityId, definition.after) > 0, help: { to: "option", type: afterType(campaign, cityId, definition.after) } as const }] : []),
      ...(definition.stage > 1 ? [{ id: "stage", label: words.stage(cityTexts.stages[definition.stage].name), met: report.stage >= definition.stage, help: { to: "people" } as const, hint: hints.stage }] : []),
      ...(type === "commercialPort" ? [{ id: "shore", label: words.shore, met: isShore(campaign.atlas, tile), help: null, hint: hints.shore }] : []),
      ...(land.occupierId !== null || land.revoltSince !== null ? [{ id: "calm", label: words.calm, met: false, help: { to: "province", id: land.id } as const, hint: hints.calm }] : []),
      ...(definition.place === "tile" ? [{ id: "tile", label: words.tile(tiles.length), met: tiles.length > 0, help: { to: "ground" } as const, hint: hints.tile }] : []),
      { id: "plot", label: words.plot, met: definition.place === "tile" ? report.lands.used < report.lands.total : report.slots.used < report.slots.total, help: { to: "plot" } },
      crewNeed(campaign, works.map(({ project }) => project), CREWS), ...needs,
    ],
  };
}
const afterType = (campaign: Campaign, cityId: CityId, after: WorkId): OptionType => (cityId === memsesId(campaign) ? (CROWN_ROLE[after] ?? after) : after);
const crownNeed = (campaign: Campaign, requirement: Requirement): Need => ({
  id: `${requirement.kind}${"id" in requirement ? requirement.id : ""}${"type" in requirement ? requirement.type : ""}`, label: requirement.kind === "technology" ? words.technology(describeRequirement(requirement)) : describeRequirement(requirement), met: isMet(requirement, campaign),
  help: requirement.kind === "technology" ? { to: "technology", id: requirement.id } : requirement.kind === "building" ? { to: "option", type: requirement.type } : requirement.kind === "capitalLevel" ? { to: "expand" } : { to: "plot" },
});

/** Le niveau suivant d'un bâtiment déjà là. */
export function viewUpgrade(campaign: Campaign, cityId: CityId, option: BuildOption, id: string): OrderView | null {
  if (option.source === "building") {
    const building = campaign.capital.buildings.find((one) => one.id === id);
    if (!building || building.project || building.level >= maxLevelOf(campaign, building.type)) return null;
    const level = building.level + 1;
    const cost = priceOfLevel(campaign, building.type, level);
    const jobs = jobsOfCrown(building.type);
    const refusal = checkCrownUpgrade(campaign, building);
    const { needs, shortage } = commonNeeds(campaign, cityId, crewFor(jobs), jobs, cost);
    return { level, cost, days: daysOfLevel(building.type, level), shortage, isReady: refusal === null, refusal: refusal && describeRefusal(refusal), needs: [...requirementsOfLevel(building.type, level).map((requirement) => crownNeed(campaign, requirement)), crewNeed(campaign, campaign.capital.buildings.map(({ project }) => project), CROWN_CREWS), ...needs] };
  }
  const work = worksOf(campaign, cityId).find((one) => one.id === id);
  if (!work || work.project || work.level >= workDefinition(work.type).max) return null;
  const { playerId } = campaign.realm;
  const level = work.level + 1;
  const cost = workCost(campaign, playerId, playerId, work.type, level);
  const jobs = jobsOfWork(work.type);
  const refusal = checkUpgrade(campaign, id);
  const { needs, shortage } = commonNeeds(campaign, cityId, crewFor(jobs), jobs, cost);
  return { level, cost, days: workDays(work.type, level), shortage, isReady: refusal === null, refusal: refusal && describeWork(refusal), needs: [crewNeed(campaign, worksOf(campaign, cityId).map(({ project }) => project), CREWS), ...needs] };
}

export interface Plots { crown: { used: number; total: number } | null; city: { used: number; total: number }; lands: { used: number; total: number }; crews: { free: number; total: number } }
export function plotsOf(campaign: Campaign, cityId: CityId): Plots {
  const { slots, lands } = reportCity(campaign, cityId);
  const isCapital = cityId === memsesId(campaign);
  const total = stageOf(campaign.capital.level).slots;
  const busy = worksOf(campaign, cityId).filter(({ project }) => project !== null).length;
  return { crown: isCapital ? { used: total - freeSlots(campaign.capital).length, total } : null, city: slots, lands, crews: { free: Math.max(0, CREWS - busy) + (isCapital ? Math.max(0, CROWN_CREWS - busyCrews(campaign.capital)) : 0), total: CREWS + (isCapital ? CROWN_CREWS : 0) } };
}
export const staffOf = (campaign: Campaign, cityId: CityId, id: string) => staffPlan(campaign, cityId).posts.find((post) => post.id === id) ?? null;
