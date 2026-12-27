import type { Fleet, SummatOrigin } from "./civilization";
import type { CharacterId } from "./dynasty";
import type { KingdomId, Mark } from "./geopolitics";
import type { ResourceId } from "./resources";
import type { SettlementId } from "./world";

/** Ressources de l'empire que l'on peut vendre : elles restent dans les réserves ordinaires. */
export type BasicGood = Exclude<ResourceId, "gold" | "influence">;

/** Produits qui n'existent dans aucune réserve ordinaire : l'entrepôt marchand les garde. */
export type AdvancedGood =
  | "components" | "alloys" | "energyCells" | "equipment" | "medicines" | "provisions"
  | "rareMinerals" | "goldwork" | "textiles" | "resonators"
  | "armaments" | "reactorParts" | "prototypes" | "relics"
  /** La récolte brute, puis le produit fini : l'une ne remplace jamais l'autre. */
  | "summ" | "summat";
export type GoodId = BasicGood | AdvancedGood;
export type GoodClass = "basic" | "processed" | "luxury" | "restricted";

export type TransportId = "caravan" | "rail" | "hover" | "air";

/** Un chargement : une marchandise et sa quantité. */
export interface Load {
  good: GoodId;
  quantity: number;
}

export type GuardId = "none" | "escort" | "company";
/** Taxe que la couronne lève sur le commerce des maisons privées. */
export type CustomsPolicy = "light" | "fair" | "heavy";
export type MarketAccess = "home" | "open" | "limited" | "closed";
export type RouteStage = "outbound" | "inbound" | "waiting" | "paused";
/** Ce qui retient une caravane à Memphis. */
export type WaitReason = "goods" | "gold" | "closed" | "schedule" | "blockade" | "trouble" | "caravan" | "reserve" | "quota";
/** État affiché d'une route : déduit de ce qui lui arrive, jamais enregistré. */
export type RouteStatus = "proposed" | "construction" | "active" | "disrupted" | "blockaded" | "suspended" | "closed";
export type RouteEventId =
  | "delivery" | "demand" | "dispute" | "bandits" | "theft" | "tension" | "borderClosed" | "inspection" | "incident" | "breakdown" | "opportunity";
export interface RouteEvent {
  id: RouteEventId;
  day: number;
  /** Monnaie gagnée ou perdue, quand il y en a. */
  gold: number;
}

/** Route commerciale tenue par de vraies caravanes, entre Memphis et une ville du monde. */
export interface CaravanRoute {
  id: string;
  /** Nom donné par le joueur ; nul, la route porte celui de ses deux bouts. */
  name: string | null;
  /** Ville de départ dans l'empire ; nulle pour Memphis. */
  originId: SettlementId | null;
  siteId: SettlementId;
  /** Jour où les étapes et les dépôts sont prêts. */
  ready: number;
  /** Trouble en cours, qui retient la caravane suivante. */
  trouble: { id: RouteEventId; until: number } | null;
  events: readonly RouteEvent[];
  /** Ce que la caravane emporte et ce qu'elle rapporte. */
  exports: Load | null;
  imports: Load | null;
  transport: TransportId;
  guard: GuardId;
  /** Marchand qui la conduit ; nul pour un courtier de passage. */
  merchantId: CharacterId | null;
  agreementId: string | null;
  opened: number;
  stage: RouteStage;
  waiting: WaitReason | null;
  /** Ce que fera la caravane à son prochain retour. */
  then: "again" | "pause" | "close" | "free";
  /** Trajet, de Memphis à la destination. */
  path: readonly number[];
  /** Jours d'un aller. */
  days: number;
  /** Premier jour de l'étape en cours, et jour où elle s'achève. */
  start: number;
  arrives: number;
  /** Ce qui voyage en ce moment. */
  cargo: Load | null;
  trips: number;
  robbed: number;
  /** Monnaie reçue et dépensée depuis l'ouverture. */
  earned: number;
  spent: number;
  /** Bilan du dernier voyage complet, et de celui en cours. */
  last: { revenue: number; costs: number } | null;
  current: { revenue: number; costs: number };
}

export type ContractSide = "sell" | "buy";
export type ContractCondition = "punctual" | "clean" | "exclusive";
/** Accord sur des livraisons répétées, à prix fixe. */
export interface ContractTerms {
  kingdomId: KingdomId;
  siteId: SettlementId;
  /** Vu de Memphis : livrer (`sell`) ou recevoir (`buy`). */
  side: ContractSide;
  good: GoodId;
  quantity: number;
  /** Monnaie par unité. */
  price: number;
  /** Jours entre deux livraisons. */
  interval: number;
  deliveries: number;
  conditions: readonly ContractCondition[];
}
export interface ContractOffer extends ContractTerms {
  id: string;
  until: number;
  /** Marchand de l'empire qui a trouvé l'affaire. */
  merchantId: CharacterId | null;
}
export interface Agreement extends ContractTerms {
  id: string;
  signed: number;
  /** Jour de la prochaine échéance. */
  due: number;
  delivered: number;
  /** Livraison déjà faite pour l'échéance en cours. */
  isServed: boolean;
  missed: number;
  status: "active" | "done" | "broken" | "suspended";
  ended: number | null;
}

/** Ce qu'une personne a gagné sur les routes. */
export interface MerchantRecord {
  trips: number;
  profit: number;
  losses: number;
  incidents: number;
  /** Voyages chez chaque royaume : un marchand connu y est écouté. */
  ties: Readonly<Record<KingdomId, number>>;
}

