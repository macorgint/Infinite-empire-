import type { Campaign, CharacterId, Dynasty, DynastyObjectiveId, ResourceAmounts } from "@/core/types";
import { weekOf } from "@/core/calendar";
import { receive } from "@/core/economy/inventory";
import { ambitionProgress } from "./ambitions";
import { ATTRIBUTES } from "./attributes";
import { editReign, record, withDynasty } from "./edit";
import { gainExperience, gainPrestige } from "./progression";
import { COURT_ROLES, characterOf, childrenOf, everyone, reignOf, rulerOf } from "./query";
import { housePrestige } from "./standing";
import { heirOf, resolveSuccession } from "./succession";
import { isAdult, seasonsBetween } from "./time";

export type DynastyTier = "now" | "reign" | "dynasty" | "generations";

export interface DynastyObjective {
  id: DynastyObjectiveId;
  tier: DynastyTier;
  /** Un objectif de règne revient avec chaque souverain ; les autres ne se gagnent qu'une fois. */
  each: "reign" | "dynasty";
  target: number;
  reward: { experience?: number; prestige?: number; gain?: ResourceAmounts };
  measure: (campaign: Campaign) => number;
}

/** Génération d'une personne : 0 pour le fondateur, 1 pour ses enfants… */
function generationOf(dynasty: Dynasty, id: string): number {
  const founder = dynasty.reigns[0]!.rulerId;
  let depth = 0;
  let current: string | undefined = id;
  while (current && current !== founder) {
    current = characterOf(dynasty, current).parents.find((parent) => dynasty.characters[parent]?.royal);
    depth++;
  }
  return current ? depth : 0;
}

const ownChildren = ({ dynasty }: Campaign) => childrenOf(dynasty, rulerOf(dynasty).id);
const ofReign = ({ dynasty }: Campaign, kind: string, detail?: (value: string) => boolean) =>
  dynasty.chronicle.filter((entry) => entry.reignId === reignOf(dynasty).id && entry.kind === kind && (!detail || detail(entry.detail ?? ""))).length;

export const DYNASTY_OBJECTIVES: readonly DynastyObjective[] = [
  { id: "growIntoTheCrown", tier: "now", each: "reign", target: 2, reward: { prestige: 4 }, measure: ({ dynasty }) => reignOf(dynasty).level },
  { id: "fillTheCourt", tier: "now", each: "reign", target: 4, reward: { experience: 30, gain: { influence: 15 } }, measure: ({ dynasty }) => COURT_ROLES.filter((role) => dynasty.court[role]).length },
  { id: "firstJudgements", tier: "now", each: "reign", target: 5, reward: { experience: 25, prestige: 4 }, measure: (campaign) => ofReign(campaign, "decision") },
  { id: "royalWedding", tier: "now", each: "reign", target: 1, reward: { experience: 25, prestige: 5 }, measure: ({ dynasty }) => (rulerOf(dynasty).spouse ? 1 : 0) },
  { id: "nameSuccessor", tier: "now", each: "reign", target: 1, reward: { experience: 20 }, measure: ({ dynasty }) => (dynasty.heirId ? 1 : 0) },

  { id: "birthOfAnHeir", tier: "reign", each: "reign", target: 1, reward: { experience: 40, prestige: 6 }, measure: (campaign) => ownChildren(campaign).length },
  { id: "greatVizier", tier: "reign", each: "reign", target: 7, reward: { experience: 35, gain: { influence: 20 } }, measure: ({ dynasty }) => (dynasty.court.vizier ? characterOf(dynasty, dynasty.court.vizier).attributes.administration : 0) },
  { id: "belovedRuler", tier: "reign", each: "reign", target: 70, reward: { experience: 40, prestige: 8 }, measure: ({ dynasty }) => reignOf(dynasty).reputation },
  { id: "lawfulThrone", tier: "reign", each: "reign", target: 75, reward: { experience: 40, prestige: 8 }, measure: ({ dynasty }) => reignOf(dynasty).legitimacy },
  { id: "royalMonument", tier: "reign", each: "reign", target: 1, reward: { experience: 40, gain: { influence: 25 } }, measure: (campaign) => ofReign(campaign, "decision", (detail) => detail.startsWith("monumentDone/")) },

  { id: "readyHeir", tier: "dynasty", each: "reign", target: 7, reward: { prestige: 15, gain: { influence: 20 } }, measure: ({ dynasty, day }) => {
    const heir = heirOf(dynasty);
    return heir && isAdult(heir, weekOf(day)) ? Math.max(...ATTRIBUTES.map((id) => heir.attributes[id])) : 0;
  } },
  { id: "strongHouse", tier: "dynasty", each: "dynasty", target: 6, reward: { prestige: 12, gain: { gold: 300 } }, measure: ({ dynasty }) => everyone(dynasty).filter(({ royal, deathWeek }) => royal && deathWeek === null).length },
  { id: "famousHouse", tier: "dynasty", each: "dynasty", target: 250, reward: { gain: { influence: 60, crystals: 10 } }, measure: ({ dynasty }) => Math.round(housePrestige(dynasty)) },

  { id: "thirdGeneration", tier: "generations", each: "dynasty", target: 2, reward: { prestige: 20 }, measure: ({ dynasty }) => Math.max(0, ...everyone(dynasty).filter(({ royal }) => royal).map(({ id }) => generationOf(dynasty, id))) },
  { id: "fiveRulers", tier: "generations", each: "dynasty", target: 5, reward: { prestige: 40, gain: { influence: 80 } }, measure: ({ dynasty }) => dynasty.reigns.length },
  { id: "hundredSeasons", tier: "generations", each: "dynasty", target: 100, reward: { prestige: 50, gain: { crystals: 25 } }, measure: ({ dynasty, day }) => seasonsBetween(dynasty.reigns[0]!.startWeek, weekOf(day)) },
];

