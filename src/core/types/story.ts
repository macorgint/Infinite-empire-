import type { AttributeId, CharacterId } from "./dynasty";
import type { HouseId } from "./families";
import type { FactionId, KingdomId } from "./geopolitics";
import type { ResourceAmounts } from "./resources";
import type { ProvinceId } from "./world";

/* ---------- Récits à plusieurs étapes ---------- */

export type StoryCategory = "economic" | "population" | "political" | "dynastic" | "diplomatic" | "military" | "scientific" | "summat";

export type TaleId =
  | "crystalConspiracy" | "successionCrisis" | "hiddenHand" | "summatScandal" | "frontierRising" | "greatBreakthrough" | "rivalThrone" | "tariffWar"
  | "newcomers" | "whisperingCourt" | "veterans" | "workshopStrike" | "distantArmy" | "thinHarvest" | "closedDepots";

/** Vrais acteurs d'un récit. Leurs noms sont gardés : l'histoire reste vraie quand une personne ou un royaume a disparu. */
export interface TaleCast {
  kingdomId: KingdomId | null;
  landId: ProvinceId | null;
  houseId: HouseId | null;
  characterId: CharacterId | null;
  names: Readonly<Record<string, string>>;
}

export interface Tale {
  id: string;
  kind: TaleId;
  stage: string;
  cast: TaleCast;
  start: number;
  /** Semaine à partir de laquelle l'étape peut s'ouvrir. */
  due: number;
  /** Chemin suivi : `étape:réponse`, dans l'ordre. */
  path: readonly string[];
}

/* ---------- Conséquences qui durent ---------- */

export type TaleModifierId =
  | "crystalGuild" | "cleanLedgers" | "openRoads" | "tariffWall" | "greatEngine" | "greenCanals" | "newQuarter" | "closedGates" | "dividedHouse" | "ironWill" | "summatStain"
  | "burntHall" | "watchedCourt";
export type LegacyId =
  | TaleModifierId | "debtOfHonour" | "settledLine" | "charterOfVoices" | "namedRival" | "honouredRival" | "quietChannel" | "doubleAgent" | "foreignShadow"
  | "frontierOath" | "frontierWound" | "openedArchives" | "veteransSettled" | "forgottenVeterans" | "guildOath" | "brokenTools"
  // Ce que vivent les cours étrangères.
  | "hungryCourt" | "goldenSeason" | "courtScandal" | "learnedCourt" | "restlessLands";

/** Trace d'une décision ou d'un événement. Elle agit chaque saison, et les récits suivants la lisent. */
export interface Legacy {
  id: string;
  kind: LegacyId;
  /** Royaume qui la porte. */
  holder: KingdomId;
  since: number;
  /** Semaine où elle s'éteint ; nulle si elle reste. */
  until: number | null;
  cast: TaleCast;
  /** Récit, affaire d'État ou décision qui l'a laissée. */
  source: string;
}

export interface Story {
  nextId: number;
  tales: readonly Tale[];
  /** Récit qui attend la réponse du trône. */
  event: string | null;
  legacies: readonly Legacy[];
  /** Récits finis, du plus ancien au plus récent. */
  log: readonly { kind: TaleId; week: number; path: readonly string[] }[];
  lastWeek: number;
  /** Dernier événement vécu par chaque cour étrangère. */
  courts: Readonly<Record<KingdomId, number>>;
}

/* ---------- Règles ---------- */

export interface StoryEffects {
  gain?: ResourceAmounts;
  factions?: Readonly<Partial<Record<FactionId, number>>>;
  relation?: number;
  /** Attitude de la maison citée. */
  house?: number;
  /** Avis de la personne citée. */
  opinion?: number;
  stability?: number;
  integration?: number;
  garrison?: number;
  legitimacy?: number;
  prestige?: number;
  reputation?: number;
  satisfaction?: number;
  insight?: number;
  residents?: number;
  /** Méfiance du royaume cité envers la contrebande de l'empire. */
  suspicion?: number;
  /** Ravitaillement des armées en campagne. */
  supply?: number;
  morale?: number;
  legacy?: { id: LegacyId; weeks: number };
  /** Étape suivante. Sans elle, le récit est fini. */
  next?: { stage: string; weeks: number };
}

export interface StoryChoice extends StoryEffects {
  id: string;
  cost?: ResourceAmounts;
  /** Issue incertaine : l'attribut du souverain change les chances. */
  gamble?: { attribute: AttributeId; chance: number; win: StoryEffects; lose: StoryEffects };
}
