import type { BuildingCategory } from "./capital";
import type { Career } from "./commanders";
import type { ResourceAmounts } from "./resources";
import type { HouseId } from "./families";
import type { KingdomId, NewsItem } from "./geopolitics";
import type { JournalEntry } from "./journal";
import type { Life } from "./lineage";
import type { PowerId, ProvinceId } from "./world";

/* ---------- Personnages ---------- */

export type CharacterId = string;
/** Donnée enregistrée, jamais déduite d'un prénom ou d'un visage. */
export type Gender = "male" | "female";
export type AttributeId = "administration" | "diplomacy" | "military" | "scholarship" | "charisma";
export type Attributes = Readonly<Record<AttributeId, number>>;

export type TraitId =
  | "ambitious" | "wise" | "ruthless" | "generous" | "paranoid" | "diplomatic" | "authoritarian" | "charismatic" | "cautious"
  | "innovative" | "traditionalist" | "cruel" | "just" | "impulsive" | "patient" | "religious" | "pragmatic" | "extravagant"
  | "loyal" | "jealous" | "compassionate" | "intelligent" | "curious" | "manipulative" | "honourable" | "vengeful"
  | "courageous" | "scholarly" | "sociable" | "reserved" | "romantic" | "stubborn" | "calm" | "proud";

/** D'où vient un personnage ; la biographie en tire sa première phrase. */
export type OriginId =
  | "wellSurveyor" | "royalBirth" | "palaceKin" | "caravanHouse" | "templeSchool" | "masonGuild" | "oldQuarter" | "lakePeople"
  | "frontierPost" | "scribeHall" | "starReaders" | "foundling" | "distantBranch";

/** Traits du visage, transmis en partie aux enfants. Chaque valeur choisit une variante du portrait provisoire. */
export interface Look {
  skin: number;
  hair: number;
  eyes: number;
  face: number;
  robe: number;
}

export interface Character {
  id: CharacterId;
  name: string;
  gender: Gender;
  /** Négatif pour ceux qui sont nés avant le début de la partie. */
  birthWeek: number;
  deathWeek: number | null;
  /** De 1 à 10. */
  attributes: Attributes;
  /** Ce que deviendront les attributs d'un enfant à l'âge adulte. */
  aptitudes: Attributes;
  traits: readonly TraitId[];
  /** De 0 à 100. */
  health: number;
  /** Avis sur le souverain régnant, de -100 à 100. */
  opinion: number;
  /** Les liens de famille ne sont que des identifiants : chaque personne n'existe qu'une fois. */
  parents: readonly CharacterId[];
  spouse: CharacterId | null;
  /** Sang royal ou adoption : seules ces personnes peuvent hériter. */
  royal: boolean;
  adopted: boolean;
  /** Matière enseignée à un enfant. */
  study: AttributeId | null;
  origin: OriginId;
  /** Pays d'origine, prévu pour les mariages diplomatiques d'une phase suivante. */
  homeland: PowerId | null;
  look: Look;
  /** Présente dès qu'une personne a servi à la guerre. */
  career?: Career;
  /** Réputation, but, titre et sang ; absente d'une personne que l'histoire n'a pas encore regardée de près. */
  life?: Life;
}

/* ---------- Règne ---------- */

export type AbilityId =
  | "masterAdministrator" | "patronOfAgriculture" | "royalDiplomat" | "builderOfMonuments" | "voiceOfThePeople"
  | "keeperOfTheTreasury" | "patronOfLearning" | "heartOfTheHouse";

export type AmbitionId = "raiseTheCity" | "fillTheVaults" | "gatherThePeople" | "secureTheLine" | "earnTheCrown" | "beRemembered" | "masterTheRole";

/** Nature des actes d'un règne : l'histoire en tire le surnom du souverain. */
export type DeedId = "building" | "learning" | "reform" | "tradition" | "mercy" | "tyranny" | "justice" | "faith" | "valor" | "wealth" | "conquest";

export type EpithetId =
  | "great" | "builder" | "wise" | "conqueror" | "reformer" | "merciful" | "tyrant" | "just" | "pious" | "steadfast" | "golden" | "brave" | "forgotten";

export type AccessionKind = "founding" | "inheritance" | "designation" | "collateral" | "acclaim" | "council" | "contest";
export type ReignEnd = "death" | "abdication";

