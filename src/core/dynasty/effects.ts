import { rulesOf } from "@/core/difficulty";
import type { Attributes, BuildingScope, Campaign, Character, CourtRole, Dynasty, RealmBonus, ResourceAmounts, ResourceId, TraitId } from "@/core/types";
import { abilityDefinition } from "./abilities";
import { clamp } from "./attributes";
import { COURT_ROLES, characterOf, governorOf, reignOf } from "./query";
import { loyaltyOf } from "./relationships";
import { traitDefinition } from "./traits";

export const NO_BONUS: RealmBonus = { revenue: 0, food: 0, craft: 0, upkeep: 0, building: 0, monuments: 0, influence: 0, satisfaction: 0 };
const BONUS_IDS = Object.keys(NO_BONUS) as (keyof RealmBonus)[];

/** Une dynastie brillante aide l'économie ; elle ne la remplace jamais. */
const LIMITS: Readonly<Record<keyof RealmBonus, readonly [number, number]>> = {
  revenue: [-15, 20], food: [-10, 16], craft: [-12, 20], upkeep: [-25, 15], building: [-15, 10], monuments: [-15, 0], influence: [-2, 5], satisfaction: [-12, 14],
};

const add = (parts: readonly Partial<RealmBonus>[]): RealmBonus =>
  Object.fromEntries(BONUS_IDS.map((id) => [id, parts.reduce((sum, part) => sum + (part[id] ?? 0), 0)])) as unknown as RealmBonus;
const limited = (bonus: RealmBonus): RealmBonus =>
  Object.fromEntries(BONUS_IDS.map((id) => [id, clamp(Math.round(bonus[id] * 10) / 10, ...LIMITS[id])])) as unknown as RealmBonus;

/** Un attribut moyen (5) ne change rien ; chaque point au-dessus ou en dessous compte. */
export const attributeBonus = ({ administration, diplomacy, scholarship, charisma }: Attributes): Partial<RealmBonus> => ({
  revenue: (administration - 5) * 1.5,
  upkeep: (5 - administration) * 1,
  influence: diplomacy >= 10 ? 2 : diplomacy >= 7 ? 1 : diplomacy <= 2 ? -1 : 0,
  craft: (scholarship - 5) * 1.5,
  satisfaction: charisma - 5,
});

export const traitBonus = (traits: readonly TraitId[]): RealmBonus => add(traits.map((id) => traitDefinition(id).realm ?? {}));

/** Effets du souverain, ou de son régent : attributs, caractère et talents. */
export function rulerBonus(dynasty: Dynasty): RealmBonus {
  const { attributes, traits } = governorOf(dynasty);
  return limited(add([attributeBonus(attributes), traitBonus(traits), ...reignOf(dynasty).abilities.map((id) => abilityDefinition(id).realm ?? {})]));
}

/** Attribut qui compte pour chaque charge. */
export const ROLE_ATTRIBUTE = {
  vizier: "administration", priest: "charisma", treasurer: "administration", architect: "scholarship", commander: "military", scholar: "scholarship",
} as const satisfies Record<CourtRole, keyof Attributes>;

const ROLE_EFFECT: Readonly<Record<CourtRole, (skill: number) => Partial<RealmBonus>>> = {
  vizier: (skill) => ({ revenue: skill * 0.7 }),
  priest: (skill) => ({ satisfaction: skill * 0.4 }),
  treasurer: (skill) => ({ upkeep: skill * -1.1 }),
  architect: (skill) => ({ building: skill * -1 }),
  // Le commandant agit dans les armées : il peut en mener une, et les soldats comptent sur sa présence à la cour.
  commander: () => ({}),
  scholar: (skill) => ({ craft: skill * 0.8 }),
};

/** Un ministre fidèle donne tout son talent ; un ministre hostile n'en donne presque rien. */
export const devotionOf = (loyalty: number): number => clamp(0.2 + loyalty / 75, 0.2, 1);

export function roleBonus(dynasty: Dynasty, role: CourtRole, holder: Character): Partial<RealmBonus> {
  const effect = ROLE_EFFECT[role](holder.attributes[ROLE_ATTRIBUTE[role]] * devotionOf(loyaltyOf(dynasty, holder)));
  return Object.fromEntries(Object.entries(effect).map(([id, value]) => [id, Math.round(value * 10) / 10]));
}

export const courtBonus = (dynasty: Dynasty): RealmBonus =>
  limited(add(COURT_ROLES.map((role) => (dynasty.court[role] ? roleBonus(dynasty, role, characterOf(dynasty, dynasty.court[role])) : {}))));

/** Traitement de chaque membre de la cour, en monnaie et par semaine. */
export const SALARY = 3;
export const salariesOf = ({ court }: Dynasty): number => COURT_ROLES.filter((role) => court[role] !== null).length * SALARY;

/** Effet de la légitimité : un trône contesté inquiète la ville et pèse moins à la cour. */
export const legitimacyMood = ({ legitimacy }: { legitimacy: number }): number =>
  legitimacy < 40 ? Math.round((legitimacy - 40) / 5) : legitimacy >= 80 ? 2 : 0;
export const legitimacyInfluence = ({ legitimacy }: { legitimacy: number }): number => (legitimacy < 30 ? -1 : legitimacy >= 70 ? 1 : 0);
/** Effet de la réputation : l'affection ou la crainte des habitants. */
export const reputationMood = ({ reputation }: { reputation: number }): number => Math.round((reputation - 50) / 10);

/** Prix d'un chantier une fois comptés l'architecte, le souverain, ses talents et les techniques de l'empire. */
export function buildingCost({ dynasty, capital, difficulty }: Pick<Campaign, "dynasty" | "capital"> & Partial<Pick<Campaign, "difficulty">>, cost: ResourceAmounts, scope: BuildingScope): ResourceAmounts {
  const ruler = rulerBonus(dynasty);
  const court = courtBonus(dynasty);
  const special = scope === "royal" || scope === "infrastructure" ? ruler.monuments + court.monuments : 0;
  const percent = clamp(ruler.building + court.building + special, -25, 15) - (capital.boons.buildingCost ?? 0) + rulesOf({ difficulty }).construction.cost;
  if (percent === 0) return cost;
  return Object.fromEntries((Object.entries(cost) as [ResourceId, number][]).map(([id, amount]) => [id, Math.max(1, Math.round(amount * (1 + percent / 100)))]));
}
