import type { Character, CharacterId, SuccessionLaw } from "./dynasty";
import type { KingdomId } from "./geopolitics";
import type { HouseHolding, TermId, TieKind } from "./lineage";
import type { ResourceAmounts } from "./resources";

export type HouseId = string;
export type HouseKind = "royal" | "noble" | "political" | "merchant" | "military" | "religious" | "provincial" | "scholarly" | "rising";

/** Ce qu'une maison veut obtenir du trône. Chaque souhait se vérifie dans la partie elle-même. */
export type WishId = "courtSeat" | "union" | "governorship" | "command" | "scholar" | "journey" | "caravan";
export interface HouseWish {
  id: WishId;
  since: number;
  until: number;
}

export type HouseRecordKind = "founded" | "head" | "birth" | "death" | "marriage" | "wishMet" | "wishLost" | "plot" | "privilege" | "punished" | "feud" | "peace" | "landed" | "landless" | "risen" | "fallen";
export interface HouseRecord {
  week: number;
  kind: HouseRecordKind;
  /** Prénom, gardé même quand la personne est oubliée. */
  who: string | null;
  detail: string | null;
}

/** Une grande maison. Ses membres sont des identifiants : chaque personne n'existe que dans la dynastie. */
export interface House {
  id: HouseId;
  kind: HouseKind;
  name: string;
  founderId: CharacterId;
  headId: CharacterId;
  /** Vide pour la maison royale, dont la famille se lit dans la dynastie. */
  members: readonly CharacterId[];
  prestige: number;
  influence: number;
  wealth: number;
  /** Attitude envers le trône, de -100 à 100. */
  stance: number;
  /** Rapports avec les autres maisons, de -100 à 100. */
  relations: Readonly<Record<HouseId, number>>;
  wish: HouseWish | null;
  records: readonly HouseRecord[];
  /** Provinces confiées à la maison. */
  holdings?: readonly HouseHolding[];
  /** Semaine où la maison s'est éteinte ou a perdu son rang. */
  ended?: number | null;
}

/* ---------- Liens entre personnes ---------- */

export type BondKind = "loving" | "affectionate" | "respectful" | "friendly" | "distant" | "jealous" | "suspicious" | "resentful" | "rivalrous" | "hostile";
/** Ce qui s'est vraiment passé entre deux personnes. */
export type BondReason =
  | "childhood" | "quarrel" | "passedOver" | "rivalry" | "wedding" | "child" | "grief" | "favour" | "slight" | "journey" | "romance" | "reconciled" | "plot" | "guidance" | "succession" | "secret" | "friendship" | "promise";
export interface BondMemory {
  reason: BondReason;
  points: number;
  week: number;
}

export type Kin =
  | "spouse" | "formerSpouse" | "parent" | "adoptiveParent" | "child" | "adoptiveChild" | "sibling" | "halfSibling" | "grandparent" | "grandchild" | "auntUncle" | "nieceNephew" | "cousin" | "sameHouse";

/** Union passée ou présente. Une union rompue par la mort garde sa date de fin. */
export interface Union {
  a: CharacterId;
  b: CharacterId;
  start: number;
  end: number | null;
}

/* ---------- Éducation ---------- */

export type LifeStage = "infant" | "child" | "adolescent" | "adult" | "elderly";
export type EducationPath = "political" | "military" | "scientific" | "diplomatic" | "religious" | "economic" | "administrative" | "courtly" | "traditional";
export type EducationGrade = "poor" | "fair" | "good" | "brilliant";
export interface Education {
  path: EducationPath;
  mentorId: CharacterId | null;
  /** De 0 à 100 : ce que l'enfant a vraiment retenu. */
  quality: number;
  grade: EducationGrade | null;
}

/* ---------- Mariages ---------- */

