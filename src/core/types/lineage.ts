import type { Character, CharacterId } from "./dynasty";
import type { BondReason, HouseId } from "./families";
import type { KingdomId } from "./geopolitics";
import type { ProvinceId } from "./world";

/* ---------- La vie d'une personne ---------- */

/** Naissance : reconnue par un mariage, hors mariage, ou légitimée plus tard. */
export type BirthStatus = "lawful" | "natural" | "legitimised";

/** Ce qu'une personne veut faire de sa vie. Son but guide ses actes et se vérifie dans la partie. */
export type GoalId = "wearCrown" | "leadArmies" | "seekKnowledge" | "seeWorld" | "raiseHouse" | "buildFortune" | "findLove" | "keepPeace" | "leaveName" | "holdOffice";

/** Titres que le trône accorde. Chacun n'a qu'un porteur. */
export type TitleId = "crownHeir" | "wardenOfProvinces" | "masterOfHosts" | "keeperOfArchives" | "voiceAbroad" | "stewardOfMemses";

/** Moments d'enfance ou de jeunesse dont une personne garde la trace. */
export type LifeMarkId = "friendship" | "grief" | "ruins" | "games" | "humiliation" | "fever" | "journey" | "kindness" | "duel" | "hiddenBooks" | "oath" | "wedding" | "scandal";

/** Sang d'une famille royale étrangère : la source de toute prétention sur un trône étranger. */
export interface BloodClaim {
  kingdomId: KingdomId;
  /** 1 : enfant d'un souverain ; 2 : petit-enfant ou neveu ; 3 : parent plus lointain. */
  degree: 1 | 2 | 3;
  /** Le contrat de mariage a fait renoncer cette branche. */
  renounced: boolean;
}

/** Ce que le jeu sait d'une personne au-delà de son caractère. */
export interface Life {
  /** Nom de famille : celui de la maison de naissance. */
  family: string;
  /** De 0 à 100 : ce que l'on dit d'elle. */
  standing: number;
  /** Renommée gagnée par ses actes, sans limite. */
  renown: number;
  goal: { id: GoalId; since: number; met: number | null } | null;
  title: { id: TitleId; since: number } | null;
  birth: BirthStatus;
  blood: BloodClaim | null;
  marks: readonly { id: LifeMarkId; week: number }[];
}

/* ---------- Liens nommés ---------- */

export type TieKind = "friend" | "rival" | "ally" | "mentor" | "love";
export interface Tie {
  a: CharacterId;
  /** Pour un maître et son élève, `a` est le maître. */
  b: CharacterId;
  kind: TieKind;
  since: number;
  reason: BondReason | "temper";
}

/* ---------- Foyer et politique de famille ---------- */

export type MeasureId = "residence" | "allowance" | "timeTogether" | "ceremony" | "healers";
export type TraditionId = "openHearth" | "chosenFew" | "ancestorRites" | "freeHearts";
export type InheritanceId = "undivided" | "shares" | "appanages";
export interface Household {
  /** Semaine de fin de chaque mesure ; nulle quand elle dure. */
  measures: Readonly<Partial<Record<MeasureId, number | null>>>;
  tradition: { id: TraditionId; week: number } | null;
  inheritance: { id: InheritanceId; week: number };
}
/** Ce que le trône veut pour le mariage d'un proche. */
export type MarriageWill = "court" | "free" | "encouraged" | "delayed";

/* ---------- Secrets ---------- */

/** Liaison entre deux adultes. Elle se devine peu à peu. */
export interface Affair {
  id: string;
  /** Membre de la maison royale. */
  a: CharacterId;
  b: CharacterId;
  since: number;
  ended: number | null;
  /** De 0 à 100. À 100, tout le monde sait. */
  rumour: number;
  known: number | null;
}
export type ParentageAnswer = "acknowledged" | "legitimised" | "denied" | "silenced";
/** Enfant dont la vraie parenté n'est pas celle que l'on croit. `parentId` est le parent de sang royal que l'on tait. */
export interface HiddenChild {
  childId: CharacterId;
  parentId: CharacterId;
  otherId: CharacterId;
  born: number;
  rumour: number;
  known: number | null;
  answer: ParentageAnswer | null;
}

