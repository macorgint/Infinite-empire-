import type { MilitaryTrait } from "./commanders";
import type { Council } from "./council";
import type { Character, CharacterId } from "./dynasty";
import type { TechId } from "./research";
import type { ResourceId, Stocks } from "./resources";
import type { GoodId } from "./trade";
import type { CultureId, DevelopmentLevel, NaturalBarrier, PowerId, PowerKind, ProvinceId, SettlementId, StrategicTrait, TerrainType } from "./world";

/*
 * Le royaume vivant : tout ce qui change hors des murs de Memses. Le monde généré ne bouge
 * jamais ; cette partie de la sauvegarde dit qui possède ses provinces et ce qui s'y passe.
 */

export type KingdomId = PowerId;

/** Cause d'une humeur, avec son poids. Le temps l'efface peu à peu. */
export interface Mark<Cause extends string> {
  cause: Cause;
  amount: number;
}

/* ---------- Provinces ---------- */

/** Statut affiché, déduit de l'état de la province : il n'est jamais enregistré. */
export type LandStatus = "imperial" | "neutral" | "independent" | "foreign" | "occupied" | "contested" | "autonomous" | "rebellious";
export type IntegrationApproach = "military" | "autonomy" | "administration" | "reconstruction";
export type ProvincePolicy = "balanced" | "economic" | "security" | "autonomy" | "taxation" | "culture";
export type LandWorkId = "develop" | "roads" | "fortify";

export interface LandLink {
  id: ProvinceId;
  barrier: NaturalBarrier | null;
  road: boolean;
}

export interface Land {
  id: ProvinceId;
  name: string;
  /** Géographie, copiée du monde une fois pour toutes. */
  terrain: TerrainType;
  fertility: number;
  water: number;
  strategicValue: number;
  traits: readonly StrategicTrait[];
  mainResource: ResourceId;
  capacity: number;
  links: readonly LandLink[];
  /** Propriétaire reconnu ; nul pour une terre libre. */
  ownerId: KingdomId | null;
  /** Armée étrangère qui tient la province pendant une guerre. */
  occupierId: KingdomId | null;
  culture: CultureId | null;
  population: number;
  development: DevelopmentLevel;
  /** Les notes suivantes vont de 0 à 100. */
  infrastructure: number;
  stability: number;
  integration: number;
  /** Dégâts de guerre, qui se réparent avec le temps. */
  damage: number;
  /** De 0 à 5. */
  fort: number;
  /** Hommes en garnison. */
  garrison: number;
  approach: IntegrationApproach;
  policy: ProvincePolicy;
  governorId: CharacterId | null;
  /** Royaumes qui affirment y avoir un droit. */
  claims: readonly KingdomId[];
  formerOwnerId: KingdomId | null;
  /** Semaine de la dernière prise de possession ; nulle pour une terre d'origine. */
  takenWeek: number | null;
  work: { id: LandWorkId; start: number; until: number } | null;
  /** Première semaine d'agitation, puis de révolte. */
  unrestSince: number | null;
  revoltSince: number | null;
}

/* ---------- Royaumes ---------- */

export type GovernmentId = "absoluteMonarchy" | "nobleMonarchy" | "theocracy" | "militaryKingdom" | "merchantRepublic" | "tribalConfederation";
export type BehaviourId = "ambitious" | "cautious" | "diplomatic" | "aggressive" | "opportunistic" | "isolationist";
export type RealmAmbitionId = "expandBorders" | "controlTrade" | "secureWater" | "raiseArmies" | "keepPeace" | "restoreClaims";
export type PriorityId = "economy" | "military" | "diplomacy" | "expansion" | "stability" | "defence" | "recovery";
export type WearinessCause = "losses" | "duration" | "occupation" | "cost" | "failures";

