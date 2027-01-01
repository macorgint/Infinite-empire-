import type { Campaign, KingdomId, LineGroup, LineSource, ResourceAmounts, ResourceId } from "@/core/types";
import { factionWeight } from "./factions";
import { costOf, yieldOf } from "./lands";
import { activeTreaties, armiesOf, landsOf, openWars, overlordOf, sum, vassalsOf, kingdomOf } from "./query";
import { payOf, rationsOf } from "./units";
import { laneFood, laneIncome } from "./lanes";
import { citiesOf, worksOf } from "@/core/cities/state";
import { workDefinition } from "@/core/cities/works";
import { TRIBUTE_SHARE } from "./treaties";
import { GOVERNMENTS } from "./governments";

/** Ce que donnent toutes les provinces d'un royaume, hors Memses. */
export function provinceIncome(campaign: Campaign, id: KingdomId): Record<ResourceId, number> {
  const total: Record<ResourceId, number> = { gold: 0, food: 0, water: 0, stone: 0, influence: 0, crystals: 0 };
  for (const land of landsOf(campaign.realm, id)) for (const [resource, amount] of Object.entries(yieldOf(campaign, land)) as [ResourceId, number][]) total[resource] += amount;
  return total;
}

export const provinceCosts = (campaign: Campaign, id: KingdomId): number => sum(landsOf(campaign.realm, id).map((land) => costOf(campaign, land)));

/** En guerre, chaque homme coûte un tiers de plus. */
const WAR_PAY = 1.35;
export function armyCosts({ realm, capital }: Campaign, id: KingdomId): { pay: number; food: number } {
  const factor = openWars(realm, id).length > 0 ? WAR_PAY : 1;
  const armies = armiesOf(realm, id);
  const thrift = id === realm.playerId ? 1 - (capital.boons.armyUpkeep ?? 0) / 100 : 1;
  return { pay: sum(armies.map(({ troops }) => payOf(troops))) * factor * thrift, food: sum(armies.map(({ troops }) => rationsOf(troops))) * factor };
}

/** Tribut qu'un vassal verse chaque semaine. */
export function tributeOf(campaign: Campaign, vassalId: KingdomId): number {
  const { realm, capital } = campaign;
  const own = vassalId === realm.playerId ? capital.population * 0.009 + 20 : CROWN_INCOME;
  return Math.max(1, Math.round((provinceIncome(campaign, vassalId).gold + own) * TRIBUTE_SHARE));
}

/** Revenu propre d'une cour étrangère : l'équivalent des terres de la couronne de Memses. */
export const CROWN_INCOME = 22;

/** Solde des réparations de guerre. */
export const reparationsOf = ({ realm }: Campaign, id: KingdomId): number =>
  sum(activeTreaties(realm, id).filter(({ kind }) => kind === "reparations").map(({ parties, weekly }) => (parties[0] === id ? -weekly : weekly)));

/** Entretien des ambassades, par semaine. */
export const POST_COSTS = { ambassador: 2, embassy: 5 } as const;
export const embassyCosts = ({ realm }: Pick<Campaign, "realm">, id: KingdomId): number => sum(realm.embassies.filter(({ from }) => from === id).map(({ kind }) => POST_COSTS[kind]));

/** Lignes que le reste du monde ajoute aux comptes de Memses. Le commerce passe par les routes du trésor. */
export function realmLines(campaign: Campaign, resource: ResourceId): readonly (readonly [LineSource, LineGroup, number])[] {
  const { realm } = campaign;
  const id = realm.playerId;
  const income = provinceIncome(campaign, id)[resource];
  const lines: (readonly [LineSource, LineGroup, number])[] = [["provinces", resource === "gold" ? "tax" : "base", income]];
  const { pay, food } = armyCosts(campaign, id);
  const weight = factionWeight(campaign);
  if (resource === "gold") {
    const overlord = overlordOf(realm, id);
    const paid = reparationsOf(campaign, id);
    lines.push(
      ["provinceCosts", "administration", -provinceCosts(campaign, id)], ["armyPay", "maintenance", -pay],
      ["tribute", "other", sum(vassalsOf(realm, id).map((vassal) => tributeOf(campaign, vassal)))], ["tribute", "administration", overlord ? -tributeOf(campaign, id) : 0],
      ["reparations", paid < 0 ? "administration" : "other", paid], ["merchants", "trade", weight.gold], ["embassies", "administration", -embassyCosts(campaign, id)],
    );
  }
  if (resource === "food") lines.push(["rations", "consumption", -food]);
  if (resource === "influence") lines.push(["nobles", weight.influence < 0 ? "administration" : "other", weight.influence]);
  return lines;
}

/** Ce que mangent, par habitant et par semaine, les villes d'un royaume étranger. */
const MEAL = 0.0035;
/** Part des récoltes des villes que la cour peut compter sur elle : le reste nourrit les fermes. */
const HARVEST = 0.4;
/** Ce que les villes d'un royaume étranger récoltent, moins ce qu'elles mangent. */
export const cityFood = (campaign: Campaign, id: KingdomId): number =>
  sum(citiesOf(campaign, id).map((city) => sum(worksOf(campaign, city.id).map(({ type, level, soil }) => ((workDefinition(type).yields.food ?? 0) * level * soil) / 100)) * HARVEST - sum(Object.values(city.people)) * MEAL));

/** Comptes d'un royaume étranger : mêmes provinces, mêmes soldes, mêmes traités que pour le joueur. */
export function foreignBalance(campaign: Campaign, id: KingdomId): ResourceAmounts & { gold: number; income: number } {
  const { realm } = campaign;
  const income = provinceIncome(campaign, id);
  const { pay, food } = armyCosts(campaign, id);
  const { government, ruler } = kingdomOf(realm, id);
  const trade = (sum(activeTreaties(realm, id).filter(({ kind }) => kind === "trade").map(({ weekly }) => weekly)) + laneIncome(campaign, id)) * (1 + GOVERNMENTS[government].trade / 400);
  const tribute = sum(vassalsOf(realm, id).map((vassal) => tributeOf(campaign, vassal))) - (overlordOf(realm, id) ? tributeOf(campaign, id) : 0);
  const gross = income.gold + CROWN_INCOME + trade + tribute + reparationsOf(campaign, id);
  return {
    gold: gross - provinceCosts(campaign, id) - pay - embassyCosts(campaign, id), income: gross,
    food: Math.round((income.food + 12 + laneFood(campaign, id) + cityFood(campaign, id) - food) * 10) / 10, water: income.water, stone: income.stone + 6, crystals: income.crystals,
    influence: 1.5 + ((ruler?.attributes.diplomacy ?? 5) - 5) * 0.15 + GOVERNMENTS[government].influence + income.influence,
  };
}
