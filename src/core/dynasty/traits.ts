import type { AttributeId, RealmBonus, TraitId } from "@/core/types";

export interface TraitDefinition {
  id: TraitId;
  /** Effet sur l'empire quand ce trait est celui du souverain. */
  realm?: Partial<RealmBonus>;
  /** Expérience et prestige gagnés, en pour cent. */
  experience?: number;
  prestige?: number;
  /** Loyauté naturelle envers le trône, quand ce trait est celui d'un membre de la cour. */
  loyalty?: number;
  /** Confiance que la cour et la famille accordent à un souverain de ce caractère. */
  warmth?: number;
  /** Penchant naturel, à la naissance d'un personnage. */
  leans?: Partial<Record<AttributeId, number>>;
  /** Caractères opposés : jamais réunis chez une même personne, et mal assortis entre deux. */
  against: readonly TraitId[];
}

/** Chaque trait donne et retire : aucun n'est seulement bon ou mauvais. */
export const TRAITS: readonly TraitDefinition[] = [
  { id: "ambitious", experience: 15, prestige: 20, realm: { satisfaction: -2 }, loyalty: -10, against: ["cautious", "patient"] },
  { id: "wise", experience: 15, prestige: -10, loyalty: 4, leans: { scholarship: 2 }, against: ["impulsive"] },
  { id: "ruthless", realm: { upkeep: -6, satisfaction: -3 }, loyalty: -8, warmth: -8, leans: { military: 1 }, against: ["generous", "just"] },
  { id: "generous", realm: { satisfaction: 4, revenue: -3 }, loyalty: 4, warmth: 8, leans: { charisma: 1 }, against: ["ruthless", "cruel"] },
  { id: "paranoid", realm: { upkeep: -3 }, loyalty: -6, warmth: -12, against: ["charismatic", "diplomatic"] },
  { id: "diplomatic", realm: { influence: 1 }, prestige: -10, loyalty: 3, warmth: 4, leans: { diplomacy: 2 }, against: ["authoritarian", "paranoid"] },
  { id: "authoritarian", realm: { revenue: 5, satisfaction: -4 }, warmth: -4, leans: { administration: 1 }, against: ["diplomatic", "generous"] },
  { id: "charismatic", realm: { satisfaction: 3, revenue: -2 }, warmth: 6, leans: { charisma: 2 }, against: ["paranoid"] },
  { id: "cautious", realm: { upkeep: -4 }, experience: -10, loyalty: 4, against: ["impulsive", "ambitious"] },
  { id: "innovative", realm: { craft: 6, influence: -1 }, leans: { scholarship: 1 }, against: ["traditionalist"] },
  { id: "traditionalist", realm: { influence: 1, craft: -4 }, loyalty: 6, against: ["innovative"] },
  { id: "cruel", realm: { revenue: 4, satisfaction: -5 }, loyalty: -10, warmth: -12, against: ["generous", "just"] },
  { id: "just", realm: { satisfaction: 3, revenue: -2 }, loyalty: 6, warmth: 4, against: ["cruel", "ruthless"] },
  { id: "impulsive", realm: { building: -5, upkeep: 5 }, loyalty: -4, leans: { military: 1, administration: -1 }, against: ["patient", "cautious", "wise"] },
  { id: "patient", realm: { food: 4 }, experience: -5, loyalty: 4, against: ["impulsive", "ambitious"] },
  { id: "religious", realm: { influence: 1, revenue: -3 }, loyalty: 3, against: ["pragmatic"] },
  { id: "pragmatic", realm: { revenue: 3 }, prestige: -15, loyalty: -2, leans: { administration: 1 }, against: ["religious", "extravagant"] },
  { id: "extravagant", realm: { upkeep: 6 }, prestige: 25, leans: { charisma: 1 }, against: ["pragmatic"] },
  { id: "loyal", realm: { satisfaction: 1 }, loyalty: 14, warmth: 6, experience: -5, against: ["manipulative"] },
  { id: "jealous", prestige: 10, loyalty: -8, warmth: -6, against: ["generous"] },
  { id: "compassionate", realm: { satisfaction: 4, revenue: -2 }, loyalty: 4, warmth: 6, leans: { charisma: 1 }, against: ["ruthless", "cruel", "vengeful"] },
  { id: "intelligent", experience: 10, warmth: -2, leans: { scholarship: 1, administration: 1 }, against: [] },
  { id: "curious", realm: { craft: 3, revenue: -1 }, experience: 5, leans: { scholarship: 1 }, against: ["cautious"] },
  { id: "manipulative", realm: { influence: 2, satisfaction: -2 }, loyalty: -12, warmth: -4, leans: { diplomacy: 1 }, against: ["honourable", "loyal"] },
  { id: "honourable", realm: { satisfaction: 2, influence: -1 }, prestige: 10, loyalty: 8, warmth: 4, against: ["manipulative"] },
  { id: "vengeful", realm: { upkeep: -3 }, loyalty: -4, warmth: -6, leans: { military: 1 }, against: ["compassionate"] },
];

export const TRAIT_IDS: readonly TraitId[] = TRAITS.map(({ id }) => id);
const byId = new Map(TRAITS.map((trait) => [trait.id, trait]));
export const traitDefinition = (id: TraitId): TraitDefinition => byId.get(id)!;

export const areOpposed = (a: TraitId, b: TraitId): boolean => traitDefinition(a).against.includes(b) || traitDefinition(b).against.includes(a);
export const fits = (traits: readonly TraitId[], candidate: TraitId): boolean =>
  !traits.includes(candidate) && !traits.some((trait) => areOpposed(trait, candidate));

/** Entente naturelle entre deux caractères : semblables, ils se comprennent ; opposés, ils se heurtent. */
export const affinity = (a: readonly TraitId[], b: readonly TraitId[]): number =>
  a.reduce((sum, trait) => sum + b.reduce((part, other) => part + (trait === other ? 10 : areOpposed(trait, other) ? -12 : 0), 0), 0);

/** Somme d'une valeur portée par les traits. */
export const sumTraits = (traits: readonly TraitId[], valueOf: (trait: TraitDefinition) => number | undefined): number =>
  traits.reduce((sum, id) => sum + (valueOf(traitDefinition(id)) ?? 0), 0);