export interface Kingdom {
  id: KingdomId;
  kind: PowerKind;
  name: string;
  house: string;
  titleIndex: number;
  culture: CultureId;
  government: GovernmentId;
  capitalId: ProvinceId;
  /** Ville où aboutissent les caravanes. */
  seatId: SettlementId;
  /** Nul pour le joueur : son souverain est celui de la dynastie. */
  ruler: Character | null;
  heir: Character | null;
  officers: readonly Character[];
  behaviour: BehaviourId;
  ambition: RealmAmbitionId;
  priority: PriorityId;
  reignStart: number;
  reigns: number;
  /** Réserves d'un royaume étranger ; celles du joueur restent dans la partie. */
  stocks: Stocks;
  manpower: number;
  stability: number;
  weariness: Readonly<Record<WearinessCause, number>>;
  /** Fin prévue d'une crise de succession. */
  crisisUntil: number | null;
  /** Le joueur connaît ses forces jusqu'à cette semaine. */
  knownUntil: number;
  lastPeace: number | null;
  armiesRaised: number;
  fallenWeek: number | null;
  /** Techniques d'un royaume étranger ; celles du joueur restent dans sa recherche. */
  techs: readonly TechId[];
  study: { id: TechId; points: number } | null;
  /** Dernières décisions et leurs raisons : une cour étrangère n'agit jamais sans motif. */
  decisions: readonly Decision[];
}

export type DecisionKind = "war" | "peace" | "treaty" | "refusal" | "recruit" | "work" | "expand" | "study" | "lane" | "rivalry" | "complaint" | "vote" | "embassy" | "aid" | "newRuler" | "breach" | "bloc" | "embargo" | "secret" | "grain" | "wedding" | "heir";
export type DecisionReason =
  | "claim" | "weakNeighbour" | "ambition" | "threat" | "sharedEnemy" | "friendship" | "need" | "weariness" | "victory" | "defeat" | "distrust" | "grievance" | "wealth" | "temper"
  | "defence" | "unrest" | "relation" | "interest" | "obligation" | "strength" | "commerce" | "policy" | "aggression" | "weakness" | "dependence" | "succession";
export interface Decision {
  week: number;
  kind: DecisionKind;
  reason: DecisionReason;
  targetId: KingdomId | null;
  detail: string | null;
}

/* ---------- Relations et traités ---------- */

export type RelationStatus = "allied" | "friendly" | "cordial" | "neutral" | "wary" | "hostile" | "atWar";
/** Souvenirs, qui s'effacent. */
export type MemoryCause =
  | "envoy" | "gift" | "refusal" | "warning" | "threat" | "demand" | "yielded" | "ultimatum" | "brokenTreaty" | "war" | "conquest"
  | "aid" | "desertion" | "settlement" | "event" | "expansion" | "intrigue" | "wedding" | "commerce" | "smuggling" | "embargo" | "embassy" | "council" | "rivalry" | "espionage" | "protest" | "tribute";
/** Situations, recalculées chaque fois. */
export type SituationCause =
  | "temper" | "culture" | "oldRivalry" | "trust" | "trade" | "friendship" | "alliance" | "kinship" | "vassalage" | "sharedEnemy" | "claims" | "border" | "fear" | "reputation" | "science" | "bloc" | "ideology" | "competition" | "accord" | "dependence";
export type RelationCause = MemoryCause | SituationCause;

export type GrievanceCause = "war" | "conquest" | "brokenTreaty" | "smuggling" | "threat" | "desertion" | "embargo" | "espionage";
/** Tort précis, avec son auteur : il fonde une plainte, une réparation ou une guerre. */
export interface Grievance {
  cause: GrievanceCause;
  /** Royaume qui a causé le tort. */
  by: KingdomId;
  week: number;
  /** De 1 à 30. */
  weight: number;
}

export interface Relation {
  marks: readonly Mark<MemoryCause>[];
  /** Confiance dans la parole donnée, de 0 à 100. Elle bouge bien plus lentement que l'humeur. */
  trust: number;
  grievances: readonly Grievance[];
}

/** Présence diplomatique d'un royaume chez un autre. */
export interface Embassy {
  from: KingdomId;
  to: KingdomId;
  /** Un ambassadeur parle et écoute ; une ambassade s'installe et dure. */
  kind: "ambassador" | "embassy";
  since: number;
}
export interface Rivalry {
  by: KingdomId;
  against: KingdomId;
  since: number;
}

export type LaneReason = "surplus" | "shortage" | "ambition" | "friendship";
/** Route commerciale entre deux royaumes étrangers. Aucune n'existe au premier jour. */
export interface TradeLane {
  id: string;
  from: KingdomId;
  to: KingdomId;
  good: GoodId;
  opened: number;
  /** Revenu de chacun, par semaine. */
  weekly: number;
  reason: LaneReason;
  status: "active" | "disrupted" | "blockaded" | "suspended";
}