/* ---------- Cours étrangères et unions ---------- */

/** Famille d'un trône étranger et première maison noble du pays. Personnes réelles, en petit nombre. */
export interface ForeignCourt {
  royals: readonly Character[];
  noble: string;
  nobles: readonly Character[];
}

export type TermId = "courtPost" | "privileges" | "support" | "pension" | "childrenRights" | "landGrant" | "tradeAccess" | "sharedKnowledge" | "defenceVow" | "renounceClaims";

export interface ForeignMarriage {
  id: string;
  kingdomId: KingdomId;
  /** Membre de la maison, et la personne venue de l'étranger. */
  personId: CharacterId;
  partnerId: CharacterId;
  /** Vrai quand le conjoint est de sang royal. */
  isRoyal: boolean;
  week: number;
  terms: readonly TermId[];
}

/** Parole donnée pendant une négociation. */
export interface Vow {
  id: string;
  term: TermId;
  houseId: HouseId | null;
  kingdomId: KingdomId | null;
  /** Personne à qui la parole profite. */
  characterId: CharacterId;
  until: number;
}

export type OpeningReason = "noHeir" | "contested" | "weakHeir";
/** Trône étranger que l'on se dispute, et que le sang de la maison permet de réclamer. */
export interface ThroneOpening {
  id: string;
  kingdomId: KingdomId;
  week: number;
  until: number;
  reason: OpeningReason;
  /** Membres de la maison qui ont un droit. */
  claimants: readonly CharacterId[];
  /** Royaume étranger rival qui a aussi un droit. */
  rivalId: KingdomId | null;
}

export type UnionKind = "personal" | "confederation" | "kinThrone";
export type UnionEnd = "integrated" | "dissolved" | "rebellion" | "succession" | "war" | "fallen";
/** Deux couronnes liées par le sang. Un mariage seul n'en crée jamais. */
export interface RealmUnion {
  id: string;
  kingdomId: KingdomId;
  kind: UnionKind;
  since: number;
  /** Personne qui porte le droit : le souverain, ou un parent monté sur l'autre trône. */
  holderId: CharacterId;
  /** De 0 à 100 : ce que les élites et le peuple de l'autre pays en pensent. */
  acceptance: number;
  integration: { start: number; until: number } | null;
  /** Dernière semaine où le trône a honoré, réformé ou visité l'autre pays. */
  tended: number | null;
  ended: { week: number; how: UnionEnd } | null;
}

/** Sujets que le joueur peut taire dans les conseils de cette partie. */
export type NoticeTopic = "ages" | "heirs" | "marriages" | "children" | "houses" | "realms";

export interface Lineage {
  nextId: number;
  ties: readonly Tie[];
  household: Household;
  wills: Readonly<Record<CharacterId, MarriageWill>>;
  affairs: readonly Affair[];
  hidden: readonly HiddenChild[];
  courts: Readonly<Record<KingdomId, ForeignCourt>>;
  marriages: readonly ForeignMarriage[];
  vows: readonly Vow[];
  openings: readonly ThroneOpening[];
  unions: readonly RealmUnion[];
  /** Dernière semaine où deux personnes se sont vu refuser leur union : `a|b`. */
  refusals: Readonly<Record<string, number>>;
  quiet: readonly NoticeTopic[];
  /** Règnes étrangers déjà examinés, pour voir un trône changer de mains. */
  thrones: Readonly<Record<KingdomId, number>>;
}

/** Terres et rang d'une maison, au-delà de sa richesse. */
export type HouseRank = "gentle" | "titled" | "great" | "princely";
export interface HouseHolding {
  landId: ProvinceId;
  since: number;
}