export type CommercialCause = "deliveries" | "brokenContracts" | "smuggling" | "honesty" | "disputes" | "embargo";
export type SanctionKind = "inspections" | "tariff" | "suspension" | "embargo";
export interface Sanction {
  id: string;
  kingdomId: KingdomId;
  kind: SanctionKind;
  since: number;
  until: number;
  /** Royaume dont la plainte a entraîné celui-ci. */
  after: KingdomId | null;
}

export interface TradeWeek {
  sales: number;
  purchases: number;
  transport: number;
  fees: number;
  duties: number;
  covert: number;
}

/** Route proposée par un royaume : rien n'existe tant que le joueur ne l'a pas confirmée. */
export interface RouteProposal {
  id: string;
  kingdomId: KingdomId;
  siteId: SettlementId;
  exports: Load | null;
  imports: Load | null;
  reason: "shortage" | "surplus" | "friendship";
  until: number;
}
/** Ce qu'il reste d'une route fermée. */
export interface ClosedRoute {
  id: string;
  name: string | null;
  siteId: SettlementId;
  opened: number;
  closed: number;
  trips: number;
  earned: number;
  spent: number;
}

export interface Trade {
  nextId: number;
  /** Entrepôt marchand : seulement ce que les réserves ordinaires ne connaissent pas. */
  goods: Readonly<Partial<Record<AdvancedGood, number>>>;
  /** Ce que fabrique chaque atelier. */
  lines: readonly (AdvancedGood | null)[];
  routes: readonly CaravanRoute[];
  proposals: readonly RouteProposal[];
  /** Dernières routes fermées. */
  closed: readonly ClosedRoute[];
  offers: readonly ContractOffer[];
  agreements: readonly Agreement[];
  posts: readonly { siteId: SettlementId; opened: number }[];
  /** Ce que les ventes et les achats de Memphis pèsent sur chaque marché, en pour cent. */
  pressure: Readonly<Record<SettlementId, Readonly<Partial<Record<GoodId, number>>>>>;
  /** Valeur échangée récemment avec chaque royaume. */
  flows: Readonly<Record<KingdomId, number>>;
  merchants: Readonly<Record<CharacterId, MerchantRecord>>;
  customs: CustomsPolicy;
  marks: readonly Mark<CommercialCause>[];
  sanctions: readonly Sanction[];
  /** Royaumes à qui Memphis refuse ses marchandises. */
  embargoes: readonly KingdomId[];
  /** Dernière pression exercée sur chaque royaume dépendant. */
  leverage: Readonly<Record<KingdomId, number>>;
  week: TradeWeek;
  history: readonly TradeWeek[];
  /** Caravanes que l'empire possède, en voyage ou au dépôt. */
  fleet: Fleet;
}

/* ---------- Contrebande ---------- */

export type RiskBand = "low" | "moderate" | "high" | "extreme";
export type CovertRoute = "direct" | "detour";
export type CovertCare = "quick" | "careful" | "bribes";
export interface CovertOffer {
  id: string;
  siteId: SettlementId;
  /** Royaume dont la loi interdit cette marchandise. */
  kingdomId: KingdomId;
  /** `sell` : porter là-bas ; `buy` : en faire sortir. */
  side: ContractSide;
  good: GoodId;
  quantity: number;
  price: number;
  until: number;
  /** Affaire venue d'une délégation : elle ne dépend pas d'un marché noir. */
  sponsored?: boolean;
}
export interface CovertOperation extends CovertOffer {
  agentId: CharacterId | null;
  transport: TransportId;
  route: CovertRoute;
  care: CovertCare;
  /** Risque annoncé au départ. */
  risk: number;
  stage: "outbound" | "inbound";
  path: readonly number[];
  days: number;
  start: number;
  arrives: number;
  spent: number;
  proceeds: number;
}

export type IncidentSeverity = "minor" | "serious" | "grave";
export type ForeignReaction = "tolerate" | "explain" | "complain" | "exploit" | "suspend" | "denounce" | "coalition";
export type IncidentAnswer = "admit" | "deny" | "compensate" | "recall" | "abandon" | "negotiate" | "blame" | "accept"
  /** Réponses propres à une affaire de Summat. */
  | "cooperate" | "punish" | "restrict" | "defend" | "persist";
export type IncidentOutcome = "forgiven" | "settled" | "punished" | "scandal" | "tolerated";
export interface Incident {
  id: string;
  day: number;
  kingdomId: KingdomId;
  siteId: SettlementId;
  good: GoodId;
  quantity: number;
  agentId: CharacterId | null;
  severity: IncidentSeverity;
  reaction: ForeignReaction;
  /** Amende demandée. */
  fine: number;
  /** Alliés prévenus. */
  told: readonly KingdomId[];
  /** Jour où un silence vaut réponse ; nul quand l'affaire n'attend plus rien. */
  answerBy: number | null;
  answer: IncidentAnswer | "silence" | null;
  outcome: IncidentOutcome | null;
  /** Affaire de Summat : qui l'a vraiment envoyé, qui l'on accuse, et ce que valent les preuves. */
  origin?: SummatOrigin;
  claim?: SummatOrigin;
  evidence?: number;
}

export interface Covert {
  nextId: number;
  offers: readonly CovertOffer[];
  operations: readonly CovertOperation[];
  incidents: readonly Incident[];
  /** Méfiance des douanes de chaque royaume, de 0 à 100. */
  suspicion: Readonly<Record<KingdomId, number>>;
  /** Marchands retenus à l'étranger, et jour de leur retour. */
  detained: Readonly<Record<CharacterId, number>>;
  done: number;
  profit: number;
}
