import type { BuildingType, Campaign, CityId, PeopleId, WorkCategory, WorkId } from "@/core/types";
import { levelsOf, memsesId, worksOf } from "./state";

/*
 * Un seul catalogue pour toutes les villes. Memphis garde les bâtiments de sa couronne, avec leurs
 * niveaux et leurs comptes ; ils s'y rangent dans les mêmes catégories que les ouvrages. Quand un
 * bâtiment de la couronne tient déjà un rôle, l'ouvrage équivalent ne se propose pas une seconde fois.
 */

/** Catégorie d'un bâtiment de la couronne dans le menu commun. */
export const CROWN_CATEGORY: Readonly<Record<BuildingType, WorkCategory>> = {
  estate: "agricultural", granary: "agricultural", quarry: "industrial", market: "commercial", workshop: "industrial", warehouse: "commercial", wells: "water", irrigation: "water", roads: "commercial", reservoir: "water",
  palace: "administrative", administration: "administrative", temple: "religious", training: "military", walls: "military", observatory: "scientific", sunwell: "industrial", foundry: "industrial", infirmary: "residential",
};

/** Postes d'un bâtiment de la couronne, par niveau. */
export const CROWN_JOBS: Readonly<Record<BuildingType, Readonly<Partial<Record<PeopleId, number>>>>> = {
  estate: { farmers: 220 }, granary: { workers: 60 }, quarry: { workers: 180 }, market: { merchants: 120, workers: 40 }, workshop: { artisans: 140, workers: 60 }, warehouse: { workers: 70 },
  wells: { workers: 50 }, irrigation: { workers: 40, farmers: 60 }, roads: { workers: 60 }, reservoir: { workers: 40 }, palace: { administrators: 50, nobles: 50 }, administration: { administrators: 150 },
  temple: { clergy: 110 }, training: { soldiers: 180 }, walls: { soldiers: 90 }, observatory: { scholars: 90 }, sunwell: { artisans: 80, scholars: 20 }, foundry: { artisans: 160, workers: 80 }, infirmary: { scholars: 60, clergy: 30 },
};

/** Ouvrages dont un bâtiment de la couronne tient le rôle à Memphis. */
export const CROWN_ROLE: Readonly<Partial<Record<WorkId, BuildingType>>> = {
  royalMarket: "market", grainStorage: "granary", resourceWorkshop: "workshop", templeOfNephar: "temple", administrativeComplex: "administration", governorResidence: "palace",
  recruitmentGrounds: "training", defensiveWorks: "walls", researchInstitute: "observatory", irrigationNetwork: "irrigation", waterReservoir: "reservoir",
};

/** Niveaux d'un ouvrage dans une ville, bâtiment équivalent de la couronne compris. */
export function presenceOf(campaign: Pick<Campaign, "atlas" | "capital" | "cities">, cityId: CityId, id: WorkId): number {
  const own = levelsOf(worksOf(campaign, cityId), id);
  const role = CROWN_ROLE[id];
  return role && cityId === memsesId(campaign) ? own + campaign.capital.buildings.reduce((sum, { type, level }) => sum + (type === role ? level : 0), 0) : own;
}