export type TreatyKind = "nonAggression" | "alliance" | "defensivePact" | "militaryAccess" | "trade" | "vassalage" | "marriage" | "truce" | "reparations" | "science" | "passage";

export interface Treaty {
  id: string;
  kind: TreatyKind;
  /** Pour une vassalité, le suzerain vient d'abord ; pour des réparations, celui qui paie. */
  parties: readonly [KingdomId, KingdomId];
  start: number;
  /** Nul quand le traité n'a pas de terme. */
  end: number | null;
  /** Monnaie échangée chaque semaine : revenu de chacun, ou somme versée. */
  weekly: number;
  status: "active" | "expired" | "broken";
  brokenBy: KingdomId | null;
  endedWeek: number | null;
}

export type DiplomaticActionId =
  | "envoy" | "gift" | "inquire" | "nonAggression"
  | "alliance" | "defensivePact" | "militaryAccess" | "trade" | "requestVassal" | "offerVassal" | "settleClaims" | "marriage" | "breakTreaty" | "integrateVassal"
  | "warning" | "demandLand" | "threaten" | "ultimatum"
  | "establishRelations" | "sendAmbassador" | "openEmbassy" | "recallAmbassador" | "offerAccess" | "scientificCooperation" | "technologyExchange" | "demandReparations"
  | "declareRivalry" | "endRivalry"
  | "offerResources" | "requestAssistance" | "protest" | "demandTribute" | "embargo";

/* ---------- Armées ---------- */

export type UnitId = "infantry" | "desertGuard" | "archers" | "heavy" | "cavalry" | "scouts" | "engineers" | "royalGuard" | "sentinels" | "lancers"
  | "pulseArtillery" | "aegisWalkers" | "solarBastions" | "resonanceDrones";
export type Troops = Readonly<Partial<Record<UnitId, number>>>;

export interface Army {
  id: string;
  kingdomId: KingdomId;
  /** Rang de l'armée dans son royaume, pour la nommer. */
  ordinal: number;
  commanderId: CharacterId | null;
  landId: ProvinceId;
  /** Hommes par type d'unité. */
  troops: Troops;
  /** De 0 à 100. */
  morale: number;
  supply: number;
  experience: number;
  /** Provinces qui restent à traverser. */
  route: readonly ProvinceId[];
  /** Avancée vers la prochaine province, de 0 à son coût. */
  progress: number;
  /** Une armée battue se regroupe jusqu'à cette semaine. */
  rallyUntil: number;
  /** Ordre donné pour l'arrivée : prendre une terre libre, ou donner l'assaut. */
  order: "seize" | "assault" | null;
  /** Nom donné par le joueur ; nul, l'armée porte son rang. */
  name: string | null;
  /** Façon de combattre si l'ennemi se présente. */
  approach: BattleApproach;
}

export type BattleApproach = "assault" | "balanced" | "defensive" | "flank" | "ranged" | "withdraw";
export type BattlePhaseId = "opening" | "clash" | "turn" | "outcome";
export interface BattlePhase {
  id: BattlePhaseId;
  lead: "attacker" | "defender" | "even";
  /** Ce qui a décidé la phase. */
  cause: BattleFactorId;
  losses: { attacker: number; defender: number };
}
export type BattleConsequence = "landOpen" | "siegeBroken" | "armyShattered" | "retreat" | "warTurned" | "commanderFamed" | "withdrawn" | "stalemate";

export interface Recruitment {
  id: string;
  kingdomId: KingdomId;
  landId: ProvinceId;
  unit: UnitId;
  men: number;
  start: number;
  until: number;
}

export type BattleFactorId =
  | "numbers" | "composition" | "commander" | "morale" | "experience" | "supply" | "terrain" | "crossing" | "walls" | "homeland" | "fortune" | "doctrine" | "science"
  | "tactics" | "range" | "discipline";

export interface BattleSide {
  kingdomId: KingdomId | null;
  allies: readonly KingdomId[];
  commander: string | null;
  troops: Troops;
  /** Milice ou garnison qui a pris part au combat. */
  garrison: number;
  before: number;
  after: number;
  moraleBefore: number;
  moraleAfter: number;
  power: number;
  approach: BattleApproach;
  /** Hommes perdus par type d'unité. */
  lost: Troops;
  commanderId: CharacterId | null;
  commanderTraits: readonly MilitaryTrait[];
}