const TIERS: readonly DynastyTier[] = ["now", "reign", "dynasty", "generations"];
const keyOf = ({ id, each }: DynastyObjective, dynasty: Dynasty) => (each === "reign" ? `${id}@${reignOf(dynasty).id}` : id);
export const isReached = (dynasty: Dynasty, objective: DynastyObjective): boolean => dynasty.completed.includes(keyOf(objective, dynasty));

/** Un objectif par horizon, le premier qui reste à atteindre. */
export const activeDynastyObjectives = ({ dynasty }: Campaign): readonly DynastyObjective[] =>
  TIERS.flatMap((tier) => DYNASTY_OBJECTIVES.find((objective) => objective.tier === tier && !isReached(dynasty, objective)) ?? []);

/**
 * Couronne la personne choisie. Ce que le nouveau règne trouve déjà fait (une cour complète,
 * des enfants) compte comme atteint, sans récompense : seuls ses propres actes en donnent.
 */
export function crown(campaign: Campaign, characterId: CharacterId): Campaign {
  const next = resolveSuccession(campaign, characterId);
  if (next === campaign) return campaign;
  const inherited = DYNASTY_OBJECTIVES.filter((objective) => objective.each === "reign" && objective.measure(next) >= objective.target);
  const { dynasty } = next;
  return withDynasty(next, { ...dynasty, completed: [...dynasty.completed, ...inherited.map((objective) => keyOf(objective, dynasty))] });
}

export const PRESTIGE_OF_AMBITION = 20;

/** Remet les récompenses gagnées, une seule fois chacune. L'histoire du règne les garde. */
export function claimDynastyObjectives(campaign: Campaign): Campaign {
  const week = weekOf(campaign.day);
  if (campaign.dynasty.succession) return campaign;
  let next = campaign;
  for (const objective of activeDynastyObjectives(campaign)) {
    if (objective.measure(next) < objective.target) continue;
    const { experience = 0, prestige = 0, gain = {} } = objective.reward;
    let { dynasty } = next;
    dynasty = { ...dynasty, completed: [...dynasty.completed, keyOf(objective, dynasty)] };
    dynasty = record(gainPrestige(gainExperience(dynasty, experience, week), prestige), week, "dynastyGoal", 1, [], objective.id);
    next = withDynasty(receive(next, gain, "fortune"), dynasty);
  }
  const reign = reignOf(next.dynasty);
  if (!reign.ambition.done && ambitionProgress(next, reign) >= reign.ambition.target) {
    let dynasty = editReign(next.dynasty, { ambition: { ...reign.ambition, done: true } });
    dynasty = record(gainPrestige(gainExperience(dynasty, 80, week), PRESTIGE_OF_AMBITION), week, "ambition", 3, [reign.rulerId], reign.ambition.id);
    next = withDynasty(next, dynasty);
  }
  return next;
}