export interface Reign {
  id: string;
  rulerId: CharacterId;
  accession: AccessionKind;
  startWeek: number;
  endWeek: number | null;
  end: ReignEnd | null;
  /** De 0 à 100 : le droit de régner. */
  legitimacy: number;
  /** Sans limite : la grandeur accomplie. */
  prestige: number;
  /** De 0 à 100 : ce que pensent les habitants et la cour. */
  reputation: number;
  experience: number;
  level: number;
  /** Progrès gagnés que le joueur n'a pas encore attribués. */
  points: number;
  abilities: readonly AbilityId[];
  ambition: { id: AmbitionId; target: number; done: boolean };
  deeds: Readonly<Record<DeedId, number>>;
  /** Mesures prises au couronnement, pour raconter ce que le règne a changé. */
  opening: { population: number; capitalLevel: number };
  closing: { population: number; capitalLevel: number } | null;
  /** Donné par l'histoire à la fin du règne. */
  epithet: EpithetId | null;
}

/* ---------- Cour ---------- */

export type CourtRole = "vizier" | "priest" | "treasurer" | "architect" | "commander" | "scholar";

/** Ce que le souverain et la cour changent chaque semaine. Sauf mention, des pourcentages. */
export interface RealmBonus {
  /** Impôts et commerce. */
  revenue: number;
  food: number;
  /** Pierre et cristaux. */
  craft: number;
  /** Entretien des bâtiments et scribes : négatif quand il baisse. */
  upkeep: number;
  /** Prix des travaux : négatif quand il baisse. */
  building: number;
  /** Prix des seuls bâtiments royaux et des infrastructures. */
  monuments: number;
  /** Points d'influence par semaine. */
  influence: number;
  /** Points de satisfaction. */
  satisfaction: number;
}

export type BuildingScope = BuildingCategory | "expansion";

/* ---------- Succession ---------- */

export type SuccessionLaw = "eldestChild" | "chosenHeir" | "seniority" | "designation";

/** Façon de régler une succession ; le joueur choisit parmi celles que la situation permet. */
export type SuccessionPath = "heir" | "regency" | "nextAdult" | "collateral" | "acclaim" | "council" | "contest";

export interface SuccessionOption {
  path: SuccessionPath;
  characterId: CharacterId;
  regentId: CharacterId | null;
}

export interface PendingSuccession {
  cause: ReignEnd;
  /** Vrai quand aucun héritier direct ne peut régner. */
  crisis: boolean;
  options: readonly SuccessionOption[];
}

/* ---------- Décisions ---------- */

export type DecisionId =
  | "noblePrivileges" | "nobleAnger" | "monument" | "monumentDone" | "grandRite" | "waterPetition" | "giftedHeir" | "spendingWarning"
  | "slightedCourtier" | "riskyVenture" | "protection" | "familyQuarrel" | "illness" | "matchmakers" | "conspiracy" | "newSchool"
  | "officerTrial" | "hungryQuarter" | "borderRaiders" | "consortCause" | "siblingAmbition" | "heirMistake" | "royalLikeness"
  | "oldArchive" | "archiveLeak" | "oldFriend" | "rivalClaim" | "nameTheHeir" | "firstDays" | "jubilee" | "ward" | "heirMarriage"
  | "starOmen" | "rivalMinisters";

export type MemoryId = "noblesFavoured" | "noblesRefused" | "archiveHidden" | "archiveOpened" | "schoolFounded" | "raidersPaid" | "monumentRaised";

/** Personnes citées par un événement, sous un nom de rôle propre à son texte. */
export type Cast = Readonly<Record<string, CharacterId>>;

export interface PendingDecision {
  id: DecisionId;
  week: number;
  cast: Cast;
}

export interface FollowUp {
  id: DecisionId;
  week: number;
  cast: Cast;
}

/* ---------- Histoire ---------- */

export type DynastyObjectiveId =
  | "fillTheCourt" | "royalWedding" | "firstJudgements" | "growIntoTheCrown" | "nameSuccessor"
  | "birthOfAnHeir" | "greatVizier" | "royalMonument" | "belovedRuler" | "lawfulThrone"
  | "readyHeir" | "strongHouse" | "famousHouse" | "thirdGeneration" | "fiveRulers" | "hundredSeasons";

export type ChronicleKind =
  | "accession" | "regency" | "majority" | "marriage" | "birth" | "adoption" | "death" | "abdication" | "epithet" | "crisis"
  | "appointed" | "dismissed" | "heirNamed" | "built" | "cityGrew" | "economicGoal" | "dynastyGoal" | "ambition" | "decision"
  | "level" | "ailing" | "ageing" | "shortage"
  // Politique et guerre : `detail` garde les noms cités, séparés par « | ».
  | "warDeclared" | "warSuffered" | "peace" | "victory" | "defeat" | "conquest" | "landJoined" | "landLost" | "alliance" | "treaty" | "treatyBroken"
  | "vassal" | "submission" | "governor" | "commander" | "factionCrisis" | "factionCalm" | "revolt" | "reform" | "sacked" | "realmEvent" | "generalDefected"
  // Récits, bilans de règne, et ce que le registre et le monde ont vu de marquant.
  | "tale" | "reignLegacy" | "noted" | "worldNews" | "milestone"
  // Âges de Nephar et vie des lignées : `detail` commence par le nom de l'événement.
  | "age" | "lineage";

