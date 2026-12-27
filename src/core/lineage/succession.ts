import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { clamp } from "@/core/dynasty/attributes";
import { withDynasty } from "@/core/dynasty/edit";
import { isAlive, reignOf, rulerOf } from "@/core/dynasty/query";
import { changeOpinion } from "@/core/dynasty/relationships";
import { changeStanding } from "@/core/dynasty/standing";
import { claimOf, successionOrder } from "@/core/dynasty/succession";
import { missingFor, spend } from "@/core/economy/inventory";
import { bondBetween, bondKey, rememberBond } from "@/core/families/bonds";
import { backersOf } from "@/core/families/claims";
import { changeStance, greatHouses } from "@/core/families/houses";
import type { Campaign, Character, CharacterId, ResourceAmounts } from "@/core/types";
import { changeRepute, lifeOf } from "./life";
import { withLineage } from "./state";

/*
 * Cinq choses que l'on confond facilement : ce que la loi dit, ce que la cour soutient, ce que le peuple accepte, ce
 * que la personne vaut et ce que le trône lui-même garantit. Un héritier peut être fort sur l'une et faible ailleurs.
 */
export interface Standing5 {
  /** Droit légal à la couronne. */
  right: number;
  /** Légitimité que la dynastie transmet aujourd'hui. */
  legitimacy: number;
  /** Prestige personnel. */
  prestige: number;
  /** Appui des grandes maisons, pesé par leur influence. */
  support: number;
  /** Accueil du peuple. */
  acclaim: number;
}
export const MEASURES_OF_CLAIM = ["right", "legitimacy", "prestige", "support", "acclaim"] as const;

export function measuresOf(campaign: Campaign, person: Character): Standing5 {
  const { dynasty, families, economy, day } = campaign;
  const { standing, renown, birth, title } = lifeOf(campaign, person);
  const backers = new Set(backersOf(campaign, person.id).map(({ id }) => id));
  const houses = greatHouses(families);
  const total = houses.reduce((sum, { influence }) => sum + influence, 0) || 1;
  const support = houses.reduce((sum, house) => {
    const feeling = clamp(bondBetween(campaign, person.id, house.headId).value * 0.8 + (backers.has(house.id) ? 45 : 0) + house.stance * 0.25 + (dynasty.heirId === person.id ? 10 : 0), -40, 100);
    return sum + (feeling * house.influence) / total;
  }, 0);
  return {
    right: person.id === rulerOf(dynasty).id ? 100 : claimOf(dynasty, person, weekOf(day)), legitimacy: clamp(Math.round(reignOf(dynasty).legitimacy * (birth === "natural" ? 0.5 : birth === "legitimised" ? 0.8 : 1)), 0, 100),
    prestige: clamp(Math.round(15 + renown * 1.2 + (title ? 12 : 0) + standing * 0.2), 0, 100), support: clamp(Math.round(20 + support), 0, 100),
    acclaim: clamp(Math.round(standing * 0.7 + (person.attributes.charisma - 4) * 4 + (economy.satisfaction - 50) * 0.2), 0, 100),
  };
}

/** Ce que l'appui des maisons, l'accueil du peuple et la renommée changent au premier jour d'un règne, de -8 à 8. Le droit, lui, est déjà compté. */
export function backingOf(campaign: Campaign, id: CharacterId): number {
  const person = campaign.dynasty.characters[id];
  if (!person?.royal) return 0;
  const { support, acclaim, prestige } = measuresOf(campaign, person);
  return clamp(Math.round((support - 30) * 0.14 + (acclaim - 40) * 0.12 + (prestige - 30) * 0.08), -8, 8);
}

/* ---------- Agir sur la succession ---------- */

export const BRANCH_COST: ResourceAmounts = { influence: 14 };
export const PEACE_COST: ResourceAmounts = { influence: 10, gold: 90 };
export const BRANCH_REST = 2 * WEEKS_PER_SEASON;
export type BranchRefusal = { reason: "notRoyal" | "supportedLately" } | { reason: "resources"; missing: ResourceAmounts };
type Done = { ok: true; campaign: Campaign } | { ok: false; refusal: BranchRefusal };

function check(campaign: Campaign, key: string, cost: ResourceAmounts, ...ids: readonly CharacterId[]): BranchRefusal | null {
  if (ids.some((id) => { const person = campaign.dynasty.characters[id]; return !person?.royal || !isAlive(person) || id === rulerOf(campaign.dynasty).id; })) return { reason: "notRoyal" };
  if (weekOf(campaign.day) - (campaign.lineage.refusals[key] ?? -99) < BRANCH_REST) return { reason: "supportedLately" };
  const missing = missingFor(campaign.stocks, cost);
  return missing && { reason: "resources", missing };
}
export const checkBranch = (campaign: Campaign, id: CharacterId): BranchRefusal | null => check(campaign, `branch|${id}`, BRANCH_COST, id);
export const checkPeace = (campaign: Campaign, a: CharacterId, b: CharacterId): BranchRefusal | null => check(campaign, `peace|${bondKey(a, b)}`, PEACE_COST, a, b);
const mark = (campaign: Campaign, key: string) => withLineage(campaign, { refusals: { ...campaign.lineage.refusals, [key]: weekOf(campaign.day) } });

/** Montre publiquement que le trône soutient une branche. Les autres prétendants le voient aussi. */
export function supportBranch(campaign: Campaign, id: CharacterId): Done {
  const refusal = checkBranch(campaign, id);
  if (refusal) return { ok: false, refusal };
  let next = mark(spend(campaign, BRANCH_COST, "fortune"), `branch|${id}`);
  next = withDynasty(next, changeOpinion(next.dynasty, id, 12));
  next = changeRepute(next, id, 5, 5);
  const [closest] = greatHouses(next.families).toSorted((a, b) => bondBetween(next, id, b.headId).value - bondBetween(next, id, a.headId).value || a.id.localeCompare(b.id));
  if (closest) next = { ...rememberBond(next, id, closest.headId, "friendship", 8), families: changeStance(rememberBond(next, id, closest.headId, "friendship", 8).families, closest.id, 3) };
  for (const rival of successionOrder(next.dynasty).slice(0, 4)) if (rival.id !== id) next = withDynasty(next, changeOpinion(next.dynasty, rival.id, -6));
  return { ok: true, campaign: next };
}

/** Réunit deux branches autour d'une table. Une vieille rancune ne s'efface pas en un jour. */
export function reconcileBranches(campaign: Campaign, a: CharacterId, b: CharacterId): Done {
  const refusal = checkPeace(campaign, a, b);
  if (refusal) return { ok: false, refusal };
  const next = rememberBond(mark(spend(campaign, PEACE_COST, "fortune"), `peace|${bondKey(a, b)}`), a, b, "reconciled", 16);
  return { ok: true, campaign: withDynasty(next, changeStanding(next.dynasty, { legitimacy: 1 })) };
}
