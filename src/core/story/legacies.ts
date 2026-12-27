import { rulesOf } from "@/core/difficulty";
import { withModifier } from "@/core/economy/modifiers";
import type { Campaign, DeedId, KingdomId, Legacy, LegacyId, StoryEffects, TaleCast, TaleModifierId } from "@/core/types";

/*
 * Ce que les décisions laissent derrière elles. Une trace agit de deux façons : une ligne visible dans les comptes
 * tant qu'elle dure, et un effet par saison sur des personnes, des maisons, des provinces ou des cours réelles.
 */

export interface LegacyRule {
  tone: "good" | "bad" | "mixed";
  /** Ce que la décision dit du souverain : son surnom en tient compte. */
  deed?: DeedId;
  season?: Pick<StoryEffects, "factions" | "relation" | "house" | "opinion" | "stability" | "legitimacy" | "prestige" | "reputation" | "insight" | "residents" | "suspicion">;
}

export const LEGACIES: Readonly<Record<LegacyId, LegacyRule>> = {
  crystalGuild: { tone: "mixed", season: { factions: { merchants: 2, people: -3 } } },
  cleanLedgers: { tone: "good", deed: "justice" },
  openRoads: { tone: "good", season: { factions: { merchants: 1.5 } } },
  tariffWall: { tone: "bad", season: { factions: { merchants: -2 } } },
  greatEngine: { tone: "good", deed: "reform", season: { factions: { priesthood: -1.5 } } },
  greenCanals: { tone: "good", deed: "learning" },
  newQuarter: { tone: "good", deed: "mercy", season: { residents: 60 } },
  closedGates: { tone: "mixed", deed: "tyranny", season: { reputation: -1 } },
  dividedHouse: { tone: "bad", deed: "tyranny", season: { legitimacy: -1, house: -2 } },
  ironWill: { tone: "mixed", deed: "tyranny", season: { factions: { army: 2, people: -2 } } },
  summatStain: { tone: "bad", season: { reputation: -1, suspicion: 4 } },
  burntHall: { tone: "bad" },
  watchedCourt: { tone: "mixed", deed: "tyranny", season: { factions: { nobility: -2 } } },
  debtOfHonour: { tone: "mixed", deed: "mercy", season: { house: 4, legitimacy: -0.5 } },
  settledLine: { tone: "good", deed: "tradition", season: { legitimacy: 1 } },
  charterOfVoices: { tone: "mixed", deed: "reform", season: { factions: { nobility: 2, people: 2 }, legitimacy: -0.5 } },
  namedRival: { tone: "bad", deed: "valor", season: { relation: -3, factions: { army: 1.5 } } },
  honouredRival: { tone: "good", season: { relation: 3 } },
  quietChannel: { tone: "good", season: { relation: 2, insight: 4 } },
  doubleAgent: { tone: "good", season: { insight: 8 } },
  foreignShadow: { tone: "bad", season: { relation: -1.5 } },
  frontierOath: { tone: "good", deed: "justice", season: { stability: 3 } },
  frontierWound: { tone: "bad", deed: "tyranny", season: { stability: -4 } },
  openedArchives: { tone: "good", deed: "learning", season: { insight: 8, factions: { priesthood: -1 } } },
  veteransSettled: { tone: "good", deed: "valor", season: { stability: 2, factions: { army: 2 } } },
  forgottenVeterans: { tone: "bad", deed: "tyranny", season: { factions: { army: -3 } } },
  guildOath: { tone: "mixed", deed: "justice", season: { factions: { people: 3, merchants: -1.5 } } },
  brokenTools: { tone: "bad", season: { factions: { people: -3 }, legitimacy: -0.5 } },
  hungryCourt: { tone: "bad" },
  goldenSeason: { tone: "good" },
  courtScandal: { tone: "bad" },
  learnedCourt: { tone: "good" },
  restlessLands: { tone: "bad" },
};

const IN_LEDGER: ReadonlySet<LegacyId> = new Set<TaleModifierId>([
  "crystalGuild", "cleanLedgers", "openRoads", "tariffWall", "greatEngine", "greenCanals", "newQuarter", "closedGates", "dividedHouse", "ironWill", "summatStain", "burntHall", "watchedCourt",
]);
export const isInLedger = (id: LegacyId): id is TaleModifierId => IN_LEDGER.has(id);

export const NO_CAST: TaleCast = { kingdomId: null, landId: null, houseId: null, characterId: null, names: {} };

type Remembering = Pick<Campaign, "story" | "realm">;
/** Traces que porte l'empire, ou un autre royaume. */
export const legaciesOf = ({ story, realm }: Remembering, holder: KingdomId = realm.playerId): readonly Legacy[] => story.legacies.filter((legacy) => legacy.holder === holder);

/** Le passé pèse-t-il encore ? Avec `about`, seulement s'il concerne ce royaume, cette province ou cette maison. */
export const remembers = (campaign: Remembering, id: LegacyId, about: Partial<Pick<TaleCast, "kingdomId" | "landId" | "houseId">> = {}): boolean =>
  legaciesOf(campaign).some(({ kind, cast }) => kind === id && (Object.entries(about) as [keyof typeof about, string | null][]).every(([key, value]) => cast[key] === value));

/** Durée d'une trace à ce niveau : les mauvaises durent plus ou moins longtemps, les bonnes aussi. */
export const lastingWeeks = (campaign: Pick<Campaign, "difficulty">, id: LegacyId, weeks: number): number => {
  const { weight } = rulesOf(campaign).events;
  const { tone } = LEGACIES[id];
  return Math.round(weeks * (tone === "bad" ? weight : tone === "good" ? 2 - weight : 1));
};

/** Laisse une trace. La même trace, à propos des mêmes acteurs, se prolonge au lieu de s'ajouter. */
export function leave(campaign: Campaign, kind: LegacyId, weeks: number | null, week: number, cast: TaleCast, source: string, holder: KingdomId = campaign.realm.playerId): Campaign {
  const { story } = campaign;
  const isSame = (other: Legacy) => other.kind === kind && other.holder === holder && (isInLedger(kind) || (other.cast.kingdomId === cast.kingdomId && other.cast.landId === cast.landId && other.cast.houseId === cast.houseId));
  const until = weeks === null ? null : week + weeks;
  const legacy: Legacy = { id: `legacy-${story.nextId}`, kind, holder, since: week, until, cast, source };
  const next = { ...campaign, story: { ...story, nextId: story.nextId + 1, legacies: [...story.legacies.filter((other) => !isSame(other)), legacy] } };
  return holder === campaign.realm.playerId && isInLedger(kind) ? withModifier(next, kind, until) : next;
}
