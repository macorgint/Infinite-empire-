import { WEEKS_PER_SEASON, weekOf } from "@/core/calendar";
import { affinity } from "@/core/dynasty/traits";
import { characterOf, isAlive, reignOf } from "@/core/dynasty/query";
import { changeOpinion } from "@/core/dynasty/relationships";
import type { BondKind, BondMemory, BondReason, Campaign, Character, CharacterId, Families, Kin } from "@/core/types";
import { houseOfPerson } from "./houses";
import { kinBetween } from "./kin";

const KIN_WARMTH: Readonly<Record<Kin, number>> = {
  spouse: 22, formerSpouse: -4, parent: 28, adoptiveParent: 20, child: 28, adoptiveChild: 20, sibling: 14, halfSibling: 6, grandparent: 16, grandchild: 16, auntUncle: 7, nieceNephew: 7, cousin: 5, sameHouse: 6,
};
/** Un souvenir s'efface en trois années de jeu ; un esprit vengeur garde ses griefs deux fois plus longtemps. */
const FADE = 12 * WEEKS_PER_SEASON;
const MEMORIES_KEPT = 6;

export const bondKey = (a: CharacterId, b: CharacterId): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

export interface BondFactor {
  id: "kin" | "affinity" | "temper" | BondReason;
  points: number;
}
export interface BondView {
  value: number;
  kind: BondKind;
  kin: Kin | null;
  factors: readonly BondFactor[];
}

const weightOf = ({ points, week }: BondMemory, now: number, isVengeful: boolean) => {
  const life = points < 0 && isVengeful ? FADE * 2 : FADE;
  return points * Math.max(0, 1 - (now - week) / life);
};

/** Nomme un lien d'après sa force, sa nature et le caractère de chacun. */
function kindOf(value: number, kin: Kin | null, a: Character, b: Character, memories: readonly BondMemory[]): BondKind {
  const has = (trait: Character["traits"][number]) => a.traits.includes(trait) || b.traits.includes(trait);
  const isClose = kin === "spouse" || kin === "parent" || kin === "child" || kin === "adoptiveChild" || kin === "adoptiveParent";
  if (value >= 45) return isClose || memories.some(({ reason }) => reason === "romance") ? "loving" : "affectionate";
  if (value >= 26) return kin && kin !== "sameHouse" ? "affectionate" : "respectful";
  if (value >= 10) return "friendly";
  if (value > -12) return "distant";
  if (value <= -55) return "hostile";
  if (memories.some(({ reason }) => reason === "rivalry" || reason === "passedOver" || reason === "succession")) return "rivalrous";
  if (has("jealous") && kin !== null) return "jealous";
  if (has("paranoid") || has("manipulative")) return "suspicious";
  return "resentful";
}

/** Le lien entre deux personnes : la parenté, les caractères et ce qu'elles ont vécu. Rien n'est tiré au hasard. */
export function bondBetween(campaign: Pick<Campaign, "dynasty" | "families" | "day">, a: CharacterId, b: CharacterId): BondView {
  const { dynasty, families, day } = campaign;
  const [first, second] = [characterOf(dynasty, a), characterOf(dynasty, b)];
  const week = weekOf(day);
  const own = houseOfPerson(campaign, a);
  const kin = kinBetween(dynasty, families.unions, first, second) ?? (own && own.id === houseOfPerson(campaign, b)?.id ? "sameHouse" : null);
  const memories = families.bonds[bondKey(a, b)] ?? [];
  const isVengeful = first.traits.includes("vengeful") || second.traits.includes("vengeful");
  const count = (trait: Character["traits"][number]) => Number(first.traits.includes(trait)) + Number(second.traits.includes(trait));
  const temper = count("loyal") * 5 + count("compassionate") * 5 + count("honourable") * 3 - count("jealous") * (kin ? 9 : 3) - count("manipulative") * 5;
  const factors: BondFactor[] = [
    { id: "kin" as const, points: kin ? KIN_WARMTH[kin] : 0 },
    { id: "affinity" as const, points: Math.max(-24, Math.min(24, affinity(first.traits, second.traits))) },
    { id: "temper" as const, points: temper },
    ...memories.map((memory) => ({ id: memory.reason, points: Math.round(weightOf(memory, week, isVengeful)) })),
  ].filter(({ points }) => points !== 0);
  const value = Math.max(-100, Math.min(100, factors.reduce((sum, { points }) => sum + points, 0)));
  return { value, kind: kindOf(value, kin, first, second, memories), kin, factors };
}

/** Grave un moment entre deux personnes. Envers le souverain, c'est son avis qui change : la dynastie le tient déjà. */
export function rememberBond(campaign: Campaign, a: CharacterId, b: CharacterId, reason: BondReason, points: number): Campaign {
  const { dynasty, families, day } = campaign;
  if (a === b || !dynasty.characters[a] || !dynasty.characters[b] || points === 0) return campaign;
  const { rulerId } = reignOf(dynasty);
  if (a === rulerId || b === rulerId) return { ...campaign, dynasty: changeOpinion(dynasty, a === rulerId ? b : a, points) };
  const key = bondKey(a, b);
  const memories = [...(families.bonds[key] ?? []), { reason, points, week: weekOf(day) }].slice(-MEMORIES_KEPT);
  return { ...campaign, families: { ...families, bonds: { ...families.bonds, [key]: memories } } };
}

/** Oublie les souvenirs effacés et ceux des disparus : la sauvegarde reste légère. */
export function pruneBonds(families: Families, { characters }: Campaign["dynasty"], week: number): Families {
  const entries = Object.entries(families.bonds).flatMap(([key, memories]) => {
    const [a, b] = key.split("|") as [string, string];
    if (!characters[a] || !characters[b] || !isAlive(characters[a]!) || !isAlive(characters[b]!)) return [];
    const kept = memories.filter(({ week: since, points }) => week - since < (points < 0 ? FADE * 2 : FADE));
    return kept.length > 0 ? [[key, kept] as const] : [];
  });
  return { ...families, bonds: Object.fromEntries(entries) };
}

/** Personnes avec qui quelqu'un a un lien marquant, du plus fort au plus faible. */
export function strongestBonds(campaign: Campaign, id: CharacterId, among: readonly Character[]): readonly { person: Character; bond: BondView }[] {
  const { rulerId } = reignOf(campaign.dynasty);
  return among.filter((person) => person.id !== id && person.id !== rulerId && isAlive(person)).map((person) => ({ person, bond: bondBetween(campaign, id, person.id) }))
    .filter(({ bond }) => bond.kin !== null || bond.factors.length > 1).toSorted((a, b) => Math.abs(b.bond.value) - Math.abs(a.bond.value));
}
