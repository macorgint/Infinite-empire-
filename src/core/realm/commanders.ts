import { changeOpinion, loyaltyOf } from "@/core/dynasty/relationships";
import { editCharacter } from "@/core/dynasty/edit";
import type { BattleApproach, Campaign, Career, Character, CharacterId, KingdomId, Land, MilitaryTrait } from "@/core/types";
import { randomFor } from "@/core/world/seed";
import { editKingdom, report, withRealm } from "./edit";
import { armiesOf, clamp, kingdomOf, menIn, sum, thisWeek } from "./query";

/* ---------- Une carrière ---------- */

export interface MilitaryTraitRule {
  /** Avantage permanent au combat, en pour cent. */
  power: number;
  /** Ajouts selon l'approche choisie. */
  approach?: Readonly<Partial<Record<BattleApproach, number>>>;
  attack?: number;
  defence?: number;
  desert?: number;
  /** Pertes de sa propre armée, en pour cent. */
  losses: number;
  /** Vivres consommés sur la route, en points de ravitaillement par semaine. */
  supply: number;
  /** Travaux de siège, en pour cent. */
  siege: number;
  /** Moral gagné après une victoire, ou gardé après un revers. */
  morale: number;
  /** Part de hasard ajoutée, en points : un chef sans métier surprend, surtout les siens. */
  chance: number;
  speed: number;
}
const rule = (patch: Partial<MilitaryTraitRule>): MilitaryTraitRule => ({ power: 0, losses: 0, supply: 0, siege: 0, morale: 0, chance: 0, speed: 0, ...patch });

/** Chaque talent a son prix : aucun n'est bon partout. */
export const MILITARY_TRAITS: Readonly<Record<MilitaryTrait, MilitaryTraitRule>> = {
  brilliantStrategist: rule({ power: 7, approach: { flank: 6, balanced: 4 }, supply: -1 }),
  defensiveExpert: rule({ defence: 10, attack: -5, approach: { defensive: 6 }, losses: -6 }),
  aggressiveCommander: rule({ attack: 10, defence: -4, approach: { assault: 7 }, losses: 18 }),
  desertSpecialist: rule({ desert: 12, power: -1, supply: 2 }),
  siegeEngineer: rule({ siege: 35, power: -2 }),
  logisticsExpert: rule({ supply: 5, power: -2 }),
  cautiousCommander: rule({ losses: -18, attack: -6, approach: { withdraw: 8, defensive: 3 }, speed: -8 }),
  inspirationalLeader: rule({ morale: 8, power: 2, siege: -10 }),
  ruthlessTactician: rule({ power: 6, morale: -5, losses: 6 }),
  inexperienced: rule({ power: -6, chance: 8, morale: -2 }),
};
export const MILITARY_TRAIT_IDS = Object.keys(MILITARY_TRAITS) as MilitaryTrait[];

/** Campagnes après lesquelles un débutant ne l'est plus. */
const SEASONED = 18;

const careers = new WeakMap<Character, Career>();
/**
 * Carrière d'une personne. Celle qui n'a jamais servi en reçoit une qui découle de son talent et de
 * son caractère, toujours la même : la lire ne change rien à la sauvegarde.
 */
export function careerOf(person: Character): Career {
  if (person.career) return person.career;
  const known = careers.get(person);
  if (known) return known;
  const { attributes: { military, administration, charisma, scholarship }, traits } = person;
  const has = (...ids: readonly Character["traits"][number][]) => ids.some((id) => traits.includes(id));
  const random = randomFor(`${person.id}-${person.name}`, "career");
  const leanings: [MilitaryTrait, number][] = [
    ["brilliantStrategist", military * 0.5 + scholarship * 0.3 + (has("intelligent", "innovative") ? 3 : 0) - 3],
    ["defensiveExpert", (has("patient", "wise", "paranoid") ? 5 : 1)], ["aggressiveCommander", (has("impulsive", "vengeful", "ambitious") ? 5.5 : 0.5)],
    ["desertSpecialist", person.origin === "frontierPost" || person.origin === "caravanHouse" ? 5 : 1.5], ["siegeEngineer", scholarship * 0.4 + (person.origin === "masonGuild" ? 4 : 0)],
    ["logisticsExpert", administration * 0.55], ["cautiousCommander", has("cautious", "pragmatic") ? 5.5 : 0.5], ["inspirationalLeader", charisma * 0.5 + (has("charismatic", "honourable", "compassionate") ? 2 : 0)],
    ["ruthlessTactician", has("ruthless", "cruel", "manipulative") ? 6 : 0],
  ];
  const ranked = leanings.map(([id, weight]) => ({ id, weight: weight + random.next() * 2.5 })).sort((a, b) => b.weight - a.weight);
  const isGreen = military <= 4;
  const main = ranked[0]!.id;
  const career: Career = { traits: isGreen ? ["inexperienced", main] : military >= 8 ? [main, ranked[1]!.id] : [main], experience: Math.max(0, (military - 3) * 5), renown: Math.max(0, (military - 6) * 6), battles: 0, won: 0 };
  careers.set(person, career);
  return career;
}

export interface CommandContext {
  role: "attacker" | "defender";
  land: Land;
  approach: BattleApproach;
}
const DESERTS: readonly Land["terrain"][] = ["dunes", "goldenSand", "rockyDesert"];

