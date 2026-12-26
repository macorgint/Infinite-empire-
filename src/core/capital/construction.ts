import { buildingCost } from "@/core/dynasty/effects";
import { missingFor, spend } from "@/core/economy/inventory";
import { crewShortage, jobsOfCrown } from "@/core/cities/labour";
import { memsesId } from "@/core/cities/state";
import { extraLevels, knows } from "@/core/research/effects";
import type {
  Building, BuildingType, Campaign, Capital, CapitalLevel, CompletionEvent, ConstructionStatus, Project, ProvinceId, Requirement, ResourceAmounts, StaffShortage,
} from "@/core/types";
import { buildingDefinition, costOfLevel, daysOfLevel, requirementsOfLevel } from "./buildings";
import { freeSlots, nextStage, type CapitalStage } from "./development";

/** Chantiers menés en même temps, agrandissement de la ville compris. */
export const CREWS = 2;

/** Raison d'un refus. L'interface en tire son message ; aucun refus ne modifie la partie. */
export type Refusal =
  | { reason: "notControlled" }
  | { reason: "duplicate" }
  | { reason: "requirement"; requirement: Requirement }
  | { reason: "maxLevel" }
  | { reason: "busy" }
  | { reason: "slots" }
  | { reason: "crews" }
  | { reason: "workforce"; missing: StaffShortage }
  | { reason: "resources"; missing: ResourceAmounts };

export type OrderResult = { ok: true; campaign: Campaign } | { ok: false; refusal: Refusal };

export const statusOf = ({ level, project }: Building): ConstructionStatus =>
  project === null ? "active" : level === 0 ? "building" : "upgrading";

/** Avancement d'un chantier, de 0 à 1. */
export const progressOf = ({ startDay, endDay }: Project, day: number): number =>
  Math.min(1, Math.max(0, (day - startDay) / (endDay - startDay)));

export const busyCrews = ({ buildings, expansion }: Capital): number =>
  buildings.filter(({ project }) => project !== null).length + (expansion ? 1 : 0);

/** Dernier niveau d'un bâtiment pour cet empire : certaines techniques le repoussent. */
export const maxLevelOf = ({ research }: Pick<Campaign, "research">, type: BuildingType): number => buildingDefinition(type).maxLevel + extraLevels(research, type);

export function isMet(requirement: Requirement, { capital: { level, buildings }, research }: Pick<Campaign, "capital" | "research">): boolean {
  switch (requirement.kind) {
    case "capitalLevel":
      return level >= requirement.level;
    case "building":
      return buildings.some((building) => building.type === requirement.type && building.level >= requirement.level);
    case "buildingCount":
      return buildings.filter((building) => building.level > 0).length >= requirement.count;
    case "technology":
      return knows(research, requirement.id);
  }
}

/** Prix d'un niveau pour cet empire, architecte et souverain compris : c'est celui qui est affiché et payé. */
export const priceOfLevel = (campaign: Campaign, type: BuildingType, level: number): ResourceAmounts =>
  buildingCost(campaign, costOfLevel(type, level), buildingDefinition(type).category);
export const priceOfStage = (campaign: Campaign, { cost }: CapitalStage): ResourceAmounts => buildingCost(campaign, cost, "expansion");

/** Contrôles communs à tous les chantiers ; les ressources viennent en dernier. */
function checkProject(campaign: Campaign, requires: readonly Requirement[], cost: ResourceAmounts, type: BuildingType | null = null): Refusal | null {
  const { stocks, capital } = campaign;
  const requirement = requires.find((candidate) => !isMet(candidate, campaign));
  if (requirement) return { reason: "requirement", requirement };
  if (busyCrews(capital) >= CREWS) return { reason: "crews" };
  const crew = type && crewShortage(campaign, memsesId(campaign), jobsOfCrown(type));
  if (crew) return { reason: "workforce", missing: crew };
  const missing = missingFor(stocks, cost);
  return missing && { reason: "resources", missing };
}