export type OfferId = "modest" | "fair" | "rich";
export interface MarriageProposal {
  id: string;
  /** Membre de la maison royale. */
  personId: CharacterId;
  /** Parti envisagé ; un étranger n'entre dans la dynastie qu'après l'accord. */
  partner: Character;
  houseId: HouseId | null;
  kingdomId: KingdomId | null;
  offer: OfferId;
  from: "throne" | "partner";
  /** Qui apporte la dot. */
  payer: "throne" | "partner";
  day: number;
  /** Jour de la réponse, ou de la fin de l'attente. */
  answerDay: number;
  /** Ce que le trône promet en plus de la dot. */
  terms?: readonly TermId[];
  /** Vrai quand les deux promis se sont choisis. */
  byHeart?: boolean;
}

/* ---------- Intrigues et affaires de famille ---------- */

export type PlotKind = "claimant" | "rumours" | "privilege" | "powerBase" | "appointment";
export interface Plot {
  id: string;
  kind: PlotKind;
  houseId: HouseId;
  instigatorId: CharacterId;
  /** Prétendant soutenu, gouverneur ou ministre visé. */
  targetId: CharacterId | null;
  start: number;
  /** De 0 à 100. */
  progress: number;
  known: boolean;
  /** Dernière enquête du trône. */
  searched: number | null;
}

export type MatterKind = "siblingRivalry" | "coldMarriage" | "giftedChild" | "unsuitableLove" | "houseFeud" | "privilegeRequest" | "merchantPower" | "elderCounsel" | "disputedThrone" | "foreignClaim"
  | "secretRumour" | "secretChild" | "risingHouse" | "fallingHouse" | "brokenPromise" | "foreignCustoms" | "traditionalists" | "forbiddenFriend" | "comingOfAge" | "inheritanceQuarrel" | "ageOfChange" | "viceroyDemands" | "unionUnrest";
/** Situation née de la famille réelle, qui attend une réponse jusqu'à `until`. */
export interface FamilyMatter {
  id: string;
  kind: MatterKind;
  week: number;
  until: number;
  cast: Readonly<Record<string, CharacterId>>;
  houses: readonly HouseId[];
  kingdomId: KingdomId | null;
}

export interface MatterOutcome {
  cost?: ResourceAmounts;
  gain?: ResourceAmounts;
  /** Lien changé entre les deux premières personnes citées. */
  bond?: { reason: BondReason; points: number };
  /** Avis de chaque personne citée sur le souverain. */
  opinions?: Readonly<Record<string, number>>;
  /** Attitude des maisons citées, dans l'ordre. */
  stances?: readonly number[];
  /** Rapports entre les deux premières maisons citées. */
  peace?: number;
  legitimacy?: number;
  prestige?: number;
  reputation?: number;
  relation?: number;
  /** Réputation de chaque personne citée. */
  standing?: Readonly<Record<string, number>>;
  /** Accueil de l'union entre les deux couronnes. */
  acceptance?: number;
  tie?: TieKind;
  act?: "wed" | "tutor" | "claimLand" | "acknowledge" | "legitimise" | "deny" | "silence" | "raiseHouse" | "endHouse" | "saveHouse" | "keepVow" | "reveal" | "endAffair" | "journey";
}

/** Tout ce que les familles ajoutent à la dynastie. */
export interface Families {
  nextId: number;
  houses: Readonly<Record<HouseId, House>>;
  /** Souvenirs entre deux personnes, sous la clé `a|b` dans l'ordre alphabétique. */
  bonds: Readonly<Record<string, readonly BondMemory[]>>;
  education: Readonly<Record<CharacterId, Education>>;
  unions: readonly Union[];
  proposals: readonly MarriageProposal[];
  plots: readonly Plot[];
  matters: readonly FamilyMatter[];
  /** Dernière semaine de chaque sorte d'affaire : une situation ne revient pas aussitôt. */
  matterLog: Readonly<Partial<Record<MatterKind, number>>>;
  lawChange: { week: number; from: SuccessionLaw } | null;
  /** Nombre de règnes déjà examinés pour les prétentions rivales. */
  reignsSeen: number;
  /** Numéro de la dernière ligne de chronique dont les liens tiennent compte. */
  entriesSeen: number;
  /** Souverains étrangers connus, pour savoir quand un trône change de mains. */
  thrones: Readonly<Record<KingdomId, number>>;
}
