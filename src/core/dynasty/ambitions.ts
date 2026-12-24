import { CAPITAL_STAGES, buildingDefinition } from "@/core/capital";
import type { AmbitionId, Campaign, Character, Reign, TraitId } from "@/core/types";
import { childrenOf } from "./query";

interface AmbitionRule {
  id: AmbitionId;
  /** Caractères qui portent à ce rêve. */
  suits: readonly TraitId[];
  target: (campaign: Pick<Campaign, "capital">) => number;
  measure: (campaign: Campaign, reign: Reign) => number;
}

const roundTo = (value: number, step: number) => Math.round(value / step) * step;

export const AMBITIONS: readonly AmbitionRule[] = [
  { id: "raiseTheCity", suits: ["ambitious", "innovative", "impulsive"], target: () => 20, measure: (_, { deeds }) => deeds.building },
  { id: "fillTheVaults", suits: ["pragmatic", "cautious", "authoritarian"], target: ({ capital }) => 1_000 + capital.level * 900, measure: ({ stocks }) => stocks.gold },
  { id: "gatherThePeople", suits: ["generous", "charismatic", "patient"], target: ({ capital }) => roundTo(capital.population * 1.4 + 500, 500), measure: ({ capital }) => capital.population },
  { id: "secureTheLine", suits: ["traditionalist", "paranoid"], target: () => 2, measure: ({ dynasty }, { rulerId }) => childrenOf(dynasty, rulerId).length },
  { id: "earnTheCrown", suits: ["just", "religious", "diplomatic"], target: () => 80, measure: (_, { legitimacy }) => legitimacy },
  { id: "beRemembered", suits: ["extravagant", "ambitious", "ruthless", "cruel"], target: () => 90, measure: (_, { prestige }) => prestige },
  { id: "masterTheRole", suits: ["wise", "innovative"], target: () => 5, measure: (_, { level }) => level },
];

const byId = new Map(AMBITIONS.map((ambition) => [ambition.id, ambition]));
export const ambitionRule = (id: AmbitionId): AmbitionRule => byId.get(id)!;

/** Un rêve déjà réalisé le jour du couronnement, ou devenu impossible, n'en est pas un. */
function isOpen(id: AmbitionId, { capital, stocks, dynasty }: Campaign, ruler: Character, legitimacy: number): boolean {
  switch (id) {
    case "raiseTheCity":
      return capital.level < CAPITAL_STAGES.length || capital.buildings.reduce((sum, { type, level }) => sum + buildingDefinition(type).maxLevel - level, 0) >= 20;
    case "gatherThePeople":
      return capital.population < 40_000;
    case "fillTheVaults":
      return stocks.gold < ambitionRule(id).target({ capital }) * 0.75;
    case "secureTheLine":
      return childrenOf(dynasty, ruler.id).length < 2;
    case "earnTheCrown":
      return legitimacy < 75;
    default:
      return true;
  }
}

/** Rêve d'un nouveau souverain : ses traits en décident, et sa date de naissance départage. */
export function chooseAmbition(ruler: Character, campaign: Campaign, legitimacy: number, week: number): Reign["ambition"] {
  const { traits, birthWeek } = ruler;
  const possible = AMBITIONS.filter(({ id }) => isOpen(id, campaign, ruler, legitimacy));
  const suited = possible.filter(({ suits }) => suits.some((trait) => traits.includes(trait)));
  const pool = suited.length > 0 ? suited : possible;
  const rule = pool[Math.abs(birthWeek + week) % pool.length]!;
  return { id: rule.id, target: rule.target(campaign), done: false };
}

export const ambitionProgress = (campaign: Campaign, reign: Reign): number => ambitionRule(reign.ambition.id).measure(campaign, reign);
