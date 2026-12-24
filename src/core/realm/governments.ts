import type { GovernmentId, PowerKind, RealmAmbitionId, BehaviourId, CultureId, TraitId } from "@/core/types";

/** Ce que change une forme de gouvernement. Sauf mention, des pourcentages. */
export interface GovernmentEffects {
  revenue: number;
  trade: number;
  manpower: number;
  recruitment: number;
  /** Points de moral des armées. */
  morale: number;
  /** Points d'influence par semaine. */
  influence: number;
  /** Stabilité naturelle des provinces, en points. */
  stability: number;
  /** Vitesse à laquelle la guerre lasse. */
  weariness: number;
  /** Gravité d'une succession, en points de stabilité perdus. */
  succession: number;
}

const NONE: GovernmentEffects = { revenue: 0, trade: 0, manpower: 0, recruitment: 0, morale: 0, influence: 0, stability: 0, weariness: 0, succession: 14 };

export const GOVERNMENTS: Readonly<Record<GovernmentId, GovernmentEffects>> = {
  absoluteMonarchy: { ...NONE, revenue: 10, stability: 3, succession: 20 },
  nobleMonarchy: { ...NONE, manpower: 15, influence: 0.5, revenue: -5, succession: 24 },
  theocracy: { ...NONE, stability: 8, influence: 1, trade: -10, succession: 8 },
  militaryKingdom: { ...NONE, recruitment: -15, morale: 8, manpower: 15, trade: -15, weariness: -20, succession: 18 },
  merchantRepublic: { ...NONE, trade: 40, revenue: 8, manpower: -20, weariness: 30, succession: 5 },
  tribalConfederation: { ...NONE, manpower: 35, recruitment: -10, revenue: -15, stability: -4, succession: 12 },
};

export const GOVERNMENTS_BY_KIND: Readonly<Record<Exclude<PowerKind, "empire">, readonly GovernmentId[]>> = {
  hostile: ["militaryKingdom", "absoluteMonarchy", "tribalConfederation"],
  kingdom: ["nobleMonarchy", "absoluteMonarchy", "theocracy", "merchantRepublic"],
  local: ["merchantRepublic", "theocracy", "nobleMonarchy", "tribalConfederation"],
};

/** Penchant d'une culture pour un gouvernement, quand le tirage le permet. */
export const CULTURE_LEANING: Readonly<Partial<Record<CultureId, GovernmentId>>> = {
  ashforged: "militaryKingdom", stormwalkers: "tribalConfederation", duneborn: "merchantRepublic", lakekeepers: "theocracy", grovetenders: "nobleMonarchy",
  terracers: "absoluteMonarchy", riftclans: "tribalConfederation",
};

/** Caractère politique d'un souverain, tiré de ses traits : c'est lui qui guide ses décisions. */
export const BEHAVIOUR_TRAITS: Readonly<Record<BehaviourId, readonly TraitId[]>> = {
  ambitious: ["ambitious", "extravagant", "innovative"],
  cautious: ["cautious", "patient", "wise"],
  diplomatic: ["diplomatic", "charismatic", "generous", "just"],
  aggressive: ["ruthless", "impulsive", "cruel"],
  opportunistic: ["pragmatic", "authoritarian"],
  isolationist: ["paranoid", "traditionalist", "religious"],
};

/** Poids d'une conduite, de 0 à 2 : 1 est la moyenne. */
export interface Temper {
  war: number;
  trust: number;
  army: number;
  growth: number;
  build: number;
}
export const TEMPERS: Readonly<Record<BehaviourId, Temper>> = {
  ambitious: { war: 1.25, trust: 0.9, army: 1.1, growth: 1.5, build: 1 },
  cautious: { war: 0.4, trust: 1, army: 1.05, growth: 0.7, build: 1.2 },
  diplomatic: { war: 0.35, trust: 1.5, army: 0.8, growth: 0.9, build: 1.1 },
  aggressive: { war: 1.7, trust: 0.6, army: 1.35, growth: 1.1, build: 0.7 },
  opportunistic: { war: 1.1, trust: 0.9, army: 1, growth: 1.1, build: 1 },
  isolationist: { war: 0.3, trust: 0.55, army: 0.95, growth: 0.5, build: 1.3 },
};

export const AMBITIONS_BY_BEHAVIOUR: Readonly<Record<BehaviourId, readonly RealmAmbitionId[]>> = {
  ambitious: ["expandBorders", "restoreClaims", "controlTrade"],
  cautious: ["keepPeace", "secureWater"],
  diplomatic: ["controlTrade", "keepPeace"],
  aggressive: ["raiseArmies", "expandBorders", "restoreClaims"],
  opportunistic: ["expandBorders", "controlTrade", "secureWater"],
  isolationist: ["keepPeace", "secureWater", "raiseArmies"],
};