export interface ChronicleSubject {
  kingdomIds?: readonly KingdomId[];
  landId?: ProvinceId | null;
  houseId?: HouseId | null;
  names?: Readonly<Record<string, string>>;
}

export interface ChronicleEntry {
  id: string;
  week: number;
  reignId: string;
  kind: ChronicleKind;
  /** 1 : nouvelle de passage, 2 : à retenir, 3 : date de l'histoire. */
  weight: 1 | 2 | 3;
  who: readonly CharacterId[];
  /** Complément propre au genre : bâtiment, objectif, choix… */
  detail: string | null;
  /** Royaumes et lieux cités. Les noms sont gardés : ils restent vrais quand le monde a changé. */
  about?: ChronicleSubject;
  /** Nouvelle du registre que l'histoire a retenue. */
  note?: Pick<JournalEntry, "kind" | "topic" | "tone" | "params">;
  /** Nouvelle du monde que l'histoire a retenue. */
  news?: Pick<NewsItem, "kind" | "topic" | "tone" | "kingdoms" | "landId" | "detail">;
}

/* ---------- État sauvegardé ---------- */

export type DynastyGuideStep = "ruler" | "attributes" | "traits" | "heirs" | "succession" | "court" | "decisions";

export interface Dynasty {
  house: string;
  nextId: number;
  characters: Readonly<Record<CharacterId, Character>>;
  /** Du premier au dernier : le dernier est le règne en cours. */
  reigns: readonly Reign[];
  law: SuccessionLaw;
  /** Héritier désigné par le joueur, qui passe avant l'ordre habituel. */
  heirId: CharacterId | null;
  court: Readonly<Record<CourtRole, CharacterId | null>>;
  /** Personnes prêtes à servir la cour. */
  candidates: readonly CharacterId[];
  suitors: readonly CharacterId[];
  regentId: CharacterId | null;
  decision: PendingDecision | null;
  succession: PendingSuccession | null;
  decisionLog: readonly { id: DecisionId; week: number; choice: string | null }[];
  followUps: readonly FollowUp[];
  memories: readonly MemoryId[];
  chronicle: readonly ChronicleEntry[];
  /** Objectifs de règne : `id@règne` ; objectifs de dynastie : `id`. */
  completed: readonly string[];
  guide: { seen: readonly DynastyGuideStep[]; hidden: boolean };
}

/* ---------- Règles des décisions ---------- */

export interface DecisionOutcome {
  gain?: ResourceAmounts;
  modifiers?: readonly { id: CourtModifierId; weeks: number | null }[];
  legitimacy?: number;
  prestige?: number;
  reputation?: number;
  experience?: number;
  /** Santé du souverain. */
  health?: number;
  /** Par nom de rôle, ou pour toute la cour ou toute la famille. */
  opinions?: Readonly<Record<string, number>>;
  deeds?: Readonly<Partial<Record<DeedId, number>>>;
  memory?: MemoryId;
  followUp?: { id: DecisionId; weeks: number };
  /** Effets sur les personnes, exécutés par `decisions.ts`. */
  act?: "inviteSuitors" | "dismiss" | "nameFirst" | "nameBest" | "study" | "blessMarriage" | "adopt";
  study?: AttributeId;
}

export type ChoiceRequirement = { kind: "attribute"; id: AttributeId; min: number } | { kind: "trait"; id: TraitId };

export interface DecisionChoice extends DecisionOutcome {
  id: string;
  cost?: ResourceAmounts;
  requires?: ChoiceRequirement;
  /** Traits que ce choix flatte ou contrarie, chez le souverain comme chez ses proches. */
  suits?: readonly TraitId[];
  offends?: readonly TraitId[];
  /** Issue incertaine : l'attribut du souverain change les chances. */
  gamble?: { attribute: AttributeId; chance: number; win: DecisionOutcome; lose: DecisionOutcome };
  /** Suites que le joueur ne connaît qu'à moitié. */
  veiled?: boolean;
}

/** Effets durables des décisions, tenus par le même registre que ceux de l'économie. */
export type CourtModifierId =
  | "nobleExemption" | "greatWorks" | "holySeason" | "newConduits" | "austerity" | "resentment" | "royalRest" | "schoolOfWells"
  | "openGranaries" | "patrolledRoads" | "mourning" | "coronationJoy" | "regencyCouncil" | "contestedThrone" | "goodVenture";