export interface Battle {
  id: string;
  week: number;
  landId: ProvinceId;
  warId: string | null;
  kind: "field" | "assault" | "sortie" | "revolt" | "militia";
  attacker: BattleSide;
  defender: BattleSide;
  winner: "attacker" | "defender";
  /** Ce qui a le plus compté, en pour cent d'avantage pour un camp. */
  factors: readonly { id: BattleFactorId; side: "attacker" | "defender"; percent: number }[];
  phases: readonly BattlePhase[];
  /** Butin du vainqueur. */
  captured: { gold: number; food: number };
  consequences: readonly BattleConsequence[];
}

export type SiegeTactic = "blockade" | "engines";
export type SiegeDefence = "hold" | "ration" | "harass" | "evacuate";

export interface Siege {
  id: string;
  landId: ProvinceId;
  warId: string;
  attackerId: KingdomId;
  defenderId: KingdomId;
  start: number;
  /** Brèche, de 0 à 100. */
  breach: number;
  /** Vivres des assiégés, de 0 à 100. */
  stores: number;
  tactic: SiegeTactic;
  defence: SiegeDefence;
  /** Courage des assiégés, de 0 à 100 : à zéro, ils ouvrent les portes. */
  resolve: number;
}

/* ---------- Guerres ---------- */

export type WarObjective = "conquest" | "claim" | "vassalize" | "breakAlliance" | "defendAlly" | "repel" | "independence"
  | "resourceDispute" | "retaliation" | "liberation" | "enforceTreaty" | "punish";
export type PeaceTerm =
  | { kind: "white" }
  | { kind: "land"; landId: ProvinceId; to: KingdomId }
  | { kind: "reparations"; from: KingdomId; weekly: number; weeks: number }
  | { kind: "vassalage"; overlordId: KingdomId; vassalId: KingdomId }
  | { kind: "independence"; vassalId: KingdomId }
  | { kind: "breakAlliance"; withId: KingdomId; fromId: KingdomId };

export interface WarToll {
  losses: number;
  battlesWon: number;
  landsTaken: number;
}

export interface War {
  id: string;
  attackerId: KingdomId;
  defenderId: KingdomId;
  attackers: readonly KingdomId[];
  defenders: readonly KingdomId[];
  objective: WarObjective;
  landId: ProvinceId | null;
  start: number;
  end: number | null;
  /** Issue des combats, de -100 à 100, du point de vue de l'attaquant. */
  battleScore: number;
  tolls: Readonly<Record<KingdomId, WarToll>>;
  outcome: readonly PeaceTerm[] | null;
  /** Camp favorisé par la paix. */
  victor: "attacker" | "defender" | null;
}

export interface Offer {
  id: string;
  from: KingdomId;
  week: number;
  until: number;
  content:
    | { kind: "treaty"; treaty: Exclude<TreatyKind, "truce" | "reparations"> }
    | { kind: "peace"; warId: string; terms: readonly PeaceTerm[] }
    | { kind: "demand"; landId: ProvinceId; ultimatum: boolean }
    | { kind: "callToArms"; warId: string };
}

/* ---------- Politique intérieure ---------- */

export type FactionId = "nobility" | "priesthood" | "army" | "merchants" | "people";
export type FactionCause =
  | "privileges" | "faith" | "funding" | "contracts" | "relief" | "levy" | "publicWorks" | "centralism" | "promise" | "neglect" | "event" | "victory" | "defeat"
  | "taxes" | "offices" | "temples" | "temper" | "legitimacy" | "commerce" | "war" | "forces" | "arrears" | "mood" | "provinces" | "order";
export type FactionDemandId = "privileges" | "faith" | "funding" | "contracts" | "relief";
export type CouncilActId = "privileges" | "faith" | "funding" | "contracts" | "relief" | "levy" | "publicWorks" | "centralism";

export interface Faction {
  /** De 0 à 100. */
  influence: number;
  satisfaction: number;
  marks: readonly Mark<FactionCause>[];
  demand: { id: FactionDemandId; until: number } | null;
  warnedSince: number | null;
  crisisSince: number | null;
  history: readonly { week: number; kind: "demand" | "granted" | "refused" | "warning" | "crisis" | "calmed" | CouncilActId }[];
}

/* ---------- Événements politiques ---------- */