/** Seule la capitale a des emplacements ; la conquête ouvrira plus tard d'autres provinces. */
export function checkConstruction(campaign: Campaign, provinceId: ProvinceId, type: BuildingType): Refusal | null {
  const { capital } = campaign;
  if (provinceId !== capital.provinceId) return { reason: "notControlled" };
  if (buildingDefinition(type).unique && capital.buildings.some((building) => building.type === type)) return { reason: "duplicate" };
  const refusal = checkProject(campaign, requirementsOfLevel(type, 1), priceOfLevel(campaign, type, 1), type);
  if (refusal?.reason === "requirement") return refusal;
  return freeSlots(capital).length === 0 ? { reason: "slots" } : refusal;
}

export function checkUpgrade(campaign: Campaign, building: Building): Refusal | null {
  if (building.project) return { reason: "busy" };
  const level = building.level + 1;
  if (level > maxLevelOf(campaign, building.type)) return { reason: "maxLevel" };
  return checkProject(campaign, requirementsOfLevel(building.type, level), priceOfLevel(campaign, building.type, level), building.type);
}

export function checkExpansion(campaign: Campaign): Refusal | null {
  const { capital } = campaign;
  const stage = nextStage(capital.level);
  if (!stage) return { reason: "maxLevel" };
  if (capital.expansion) return { reason: "busy" };
  return checkProject(campaign, stage.requires, priceOfStage(campaign, stage));
}

const plan = (day: number, days: number, targetLevel: number): Project => ({ targetLevel, startDay: day, endDay: day + days });

export function orderConstruction(campaign: Campaign, provinceId: ProvinceId, type: BuildingType): OrderResult {
  const refusal = checkConstruction(campaign, provinceId, type);
  if (refusal) return { ok: false, refusal };
  const { capital, day, nextId } = campaign;
  const building: Building = {
    id: `building-${nextId}`,
    type,
    level: 0,
    slot: freeSlots(capital)[0]!.index,
    project: plan(day, daysOfLevel(type, 1), 1),
  };
  return {
    ok: true,
    campaign: {
      ...spend(campaign, priceOfLevel(campaign, type, 1), "works"),
      nextId: nextId + 1,
      capital: { ...capital, buildings: [...capital.buildings, building] },
    },
  };
}

export function orderUpgrade(campaign: Campaign, buildingId: string): OrderResult {
  const { capital, day } = campaign;
  const target = capital.buildings.find(({ id }) => id === buildingId);
  if (!target) throw new Error(`Bâtiment inconnu : ${buildingId}`);
  const refusal = checkUpgrade(campaign, target);
  if (refusal) return { ok: false, refusal };
  const level = target.level + 1;
  const project = plan(day, daysOfLevel(target.type, level), level);
  return {
    ok: true,
    campaign: {
      ...spend(campaign, priceOfLevel(campaign, target.type, level), "works"),
      capital: {
        ...capital,
        buildings: capital.buildings.map((building) => (building === target ? { ...building, project } : building)),
      },
    },
  };
}

export function orderExpansion(campaign: Campaign): OrderResult {
  const refusal = checkExpansion(campaign);
  if (refusal) return { ok: false, refusal };
  const { capital, day } = campaign;
  const stage = nextStage(capital.level)!;
  return {
    ok: true,
    campaign: {
      ...spend(campaign, priceOfStage(campaign, stage), "works"),
      capital: { ...capital, expansion: plan(day, stage.days, stage.level) },
    },
  };
}

/** Achève les chantiers arrivés à terme : leurs effets comptent à partir de cet instant. */
export function completeProjects(capital: Capital, day: number): { capital: Capital; events: CompletionEvent[] } {
  const events: CompletionEvent[] = [];
  const isDone = (project: Project | null): project is Project => project !== null && project.endDay <= day;
  const buildings = capital.buildings.map((building) => {
    if (!isDone(building.project)) return building;
    const level = building.project.targetLevel;
    events.push({ kind: building.level === 0 ? "built" : "upgraded", type: building.type, level });
    return { ...building, level, project: null };
  });
  if (!isDone(capital.expansion)) return events.length > 0 ? { capital: { ...capital, buildings }, events } : { capital, events };
  const level = capital.expansion.targetLevel as CapitalLevel;
  events.push({ kind: "expanded", level });
  return { capital: { ...capital, buildings, level, expansion: null }, events };
}