/** Avantage d'un chef, en pour cent : son métier d'abord, son autorité ensuite, ses talents et son caractère. */
export function commandBonus(person: Character | null, context?: CommandContext): number {
  if (!person) return -8;
  const { attributes: { military, charisma }, traits } = person;
  const { traits: talents, experience } = careerOf(person);
  const nature = sum(traits.map((trait) => ({ ruthless: 4, impulsive: -3, cautious: 2, wise: 3, charismatic: 3, patient: 2, paranoid: -2 } as Record<string, number>)[trait] ?? 0));
  const craft = sum(talents.map((id) => {
    const { power, approach, attack = 0, defence = 0, desert = 0 } = MILITARY_TRAITS[id];
    return power + (context ? (approach?.[context.approach] ?? 0) + (context.role === "attacker" ? attack : defence) + (DESERTS.includes(context.land.terrain) ? desert : 0) : 0);
  }));
  return Math.round((military - 4) * 4 + (charisma - 5) + nature + craft + experience * 0.08);
}

export const traitSum = (person: Character | null, key: "losses" | "supply" | "siege" | "morale" | "chance" | "speed"): number =>
  person ? sum(careerOf(person).traits.map((id) => MILITARY_TRAITS[id][key])) : 0;

/* ---------- Ce que la guerre fait d'un chef ---------- */

export type Fame = "unknown" | "known" | "famous" | "legend";
export const fameOf = (person: Character): Fame => { const { renown } = careerOf(person); return renown >= 75 ? "legend" : renown >= 45 ? "famous" : renown >= 18 ? "known" : "unknown"; };

/** Une bataille laisse de l'expérience, un nom et, parfois, un talent nouveau. */
export function season(person: Character, isWon: boolean, scale: number, isAttacker: boolean): { person: Character; isFamed: boolean } {
  const before = careerOf(person);
  const experience = Math.min(100, Math.round((before.experience + 4 + scale * 5) * 10) / 10);
  const renown = clamp(Math.round((before.renown + (isWon ? 4 + scale * 8 : -3)) * 10) / 10, 0, 100);
  let { traits } = before;
  if (experience >= SEASONED && traits.includes("inexperienced")) traits = traits.filter((id) => id !== "inexperienced");
  const battles = before.battles + 1;
  const won = before.won + Number(isWon);
  // Trois victoires de même nature forment un spécialiste.
  if (traits.length < 3 && isWon && won === 3) { const learned: MilitaryTrait = isAttacker ? "aggressiveCommander" : "defensiveExpert"; if (!traits.includes(learned)) traits = [...traits, learned]; }
  if (traits.length < 3 && isWon && won === 7 && !traits.includes("inspirationalLeader")) traits = [...traits, "inspirationalLeader"];
  const talent = battles % 6 === 0 && person.attributes.military < 10 ? { ...person.attributes, military: person.attributes.military + 1 } : person.attributes;
  const next = { ...person, attributes: talent, career: { traits, experience, renown, battles, won } };
  return { person: next, isFamed: before.renown < 45 && renown >= 45 };
}

/** Inscrit une bataille dans la carrière d'un chef, à la cour de Memphis comme à l'étranger. */
export function seasonCommander(campaign: Campaign, kingdomId: KingdomId, id: CharacterId, isWon: boolean, scale: number, isAttacker: boolean): { campaign: Campaign; isFamed: boolean } {
  const { realm, dynasty } = campaign;
  if (kingdomId !== realm.playerId) {
    const { officers } = kingdomOf(realm, kingdomId);
    if (!officers.some((officer) => officer.id === id)) return { campaign, isFamed: false };
    return { campaign: withRealm(campaign, editKingdom(realm, kingdomId, { officers: officers.map((officer) => (officer.id === id ? season(officer, isWon, scale, isAttacker).person : officer)) })), isFamed: false };
  }
  const person = dynasty.characters[id];
  if (!person) return { campaign, isFamed: false };
  const { person: grown, isFamed } = season(person, isWon, scale, isAttacker);
  let next: Campaign = { ...campaign, dynasty: changeOpinion(editCharacter(dynasty, id, { attributes: grown.attributes, career: grown.career }), id, isWon ? 2 : -1) };
  if (isFamed) {
    // Un héros pèse à la cour : l'armée parle plus fort derrière lui.
    const { army } = next.realm.factions;
    next = withRealm(next, report({ ...next.realm, factions: { ...next.realm.factions, army: { ...army, influence: Math.min(100, army.influence + 5) } } }, thisWeek(next), "commanderFamed", "military", { weight: 2, tone: "good", detail: person.name }));
  }
  return { campaign: next, isFamed };
}

export type Danger = "none" | "watch" | "serious";
export interface DangerReading {
  level: Danger;
  /** Ce qui rend ce chef puissant, et ce qui le retient ou non. */
  reasons: readonly ("renown" | "disloyal" | "troops" | "ambitious" | "weakThrone")[];
}
/** Un chef n'est dangereux que s'il a un nom, des hommes et des griefs. Rien ne se décide au hasard. */
export function dangerOf(campaign: Campaign, person: Character): DangerReading {
  const { dynasty, realm } = campaign;
  const own = armiesOf(realm, realm.playerId);
  const led = sum(own.filter(({ commanderId }) => commanderId === person.id).map(({ troops }) => menIn(troops)));
  const all = Math.max(1, sum(own.map(({ troops }) => menIn(troops))));
  const loyalty = loyaltyOf(dynasty, person);
  const reasons = [
    ...(careerOf(person).renown >= 45 ? ["renown" as const] : []), ...(loyalty < 38 ? ["disloyal" as const] : []), ...(led / all >= 0.45 && led >= 600 ? ["troops" as const] : []),
    ...(person.traits.includes("ambitious") || person.traits.includes("manipulative") ? ["ambitious" as const] : []), ...((dynasty.reigns.at(-1)?.legitimacy ?? 50) < 40 ? ["weakThrone" as const] : []),
  ];
  const isPowerful = reasons.includes("renown") || reasons.includes("troops");
  return { level: isPowerful && reasons.includes("disloyal") ? (reasons.length >= 4 ? "serious" : "watch") : "none", reasons };
}