export type RealmEventId =
  | "allianceRequest" | "landReturn" | "proudGovernor" | "militaryFunding" | "priestlyOpposition" | "merchantMission" | "neighbourCrisis" | "generalTriumph"
  | "borderShadows" | "autonomyPlea" | "marriageProposal" | "rivalPeace" | "refugees" | "tradeFair" | "borderClash" | "vassalPlea" | "restlessGeneral";
export interface RealmEvent {
  id: RealmEventId;
  week: number;
  kingdomId: KingdomId | null;
  landId: ProvinceId | null;
  characterId: CharacterId | null;
}

/* ---------- Nouvelles ---------- */

export type NewsKind =
  | "warDeclared" | "warJoined" | "peace" | "battleWon" | "battleLost" | "battleAbroad" | "siegeBegun" | "siegeLifted" | "landTaken" | "landLost" | "landTakenAbroad"
  | "landAnnexed" | "landAnnexedAbroad" | "treatySigned" | "treatyAbroad" | "treatyBroken" | "treatyEnded" | "offer" | "newRuler" | "successionCrisis" | "crisisOver"
  | "kingdomFell" | "vassalFreed" | "unrest" | "revolt" | "revoltCrushed" | "landSeceded" | "landIntegrated" | "governorNamed" | "governorPlot" | "factionWarning" | "factionCrisis"
  | "factionCalm" | "factionDemand" | "troopsReady" | "relationsOpened" | "embassyOpened" | "embassyClosed" | "rivalryDeclared" | "laneOpened" | "councilCase" | "councilVerdict" | "summit" | "aidSent" | "siegeEnded" | "commanderFamed" | "claimInherited" | "routeProposed" | "armyArrived" | "armyStarving" | "workDone" | "reform" | "sacked" | "event" | "threatened" | "surveyed" | "cityFoundedAbroad" | "newAge" | "ageReaction" | "throneContested" | "crownsUnited" | "unionEnded"
  | "famineAbroad" | "royalBirthAbroad" | "royalWeddingAbroad" | "royalUnionAbroad" | "royalDeathAbroad" | "heirNamedAbroad";

export interface NewsItem {
  id: string;
  week: number;
  kind: NewsKind;
  topic: "economy" | "politics" | "diplomacy" | "military" | "events";
  weight: 1 | 2 | 3;
  tone: "good" | "bad" | "plain";
  kingdoms: readonly KingdomId[];
  landId: ProvinceId | null;
  detail: string | null;
}

/** Terres libres en cours de ralliement. */
export interface Mission {
  id: string;
  kingdomId: KingdomId;
  landId: ProvinceId;
  start: number;
  until: number;
}

/** Les cinq premiers conseils se lisent sur leur écran ; les suivants forment les leçons de grande stratégie. */
export type RealmGuideStep =
  | "lands" | "diplomacy" | "armies" | "war" | "government"
  | "diploMap" | "neighbour" | "contact" | "agreement" | "firstRoute" | "recruits" | "army" | "commander" | "marchOrder" | "terrain" | "battle" | "arms" | "complaints"
  /** Version 11 : villes et industrie. */
  | "foundCity" | "cityWork" | "summField" | "summatPlant";

export interface Realm {
  playerId: KingdomId;
  nextId: number;
  /** Dernière semaine jouée par le reste du monde. */
  week: number;
  lands: Readonly<Record<ProvinceId, Land>>;
  kingdoms: Readonly<Record<KingdomId, Kingdom>>;
  /** Une entrée par paire, sous la clé `a|b`. */
  relations: Readonly<Record<string, Relation>>;
  treaties: readonly Treaty[];
  offers: readonly Offer[];
  armies: Readonly<Record<string, Army>>;
  recruits: readonly Recruitment[];
  sieges: readonly Siege[];
  battles: readonly Battle[];
  wars: readonly War[];
  missions: readonly Mission[];
  factions: Readonly<Record<FactionId, Faction>>;
  /** Paires de royaumes qui ont noué des relations officielles, sous la clé `a|b`. */
  contacts: readonly string[];
  embassies: readonly Embassy[];
  rivalries: readonly Rivalry[];
  lanes: readonly TradeLane[];
  council: Council;
  /** Dernier usage de chaque ordre, pour laisser du temps entre deux. */
  cooldowns: Readonly<Record<string, number>>;
  event: RealmEvent | null;
  eventLog: readonly { id: RealmEventId; week: number }[];
  news: readonly NewsItem[];
  guide: { seen: readonly RealmGuideStep[]; hidden: boolean };
}
